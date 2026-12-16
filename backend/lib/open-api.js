import JSONCrush from 'jsoncrush'
import { consumeOpenApiQuota, createOpenApiError } from './open-api-auth.js'

const MAX_LIST_LIMIT = 20
const MAX_BATCH_CARDS = 10
const MAX_BATCH_RAW_LEN = 1024
const MAX_CARD_ID_LEN = 64
const MAX_TAGS_FILTER = 10
const MAX_PREFIX_CACHE = 24
const EDGE_CACHE_TTL_GALLERY = 60
const EDGE_CACHE_TTL_DECK = 300
const EDGE_CACHE_TTL_CARDS = 3600

const VALID_GAMES = new Set(['ws', 'wsr', 'wsc'])
const VALID_SORTS = new Set(['newest', 'rating_desc'])

const CN_SET_CODE_RE = /^(?:[WS]Z|WX|WSZ)/i
const POSITIVE_INT_RE = /^\d+$/

/** @type {Promise<Record<string, string> | null> | null} */
let manifestCachePromise = null

/**
 * Bounded LRU cache: manifestKey -> Promise<Map<string, object> | null>
 * Stores O(1) lookup tables mapping uppercased card ID (base or rarity variant) to normalized card payload.
 * @type {Map<string, Promise<Map<string, object> | null>>}
 */
const prefixIndexCache = new Map()

/**
 * Build a synthetic GET cache key on the current zone origin with caller credentials stripped,
 * so authenticated Open API callers reuse the same Cloudflare PoP edge cache entry.
 * @param {AppContext} c
 * @param {string} cachePath
 * @returns {Request}
 */
const buildEdgeCacheKey = (c, cachePath) =>
  new Request(`${new URL(c.req.url).origin}/__open-api-cache${cachePath}`, { method: 'GET' })

/**
 * Return a Cloudflare Workers Cache API hit as a fresh mutable response so outer middleware
 * can still attach caller-specific rate-limit and Cache-Control headers.
 * @param {AppContext} c
 * @param {string} cachePath
 * @returns {Promise<Response | null>}
 */
const matchEdgeCache = async (c, cachePath) => {
  const cache = typeof caches !== 'undefined' ? caches.default : null
  if (!cache) return null
  try {
    const cached = await cache.match(buildEdgeCacheKey(c, cachePath))
    if (!cached) return null
    return c.body(cached.body, 200, {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Cache': 'HIT',
    })
  } catch (err) {
    console.warn(`Open API edge cache match failed for ${cachePath}:`, err)
    return null
  }
}

/**
 * Serialize a JSON payload, asynchronously store it in Cloudflare's edge cache, and return the response.
 * @param {AppContext} c
 * @param {string} cachePath
 * @param {number} ttlSeconds
 * @param {object} payload
 * @returns {Response}
 */
const respondWithEdgeCache = (c, cachePath, ttlSeconds, payload) => {
  const body = JSON.stringify(payload)
  const cache = typeof caches !== 'undefined' ? caches.default : null
  if (cache) {
    const cacheRes = new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'Cache-Control': `public, max-age=${ttlSeconds}`,
      },
    })
    const putPromise = cache.put(buildEdgeCacheKey(c, cachePath), cacheRes).catch((err) => {
      console.warn(`Open API edge cache put failed for ${cachePath}:`, err)
    })
    try {
      c.executionCtx.waitUntil(putPromise)
    } catch {
      // Ignore when running outside Workers execution context (e.g., unit checks)
    }
  }
  return c.body(body, 200, {
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Cache': 'MISS',
  })
}

/**
 * Fetch a static JSON file from Cloudflare ASSETS binding with same-origin fallback (for dev).
 * @param {AppContext} c
 * @param {string} assetPath
 * @returns {Promise<any | null>}
 */
const fetchStaticJson = async (c, assetPath) => {
  const normalized = assetPath.startsWith('/') ? assetPath : `/${assetPath}`

  if (c.env.ASSETS) {
    try {
      const res = await c.env.ASSETS.fetch(new Request(`https://assets.local${normalized}`))
      if (res.ok) return await res.json()
    } catch (err) {
      console.warn(`ASSETS.fetch failed for ${normalized}:`, err)
    }
  }

  try {
    const res = await fetch(new URL(normalized, c.req.url))
    if (res.ok) return await res.json()
  } catch (err) {
    console.warn(`Fallback fetch failed for ${normalized}:`, err)
  }

  return null
}

/**
 * Load and memoize /card-data-manifest.json.
 * @param {AppContext} c
 * @returns {Promise<Record<string, string> | null>}
 */
const getCardManifest = (c) => {
  if (!manifestCachePromise) {
    manifestCachePromise = fetchStaticJson(c, '/card-data-manifest.json').then((data) => {
      if (!data) manifestCachePromise = null
      return data
    })
  }
  return manifestCachePromise
}

/**
 * Convert card effect HTML to plain text using only the exact tags/entities present in card data:
 * - effect icon <img> -> [<name>] (strips QR code image)
 * - <br> / </br> -> \n
 * - <font ...> / </font> -> ''
 * - &amp; -> &
 * Preserves literal angle-bracket card terms such as <火> and <心臓掌握>.
 * @param {string | null | undefined} rawEffect
 * @returns {string}
 */
const formatPlainEffect = (rawEffect) => {
  if (!rawEffect) return ''
  return rawEffect
    .replace(/<img[^>]*\/([^/."']+)\.(?:webp|gif)"[^>]*>/g, (_, name) =>
      name.includes('qrcode') ? '' : `[${name}]`
    )
    .replace(/<\/?br>/gi, '\n')
    .replace(/<\/?font[^>]*>/gi, '')
    .replace(/&amp;/g, '&')
    .trim()
}

/**
 * Parse a card ID into ordered candidate manifest keys (primary first, fallback second).
 * @param {string} cardId
 * @returns {{ primary: string, fallback: string } | null}
 */
const getCandidateManifestKeys = (cardId) => {
  const slashIdx = cardId.indexOf('/')
  if (slashIdx <= 0 || slashIdx >= cardId.length - 1) return null
  const prefix = cardId.slice(0, slashIdx).toLowerCase()
  const cnKey = `[cn]${prefix}`
  return CN_SET_CODE_RE.test(cardId.slice(slashIdx + 1))
    ? { primary: cnKey, fallback: prefix }
    : { primary: prefix, fallback: cnKey }
}

/**
 * Build O(1) lookup index for a series JSON file, indexing both base card IDs and all rarity variants.
 * @param {Array<{ cardIdPrefix?: string, content: Record<string, any> }>} packs
 * @returns {Map<string, object>}
 */
const buildSeriesCardIndex = (packs) => {
  const index = new Map()
  if (!Array.isArray(packs)) return index

  for (let i = 0; i < packs.length; i++) {
    const content = packs[i]?.content
    if (!content) continue
    const cardIdPrefix = packs[i]?.cardIdPrefix ?? ''

    for (const [baseId, raw] of Object.entries(content)) {
      const allCards = Array.isArray(raw.all_cards) ? raw.all_cards : []
      const baseKey = baseId.toUpperCase()
      const baseEntry = {
        id: baseId,
        cardIdPrefix,
        rarity: allCards[0]?.rarity || null,
        name: raw.name ?? '',
        product_name: raw.product_name ?? '',
        type: raw.type ?? '',
        level: raw.level ?? null,
        power: raw.power ?? null,
        cost: raw.cost ?? null,
        trait: Array.isArray(raw.trait) ? raw.trait : [],
        color: raw.color ?? '',
        soul: raw.soul ?? null,
        trigger_soul_count: raw.trigger_soul_count ?? 0,
        effect: formatPlainEffect(raw.effect),
        link: Array.isArray(raw.link) ? raw.link : [],
      }

      index.set(baseKey, baseEntry)

      for (let j = 0; j < allCards.length; j++) {
        const variant = allCards[j]
        if (!variant?.id) continue
        const variantKey = variant.id.toUpperCase()
        if (variantKey === baseKey) {
          baseEntry.rarity = variant.rarity || baseEntry.rarity
        } else {
          index.set(variantKey, {
            ...baseEntry,
            id: variant.id,
            rarity: variant.rarity || null,
          })
        }
      }
    }
  }

  return index
}

/**
 * Get (or lazily load + LRU-cache) the O(1) card index for a manifest key.
 * @param {AppContext} c
 * @param {string} manifestKey
 * @returns {Promise<Map<string, object> | null>}
 */
const getSeriesIndex = async (c, manifestKey) => {
  const cached = prefixIndexCache.get(manifestKey)
  if (cached) {
    prefixIndexCache.delete(manifestKey)
    prefixIndexCache.set(manifestKey, cached)
    return cached
  }

  const manifest = await getCardManifest(c)
  const fileName = manifest?.[manifestKey]
  if (!fileName) return null

  const loadPromise = fetchStaticJson(c, `/card-data/${fileName}`).then((packs) => {
    if (!packs) {
      prefixIndexCache.delete(manifestKey)
      return null
    }
    return buildSeriesCardIndex(packs)
  })

  if (prefixIndexCache.size >= MAX_PREFIX_CACHE) {
    const oldestKey = prefixIndexCache.keys().next().value
    if (oldestKey !== undefined) prefixIndexCache.delete(oldestKey)
  }
  prefixIndexCache.set(manifestKey, loadPromise)

  return loadPromise
}

/**
 * Resolve a single card ID automatically across WS / WSR / WSC in O(1).
 * @param {AppContext} c
 * @param {string} upperId
 * @param {{ primary: string, fallback: string }} candidates
 * @returns {Promise<object | null>}
 */
const resolveSingleCard = async (c, upperId, candidates) => {
  const primaryIndex = await getSeriesIndex(c, candidates.primary)
  const primaryHit = primaryIndex?.get(upperId)
  if (primaryHit) return primaryHit

  const fallbackIndex = await getSeriesIndex(c, candidates.fallback)
  return fallbackIndex?.get(upperId) || null
}

/**
 * Resolve a batch of card IDs in parallel with deduplicated series asset loads.
 * @param {AppContext} c
 * @param {Array<{ raw: string, upper: string }>} items
 * @returns {Promise<Map<string, object>>} Map of uppercased requested ID -> card object
 */
const resolveCardsBatch = async (c, items) => {
  const parsed = new Array(items.length)
  const primaryKeySet = new Set()

  for (let i = 0; i < items.length; i++) {
    const candidates = getCandidateManifestKeys(items[i].raw)
    parsed[i] = { upperId: items[i].upper, candidates }
    if (candidates) primaryKeySet.add(candidates.primary)
  }

  const primaryKeys = Array.from(primaryKeySet)
  const primaryIndexes = await Promise.all(primaryKeys.map((k) => getSeriesIndex(c, k)))
  const indexByKey = new Map()
  for (let i = 0; i < primaryKeys.length; i++) {
    if (primaryIndexes[i]) indexByKey.set(primaryKeys[i], primaryIndexes[i])
  }

  const resolved = new Map()
  const missed = []

  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i]
    if (!item.candidates) continue
    const hit = indexByKey.get(item.candidates.primary)?.get(item.upperId)
    if (hit) {
      resolved.set(item.upperId, hit)
    } else {
      missed.push(item)
    }
  }

  if (missed.length > 0) {
    const fallbackKeySet = new Set()
    for (let i = 0; i < missed.length; i++) {
      const key = missed[i].candidates.fallback
      if (!indexByKey.has(key)) fallbackKeySet.add(key)
    }
    const fallbackKeys = Array.from(fallbackKeySet)
    if (fallbackKeys.length > 0) {
      const fallbackIndexes = await Promise.all(fallbackKeys.map((k) => getSeriesIndex(c, k)))
      for (let i = 0; i < fallbackKeys.length; i++) {
        if (fallbackIndexes[i]) indexByKey.set(fallbackKeys[i], fallbackIndexes[i])
      }
    }
    for (let i = 0; i < missed.length; i++) {
      const item = missed[i]
      const hit = indexByKey.get(item.candidates.fallback)?.get(item.upperId)
      if (hit) resolved.set(item.upperId, hit)
    }
  }

  return resolved
}

/**
 * Decode gzip + JSONCrush compressed `deck_data` BLOB into `{ cards, totalCards }`.
 * @param {Uint8Array | ArrayBuffer | number[]} blob
 * @returns {Promise<{ cards: Array<{ id: string, cardIdPrefix: string, quantity: number }>, totalCards: number }>}
 */
const decodeDeckDataBlob = async (blob) => {
  if (!blob) return { cards: [], totalCards: 0 }

  const bytes = blob instanceof Uint8Array ? blob : new Uint8Array(blob)
  if (bytes.byteLength === 0) return { cards: [], totalCards: 0 }

  const decompressedStream = new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'))
  const crushed = await new Response(decompressedStream).text()
  const parsed = JSON.parse(JSONCrush.uncrush(crushed))
  const entries = Object.values(parsed || {})
  const cards = []
  let totalCards = 0

  for (let i = 0; i < entries.length; i++) {
    const item = entries[i]
    const quantity = Number(item?.quantity) || 0
    if (!item?.id || quantity <= 0) continue
    totalCards += quantity
    cards.push({ id: item.id, cardIdPrefix: item.cardIdPrefix ?? '', quantity })
  }

  return { cards, totalCards }
}

/**
 * Safely parse JSON string field.
 * @param {string | null | undefined} value
 * @param {any} fallback
 * @returns {any}
 */
const safeJsonParse = (value, fallback) => {
  if (!value) return fallback
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

/**
 * Extract pure card ID string from stored cover_cards_id JSON.
 * @param {string | null | undefined} raw
 * @returns {string | null}
 */
const extractCoverCardId = (raw) => {
  const parsed = safeJsonParse(raw, null)
  if (!parsed) return null
  return typeof parsed === 'string' ? parsed : typeof parsed.id === 'string' ? parsed.id : null
}

/**
 * Extract pure card ID string array from stored climax_cards_id JSON.
 * @param {string | null | undefined} raw
 * @returns {string[]}
 */
const extractClimaxCardIds = (raw) => {
  const parsed = safeJsonParse(raw, [])
  if (!Array.isArray(parsed)) return []
  const ids = []
  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i]
    const id = typeof item === 'string' ? item : item?.id
    if (typeof id === 'string' && id) ids.push(id)
  }
  return ids
}

/**
 * Parse and validate base64 cursor string.
 * @param {string | undefined} cursor
 * @returns {{ ok: true, value: any } | { ok: false }}
 */
const parseCursor = (cursor) => {
  if (!cursor) return { ok: true, value: null }
  if (cursor.length > 256) return { ok: false }
  try {
    const parsed = JSON.parse(atob(cursor))
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.k !== 'string' ||
      parsed.k.length === 0 ||
      (parsed.t !== undefined && !Number.isFinite(parsed.t)) ||
      (parsed.r !== undefined && !Number.isFinite(parsed.r))
    ) {
      return { ok: false }
    }
    return { ok: true, value: parsed }
  } catch {
    return { ok: false }
  }
}

/**
 * Parse and validate pagination limit (strictly positive integer clamped to 1..20, default 20).
 * @param {string | undefined} rawLimit
 * @returns {{ ok: true, value: number } | { ok: false }}
 */
const parseListLimit = (rawLimit) => {
  if (rawLimit === undefined || rawLimit === '') return { ok: true, value: MAX_LIST_LIMIT }
  const trimmed = rawLimit.trim()
  if (!POSITIVE_INT_RE.test(trimmed)) return { ok: false }
  const num = parseInt(trimmed, 10)
  if (num < 1) return { ok: false }
  return { ok: true, value: Math.min(MAX_LIST_LIMIT, num) }
}

/**
 * Endpoint 1: GET /api/v1/decks
 * Returns the API key owner's cloud-saved personal decks (max limit 20).
 * @param {AppContext} c
 * @returns {Promise<Response>}
 */
export const handleV1GetMyDecks = async (c) => {
  try {
    const user = c.get('openApiUser')
    const { limit, game_type, cursor, series, tags } = c.req.query()

    if (game_type && !VALID_GAMES.has(game_type)) {
      return createOpenApiError(c, 400, 'INVALID_PARAM', 'game_type 仅支持 ws、wsr 或 wsc')
    }

    const parsedCursor = parseCursor(cursor)
    if (!parsedCursor.ok) {
      return createOpenApiError(c, 400, 'INVALID_CURSOR', 'cursor 参数格式无效')
    }

    const parsedLimit = parseListLimit(limit)
    if (!parsedLimit.ok) {
      return createOpenApiError(c, 400, 'INVALID_PARAM', 'limit 必须为正整数（1–20）')
    }

    const limitNum = parsedLimit.value
    const conditions = ['user_id = ?1']
    const params = [user.id]

    if (game_type) {
      conditions.push(`game_type = ?${params.length + 1}`)
      params.push(game_type)
    }

    if (series) {
      conditions.push(`series_id = ?${params.length + 1}`)
      params.push(series)
    }

    if (tags) {
      const tagList = Array.from(
        new Set(
          tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        )
      ).slice(0, MAX_TAGS_FILTER)
      if (tagList.length > 0) {
        const placeholders = tagList.map((_, idx) => `?${params.length + 1 + idx}`).join(', ')
        conditions.push(
          `EXISTS (SELECT 1 FROM json_each(decks.tags) WHERE value IN (${placeholders}))`
        )
        params.push(...tagList)
      }
    }

    if (parsedCursor.value) {
      conditions.push(`(updated_at, key) < (?${params.length + 1}, ?${params.length + 2})`)
      params.push(parsedCursor.value.t || 0, parsedCursor.value.k)
    }

    const query = `
      SELECT key, deck_name, series_id, game_type, cover_cards_id, tags, updated_at
      FROM decks
      WHERE ${conditions.join(' AND ')}
      ORDER BY updated_at DESC, key DESC
      LIMIT ?${params.length + 1}
    `

    const { results } = await c.env.DB.prepare(query)
      .bind(...params, limitNum + 1)
      .all()

    const hasMore = results.length > limitNum
    const items = hasMore ? results.slice(0, limitNum) : results

    const nextCursor =
      hasMore && items.length > 0
        ? btoa(
            JSON.stringify({
              t: items[items.length - 1].updated_at || 0,
              k: items[items.length - 1].key,
            })
          )
        : null

    const data = items.map((row) => ({
      key: row.key,
      deck_name: row.deck_name,
      series_id: row.series_id,
      game_type: row.game_type,
      cover_card_id: extractCoverCardId(row.cover_cards_id),
      tags: safeJsonParse(row.tags, []),
    }))

    return c.json({
      data,
      pagination: {
        limit: limitNum,
        next_cursor: nextCursor,
        has_more: hasMore,
      },
    })
  } catch (error) {
    console.error('Error in GET /api/v1/decks:', error)
    return createOpenApiError(c, 500, 'INTERNAL_ERROR', '服务器内部错误')
  }
}

/**
 * Endpoint 2: GET /api/v1/gallery/decks
 * Returns public decks from the gallery without exposing internal user IDs (max limit 20).
 * @param {AppContext} c
 * @returns {Promise<Response>}
 */
export const handleV1GetGalleryDecks = async (c) => {
  try {
    const { limit, series, game_type, sort = 'newest', cursor } = c.req.query()

    if (game_type && !VALID_GAMES.has(game_type)) {
      return createOpenApiError(c, 400, 'INVALID_PARAM', 'game_type 仅支持 ws、wsr 或 wsc')
    }
    if (!VALID_SORTS.has(sort)) {
      return createOpenApiError(c, 400, 'INVALID_PARAM', 'sort 仅支持 newest 或 rating_desc')
    }

    const parsedCursor = parseCursor(cursor)
    if (!parsedCursor.ok) {
      return createOpenApiError(c, 400, 'INVALID_CURSOR', 'cursor 参数格式无效')
    }

    const parsedLimit = parseListLimit(limit)
    if (!parsedLimit.ok) {
      return createOpenApiError(c, 400, 'INVALID_PARAM', 'limit 必须为正整数（1–20）')
    }

    const limitNum = parsedLimit.value
    const cacheQs = new URLSearchParams({ limit: String(limitNum), sort })
    if (game_type) cacheQs.set('game_type', game_type)
    if (series) cacheQs.set('series', series)
    if (cursor) cacheQs.set('cursor', cursor)
    const cachePath = `/v1/gallery/decks?${cacheQs.toString()}`

    const cachedRes = await matchEdgeCache(c, cachePath)
    if (cachedRes) return cachedRes

    const conditions = []
    const params = []

    if (game_type) {
      conditions.push(`game_type = ?${params.length + 1}`)
      params.push(game_type)
    }

    if (series) {
      conditions.push(`series_id = ?${params.length + 1}`)
      params.push(series)
    }

    const cursorObj = parsedCursor.value
    const isRatingSort = sort === 'rating_desc'
    const orderByClause = isRatingSort
      ? 'rating_avg DESC, updated_at DESC, key DESC'
      : 'updated_at DESC, key DESC'

    if (cursorObj) {
      if (isRatingSort) {
        conditions.push(
          `(rating_avg, updated_at, key) < (?${params.length + 1}, ?${params.length + 2}, ?${params.length + 3})`
        )
        params.push(cursorObj.r || 0, cursorObj.t || 0, cursorObj.k)
      } else {
        conditions.push(`(updated_at, key) < (?${params.length + 1}, ?${params.length + 2})`)
        params.push(cursorObj.t || 0, cursorObj.k)
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    const query = `
      SELECT key, deck_name, series_id, game_type, cover_cards_id, climax_cards_id, updated_at,
             rating_avg, rating_count, tournament_type, participant_count, placement, article_link
      FROM decks_gallery
      ${whereClause}
      ORDER BY ${orderByClause}
      LIMIT ?${params.length + 1}
    `

    const { results } = await c.env.DB.prepare(query)
      .bind(...params, limitNum + 1)
      .all()

    const hasMore = results.length > limitNum
    const items = hasMore ? results.slice(0, limitNum) : results

    let nextCursor = null
    if (hasMore && items.length > 0) {
      const last = items[items.length - 1]
      const cursorData = { t: last.updated_at || 0, k: last.key }
      if (isRatingSort) cursorData.r = last.rating_avg || 0
      nextCursor = btoa(JSON.stringify(cursorData))
    }

    const data = items.map((row) => ({
      key: row.key,
      deck_name: row.deck_name,
      series_id: row.series_id,
      game_type: row.game_type,
      cover_card_id: extractCoverCardId(row.cover_cards_id),
      climax_card_ids: extractClimaxCardIds(row.climax_cards_id),
      rating_avg: row.rating_avg ?? 0,
      rating_count: row.rating_count ?? 0,
      tournament_type: row.tournament_type || null,
      participant_count: row.participant_count || null,
      placement: row.placement || null,
      article_link: row.article_link || null,
    }))

    return respondWithEdgeCache(c, cachePath, EDGE_CACHE_TTL_GALLERY, {
      data,
      pagination: {
        limit: limitNum,
        next_cursor: nextCursor,
        has_more: hasMore,
      },
    })
  } catch (error) {
    console.error('Error in GET /api/v1/gallery/decks:', error)
    return createOpenApiError(c, 500, 'INTERNAL_ERROR', '服务器内部错误')
  }
}

/**
 * Endpoint 3: GET /api/v1/decks/:key
 * Fetches a deck by its U-CLIMAX share key and decompresses deck_data into a clean card list.
 * @param {AppContext} c
 * @returns {Promise<Response>}
 */
export const handleV1GetDeckByKey = async (c) => {
  try {
    const key = c.req.param('key')?.trim()
    if (!key || key.length > 64) {
      return createOpenApiError(c, 400, 'INVALID_PARAM', '卡组分享代码 key 无效')
    }

    const cachePath = `/v1/decks/${encodeURIComponent(key)}`
    const cachedRes = await matchEdgeCache(c, cachePath)
    if (cachedRes) return cachedRes

    let row = await c.env.DB.prepare(
      'SELECT key, deck_name, series_id, game_type, cover_cards_id, deck_data FROM decks_gallery WHERE key = ?1'
    )
      .bind(key)
      .first()

    if (!row) {
      row = await c.env.DB.prepare(
        'SELECT key, deck_name, series_id, game_type, cover_cards_id, deck_data FROM decks WHERE key = ?1'
      )
        .bind(key)
        .first()
    }

    if (!row) {
      return createOpenApiError(c, 404, 'DECK_NOT_FOUND', '未找到对应分享代码的卡组')
    }

    const { cards, totalCards } = await decodeDeckDataBlob(row.deck_data)

    return respondWithEdgeCache(c, cachePath, EDGE_CACHE_TTL_DECK, {
      data: {
        key: row.key,
        deck_name: row.deck_name,
        series_id: row.series_id,
        game_type: row.game_type,
        cover_card_id: extractCoverCardId(row.cover_cards_id),
        total_cards: totalCards,
        cards,
      },
    })
  } catch (error) {
    console.error('Error in GET /api/v1/decks/:key:', error)
    return createOpenApiError(c, 500, 'INTERNAL_ERROR', '服务器内部错误')
  }
}

/**
 * Endpoint 4: GET /api/v1/cards
 * Queries a single card (`?id=5HY/W101-001`) or comma-separated batch (`?id=id1,id2,...`, max 10).
 * Consumes 1 daily quota point per requested card.
 * Automatically resolves WS / WSR / WSC editions directly from card IDs.
 * @param {AppContext} c
 * @returns {Promise<Response>}
 */
export const handleV1GetCards = async (c) => {
  try {
    const rawId = c.req.query('id')?.trim()

    if (!rawId) {
      return createOpenApiError(
        c,
        400,
        'INVALID_PARAM',
        `请提供 id 查询参数（批量查询请用逗号分隔，单次最多 ${MAX_BATCH_CARDS} 张）`
      )
    }

    if (rawId.includes(',')) {
      if (rawId.length > MAX_BATCH_RAW_LEN) {
        return createOpenApiError(
          c,
          400,
          'BATCH_LIMIT_EXCEEDED',
          `单次批量查询最多支持 ${MAX_BATCH_CARDS} 张卡片`
        )
      }

      const seen = new Set()
      const requestedItems = []
      const parts = rawId.split(',')
      for (let i = 0; i < parts.length; i++) {
        const trimmed = parts[i].trim()
        if (!trimmed) continue
        if (trimmed.length > MAX_CARD_ID_LEN) {
          return createOpenApiError(c, 400, 'INVALID_CARD_ID', '包含无效格式的卡号')
        }
        const upper = trimmed.toUpperCase()
        if (!seen.has(upper)) {
          if (requestedItems.length >= MAX_BATCH_CARDS) {
            return createOpenApiError(
              c,
              400,
              'BATCH_LIMIT_EXCEEDED',
              `单次批量查询最多支持 ${MAX_BATCH_CARDS} 张卡片`
            )
          }
          seen.add(upper)
          requestedItems.push({ raw: trimmed, upper })
        }
      }

      if (requestedItems.length === 0) {
        return createOpenApiError(c, 400, 'INVALID_PARAM', 'id 参数不能为空')
      }

      const quotaError = await consumeOpenApiQuota(c, requestedItems.length)
      if (quotaError) return quotaError

      const batchCachePath = `/v1/cards?mode=batch&ids=${encodeURIComponent(
        requestedItems.map((i) => i.upper).join(',')
      )}`
      const cachedBatchRes = await matchEdgeCache(c, batchCachePath)
      if (cachedBatchRes) return cachedBatchRes

      const resolvedMap = await resolveCardsBatch(c, requestedItems)
      const data = []
      const notFound = []

      for (let i = 0; i < requestedItems.length; i++) {
        const item = requestedItems[i]
        const card = resolvedMap.get(item.upper)
        if (card) data.push(card)
        else notFound.push(item.raw)
      }

      if (notFound.length === 0) {
        return respondWithEdgeCache(c, batchCachePath, EDGE_CACHE_TTL_CARDS, {
          data,
          not_found: notFound,
        })
      }

      return c.json({ data, not_found: notFound })
    }

    const candidates = rawId.length <= MAX_CARD_ID_LEN ? getCandidateManifestKeys(rawId) : null
    if (!candidates) {
      return createOpenApiError(c, 400, 'INVALID_CARD_ID', '卡号格式无效，示例：5HY/W101-001')
    }

    const quotaError = await consumeOpenApiQuota(c, 1)
    if (quotaError) return quotaError

    const upperId = rawId.toUpperCase()
    const singleCachePath = `/v1/cards?mode=single&id=${encodeURIComponent(upperId)}`
    const cachedSingleRes = await matchEdgeCache(c, singleCachePath)
    if (cachedSingleRes) return cachedSingleRes

    const card = await resolveSingleCard(c, upperId, candidates)
    if (!card) {
      return createOpenApiError(c, 404, 'CARD_NOT_FOUND', `未找到卡片：${rawId}`)
    }

    return respondWithEdgeCache(c, singleCachePath, EDGE_CACHE_TTL_CARDS, { data: card })
  } catch (error) {
    console.error('Error in GET /api/v1/cards:', error)
    return createOpenApiError(c, 500, 'INTERNAL_ERROR', '服务器内部错误')
  }
}
