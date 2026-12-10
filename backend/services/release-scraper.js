import { fetchPageWithFallback, createBrowserHeaders, sleep } from './scraper.js'

export const SCHEDULE_KV_KEY = 'schedule:latest'
export const RELEASE_IMAGE_KEY_REGEX = /^img:(ws|wsr):[a-z0-9]{14}$/

const JST_OFFSET_MS = 9 * 60 * 60 * 1000
const MAX_PAGES_PER_SITE = 5
const IMAGE_CONCURRENCY = 4

const NAMED_HTML_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

const CATEGORY_ID_MAP = {
  ブースターパック: 1,
  エクストラブースター: 2,
  トライアルデッキ: 3,
  その他: 4,
  プレミアムブースター: 6,
}

const HTML_ENTITY_RE = /&(?:#x([0-9a-fA-F]+)|#(\d+)|([a-zA-Z]+));/g
const HTML_TAG_RE = /<[^>]+>/g
const WHITESPACE_RE = /\s+/g
const WS_DATE_RE = /(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日/
const WSR_DATE_RE = /(\d{4})\s*[/.\-年]\s*(\d{1,2})\s*[/.\-月]\s*(\d{1,2})/
const WSR_TITLE_PREFIX_RE =
  /^(?:ブースターパック|トライアルデッキ|スペシャルカードセット)[\s\u3000]+/

const WS_ITEM_SPLIT_RE = /<li\s+class="products__item"[^>]*>/i
const WS_HREF_RE =
  /<a[^>]+href="([^"]+)"[^>]*class="products__link"|<a[^>]+class="products__link"[^>]+href="([^"]+)"|<a[^>]+href="([^"]+)"/i
const IMG_SRC_RE = /<img[^>]+src="([^"]+)"/i
const WS_CAT_RE = /class="products__catItem"[^>]*>([\s\S]*?)<\/li>/i
const WS_NAME_RE = /class="products__name"[^>]*>([\s\S]*?)<\/p>/i
const WS_DATE_FIELD_RE = /class="products__salesdate"[^>]*>([\s\S]*?)<\/p>/i

const WSR_ITEM_SPLIT_RE = /<div\s+class="archiveList-Item"[^>]*>/i
const WSR_HREF_RE = /<a[^>]+href="([^"]+)"/i
const WSR_CAT_RE = /class="archiveList-Category[^"]*"[^>]*>([\s\S]*?)<\/div>/i
const WSR_TITLE_RE = /class="archiveList-Title[^"]*"[^>]*>([\s\S]*?)<\/div>/i
const WSR_DATE_FIELD_RE = /class="info-Text[^"]*"[^>]*>([\s\S]*?)<\/div>/i

/**
 * Returns the current date string in Japan Standard Time (UTC+9, no DST) as "YYYY-MM-DD".
 * @param {number} [nowMs=Date.now()]
 * @returns {string}
 */
export const getJstDateString = (nowMs = Date.now()) => {
  return new Date(nowMs + JST_OFFSET_MS).toISOString().slice(0, 10)
}

/**
 * Single-pass HTML entity decoder with O(1) fast path when no ampersand is present.
 * @param {string} str
 * @returns {string}
 */
const decodeHtmlEntities = (str) => {
  if (!str || !str.includes('&')) return str || ''
  return str.replace(HTML_ENTITY_RE, (match, hex, dec, name) => {
    if (hex) return String.fromCodePoint(Number.parseInt(hex, 16))
    if (dec) return String.fromCodePoint(Number.parseInt(dec, 10))
    return NAMED_HTML_ENTITIES[name] ?? match
  })
}

/**
 * Deterministic 14-char base36 hash (dual 32-bit FNV-1a) for stable KV image keys.
 * @param {string} str
 * @returns {string}
 */
const hashUrl = (str) => {
  let h1 = 0x811c9dc5
  let h2 = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193)
    h2 = Math.imul(h2 ^ c ^ (i & 0xff), 0x01000193)
  }
  return `${(h1 >>> 0).toString(36).padStart(7, '0')}${(h2 >>> 0).toString(36).padStart(7, '0')}`
}

/**
 * Parses an exact release date ("YYYY-MM-DD"), rejecting order periods ("～" / "期間").
 * @param {string | undefined} rawDate
 * @param {RegExp} regex
 * @returns {string | null}
 */
const parseExactDate = (rawDate, regex) => {
  if (!rawDate || rawDate.includes('～') || rawDate.includes('期間')) return null
  const match = regex.exec(rawDate)
  if (!match) return null
  const year = Number.parseInt(match[1], 10)
  const month = Number.parseInt(match[2], 10)
  const day = Number.parseInt(match[3], 10)
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null
  return `${year}-${month < 10 ? '0' : ''}${month}-${day < 10 ? '0' : ''}${day}`
}

/**
 * Resolves a possibly relative URL against a base origin, allowing only http(s).
 * @param {string | undefined} rawUrl
 * @param {string} baseUrl
 * @returns {string}
 */
const normalizeHttpUrl = (rawUrl, baseUrl) => {
  if (!rawUrl) return ''
  try {
    const resolved = new URL(decodeHtmlEntities(rawUrl.trim()), baseUrl)
    if (resolved.protocol === 'https:' || resolved.protocol === 'http:') return resolved.href
  } catch {
    // ignore invalid URL
  }
  return ''
}

/**
 * Extracts item HTML up to the closing anchor tag without allocating split arrays.
 * @param {string} chunk
 * @returns {string}
 */
const sliceToAnchorEnd = (chunk) => {
  const endIdx = chunk.indexOf('</a>')
  return endIdx === -1 ? chunk : chunk.slice(0, endIdx)
}

/**
 * Parses a single page of https://ws-tcg.com/products/ HTML.
 * Checks release date first to avoid running unnecessary regexes on past items.
 * @param {string} html
 * @param {string} todayJst
 * @param {number} page
 * @returns {{ items: Array<object>, reachedPast: boolean, hasNextPage: boolean }}
 */
const parseWsProductsPage = (html, todayJst, page) => {
  const chunks = html.split(WS_ITEM_SPLIT_RE)
  const items = []
  let reachedPast = false

  for (let i = 1; i < chunks.length; i++) {
    const itemHtml = sliceToAnchorEnd(chunks[i])
    const date = parseExactDate(WS_DATE_FIELD_RE.exec(itemHtml)?.[1], WS_DATE_RE)
    if (!date) continue
    if (date < todayJst) {
      reachedPast = true
      continue
    }

    const rawName = WS_NAME_RE.exec(itemHtml)?.[1]
    if (!rawName) continue
    const name = decodeHtmlEntities(rawName.replace(HTML_TAG_RE, ''))
      .replace(WHITESPACE_RE, ' ')
      .trim()
    if (!name) continue

    const hrefMatch = WS_HREF_RE.exec(itemHtml)
    const url = normalizeHttpUrl(
      hrefMatch?.[1] || hrefMatch?.[2] || hrefMatch?.[3],
      'https://ws-tcg.com'
    )
    const sourceImageUrl = normalizeHttpUrl(IMG_SRC_RE.exec(itemHtml)?.[1], 'https://ws-tcg.com')
    const category = CATEGORY_ID_MAP[WS_CAT_RE.exec(itemHtml)?.[1]?.trim()] ?? null

    items.push({
      id: `ws:${hashUrl(url || `${name}:${date}:${category}`)}`,
      game: 'ws',
      name,
      category,
      date,
      url,
      imageKey: null,
      sourceImageUrl,
    })
  }

  return {
    items,
    reachedPast,
    hasNextPage: html.includes(`/products/page/${page + 1}/`),
  }
}

/**
 * Parses a single page of https://ws-rose.com/products/ HTML.
 * Checks release date first to avoid running unnecessary regexes on past items.
 * @param {string} html
 * @param {string} todayJst
 * @param {number} page
 * @returns {{ items: Array<object>, reachedPast: boolean, hasNextPage: boolean }}
 */
const parseWsrProductsPage = (html, todayJst, page) => {
  const chunks = html.split(WSR_ITEM_SPLIT_RE)
  const items = []
  let reachedPast = false

  for (let i = 1; i < chunks.length; i++) {
    const itemHtml = sliceToAnchorEnd(chunks[i])
    const date = parseExactDate(WSR_DATE_FIELD_RE.exec(itemHtml)?.[1], WSR_DATE_RE)
    if (!date) continue
    if (date < todayJst) {
      reachedPast = true
      continue
    }

    const rawTitle = WSR_TITLE_RE.exec(itemHtml)?.[1]
    if (!rawTitle) continue
    const name = decodeHtmlEntities(rawTitle.replace(HTML_TAG_RE, ''))
      .replace(WHITESPACE_RE, ' ')
      .trim()
      .replace(WSR_TITLE_PREFIX_RE, '')
      .trim()
    if (!name) continue

    const url = normalizeHttpUrl(WSR_HREF_RE.exec(itemHtml)?.[1], 'https://ws-rose.com')
    const sourceImageUrl = normalizeHttpUrl(IMG_SRC_RE.exec(itemHtml)?.[1], 'https://ws-rose.com')
    const category = CATEGORY_ID_MAP[WSR_CAT_RE.exec(itemHtml)?.[1]?.trim()] ?? null

    items.push({
      id: `wsr:${hashUrl(url || `${name}:${date}:${category}`)}`,
      game: 'wsr',
      name,
      category,
      date,
      url,
      imageKey: null,
      sourceImageUrl,
    })
  }

  return {
    items,
    reachedPast,
    hasNextPage: html.includes(`/products/page/${page + 1}`),
  }
}

/**
 * Crawls upcoming products for one site starting at page 1 until past JST date is reached.
 * @param {'ws' | 'wsr'} game
 * @param {string} todayJst
 * @param {Env} env
 * @param {ExecutionContext | null} [ctx=null]
 * @returns {Promise<Array<object>>}
 */
const crawlSiteProducts = async (game, todayJst, env, ctx = null) => {
  const isProd = import.meta.env.PROD
  const baseOrigin = game === 'ws' ? 'https://ws-tcg.com' : 'https://ws-rose.com'
  const parsePage = game === 'ws' ? parseWsProductsPage : parseWsrProductsPage

  const collected = []
  const seenIds = new Set()

  for (let page = 1; page <= MAX_PAGES_PER_SITE; page++) {
    const pageUrl = page === 1 ? `${baseOrigin}/products/` : `${baseOrigin}/products/page/${page}/`
    const res = await fetchPageWithFallback(
      pageUrl,
      { headers: createBrowserHeaders({ Referer: `${baseOrigin}/` }) },
      env,
      isProd,
      2,
      ctx
    )

    if (!res.ok) {
      throw new Error(`[ReleaseScraper] ${game} page ${page} returned HTTP ${res.status}`)
    }

    const { items, reachedPast, hasNextPage } = parsePage(await res.text(), todayJst, page)
    for (const item of items) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id)
        collected.push(item)
      }
    }

    if (reachedPast || !hasNextPage) break
    await sleep(150)
  }

  // ES2019+ Array.prototype.sort is guaranteed stable; ISO dates compare lexicographically in-place
  collected.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  return collected
}

/**
 * Runs an async worker over an array in fixed-size concurrent batches.
 * @template T
 * @param {T[]} list
 * @param {number} concurrency
 * @param {(item: T) => Promise<void>} fn
 * @returns {Promise<void>}
 */
const runInBatches = async (list, concurrency, fn) => {
  for (let i = 0; i < list.length; i += concurrency) {
    await Promise.all(list.slice(i, i + concurrency).map(fn))
  }
}

/**
 * Syncs missing product images into KV, strips internal sourceImageUrl, and deletes orphaned keys.
 * @param {Array<object>} wsItems
 * @param {Array<object>} wsrItems
 * @param {Set<string>} staleKeys - Pre-populated with all previously cached image keys (mutated in-place).
 * @param {Env} env
 * @param {ExecutionContext | null} [ctx=null]
 * @returns {Promise<{ syncedCount: number, reusedCount: number, deletedCount: number }>}
 */
const syncImagesToKv = async (wsItems, wsrItems, staleKeys, env, ctx = null) => {
  const kv = env.RELEASE_SCHEDULE_KV
  const isProd = import.meta.env.PROD
  const keptKeys = new Set()
  const pendingDownloads = new Map()

  const processList = (list) => {
    for (const item of list) {
      const sourceUrl = item.sourceImageUrl
      delete item.sourceImageUrl

      if (!sourceUrl) {
        if (item.imageKey && staleKeys.delete(item.imageKey)) {
          keptKeys.add(item.imageKey)
        }
        continue
      }

      const imageKey = `img:${item.game}:${hashUrl(sourceUrl)}`
      item.imageKey = imageKey

      if (keptKeys.has(imageKey)) continue
      if (staleKeys.delete(imageKey)) {
        keptKeys.add(imageKey)
        continue
      }

      let task = pendingDownloads.get(imageKey)
      if (!task) {
        task = { game: item.game, sourceUrl, items: [] }
        pendingDownloads.set(imageKey, task)
      }
      task.items.push(item)
    }
  }

  processList(wsItems)
  processList(wsrItems)

  let syncedCount = 0
  await runInBatches(
    Array.from(pendingDownloads.entries()),
    IMAGE_CONCURRENCY,
    async ([key, task]) => {
      try {
        const referer = task.game === 'ws' ? 'https://ws-tcg.com/' : 'https://ws-rose.com/'
        const res = await fetchPageWithFallback(
          task.sourceUrl,
          {
            headers: createBrowserHeaders({
              Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
              Referer: referer,
            }),
          },
          env,
          isProd,
          1,
          ctx
        )
        if (!res.ok) throw new Error(`HTTP ${res.status}`)

        let contentType = (res.headers.get('content-type') || '').split(';')[0].trim()
        if (!contentType.startsWith('image/')) throw new Error(`Unexpected type: ${contentType}`)

        let buffer = await res.arrayBuffer()
        if (buffer.byteLength === 0) throw new Error('Empty image body')

        if (env.IMAGES) {
          try {
            const transformed = await env.IMAGES.input(new Response(buffer).body)
              .transform({ width: task.game === 'wsr' ? 640 : 400, fit: 'scale-down' })
              .output({ format: 'image/webp', quality: 82 })
            const webpBuffer = await transformed.response().arrayBuffer()
            if (webpBuffer.byteLength > 0) {
              buffer = webpBuffer
              contentType = transformed.contentType()
            }
          } catch (transformErr) {
            console.warn(
              `[ReleaseScraper] WebP transform failed for ${task.sourceUrl}, using original:`,
              transformErr
            )
          }
        }

        await kv.put(key, buffer, { metadata: { contentType } })
        syncedCount++
      } catch (err) {
        console.warn(`[ReleaseScraper] Failed to fetch image ${task.sourceUrl}:`, err)
        for (const item of task.items) item.imageKey = null
      }
    }
  )

  let deletedCount = 0
  await runInBatches(Array.from(staleKeys), IMAGE_CONCURRENCY, async (key) => {
    try {
      await kv.delete(key)
      deletedCount++
    } catch (err) {
      console.warn(`[ReleaseScraper] Failed to delete stale image key ${key}:`, err)
    }
  })

  return { syncedCount, reusedCount: keptKeys.size, deletedCount }
}

/**
 * Crawls WS and WSR official product pages, syncs upcoming products (>= today JST) and
 * their images into RELEASE_SCHEDULE_KV, and cleans up expired images.
 * @param {Env} env
 * @param {ExecutionContext | null} [ctx=null]
 * @param {{ updatedAt?: number, jstDate?: string, ws?: Array<object>, wsr?: Array<object> } | null} [prefetchedPrevious]
 * @returns {Promise<{ updatedAt: number, jstDate: string, ws: Array<object>, wsr: Array<object> }>}
 */
export const syncReleaseSchedule = async (env, ctx = null, prefetchedPrevious = undefined) => {
  const kv = env.RELEASE_SCHEDULE_KV
  const todayJst = getJstDateString()

  const previous =
    prefetchedPrevious !== undefined
      ? prefetchedPrevious
      : (await kv.get(SCHEDULE_KV_KEY, 'json')) || null

  const staleKeys = new Set()
  if (previous) {
    for (const list of [previous.ws, previous.wsr]) {
      if (!list) continue
      for (const item of list) {
        if (item?.imageKey && RELEASE_IMAGE_KEY_REGEX.test(item.imageKey)) {
          staleKeys.add(item.imageKey)
        }
      }
    }
  }

  const [wsResult, wsrResult] = await Promise.allSettled([
    crawlSiteProducts('ws', todayJst, env, ctx),
    crawlSiteProducts('wsr', todayJst, env, ctx),
  ])

  let wsItems
  if (wsResult.status === 'fulfilled') {
    wsItems = wsResult.value
  } else {
    console.error(
      '[ReleaseScraper] WS crawl failed, keeping cached upcoming items:',
      wsResult.reason
    )
    wsItems = (previous?.ws || []).filter((item) => item.date >= todayJst)
  }

  let wsrItems
  if (wsrResult.status === 'fulfilled') {
    wsrItems = wsrResult.value
  } else {
    console.error(
      '[ReleaseScraper] WSR crawl failed, keeping cached upcoming items:',
      wsrResult.reason
    )
    wsrItems = (previous?.wsr || []).filter((item) => item.date >= todayJst)
  }

  const imageStats = await syncImagesToKv(wsItems, wsrItems, staleKeys, env, ctx)

  const payload = {
    updatedAt: Date.now(),
    jstDate: todayJst,
    ws: wsItems,
    wsr: wsrItems,
  }

  await kv.put(SCHEDULE_KV_KEY, JSON.stringify(payload))

  console.log(
    `[ReleaseScraper] Synced (${todayJst}): WS=${wsItems.length}, WSR=${wsrItems.length}, images(new=${imageStats.syncedCount}, reused=${imageStats.reusedCount}, deleted=${imageStats.deletedCount})`
  )

  return payload
}

/**
 * Syncs release schedule only when KV is empty, JST date rolled over, or cache exceeds minIntervalMs.
 * @param {Env} env
 * @param {ExecutionContext | null} [ctx=null]
 * @param {number} [minIntervalMs=600000]
 * @returns {Promise<boolean>} True if a sync ran, false if skipped due to fresh cache.
 */
export const syncReleaseScheduleIfStale = async (
  env,
  ctx = null,
  minIntervalMs = 10 * 60 * 1000
) => {
  const todayJst = getJstDateString()
  /** @type {{ updatedAt?: number, jstDate?: string, ws?: Array<object>, wsr?: Array<object> } | null} */
  const existing = (await env.RELEASE_SCHEDULE_KV.get(SCHEDULE_KV_KEY, 'json')) || null

  if (
    existing?.updatedAt &&
    existing.jstDate === todayJst &&
    Date.now() - existing.updatedAt < minIntervalMs
  ) {
    return false
  }

  await syncReleaseSchedule(env, ctx, existing)
  return true
}
