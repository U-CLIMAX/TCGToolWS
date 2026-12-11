import { verify } from 'hono/jwt'
import { createErrorResponse } from './utils.js'
import { seriesYytMap } from '../maps/series-yyt-map.js'
import {
  fetchPageWithFallback,
  createBrowserHeaders,
  extractCookies,
  sleep,
} from '../services/scraper.js'

/**
 * Fast non-cryptographic string hash (32-bit FNV-1a)
 * @param {string} str - String to hash.
 * @returns {string} Base36 encoded hash string.
 */
const getFastHash = (str) => {
  let hash = 2166136261
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

const PRICE_PAYLOAD_VERSION = 'v2'

/**
 * Precomputed versioned hash map for all series URLs (invalidates KV, CDN, and browser caches on format bump)
 * @type {Record<string, string>}
 */
const seriesHashMap = Object.fromEntries(
  Object.entries(seriesYytMap).map(([id, url]) => [
    id,
    getFastHash(`${PRICE_PAYLOAD_VERSION}:${url}`),
  ])
)

const PRICE_STRIP_REGEX = /[,円\s]/g

const PRICE_TAG_REGEX =
  /<span\b[^>]*class=["'](?=[^"']*\bborder-dark\b)(?=[^"']*\btext-center\b)[^"']*["'][^>]*>([^<]+)<\/span>|<strong\b[^>]*class=["'][^"']*\btext-end\b[^"']*["'][^>]*>([^<]+)<\/strong>/gi

/**
 * Extracts card ID -> integer price map from Yuyu-tei HTML pages in a single O(N) pass.
 * @param {string[]} htmls
 * @returns {Record<string, number>}
 */
export const parseYuyuTeiHtmlPrices = (htmls) => {
  const prices = Object.create(null)
  const seenCount = new Map()
  let currentCardId = null

  for (let i = 0; i < htmls.length; i++) {
    const html = htmls[i]
    if (!html) continue

    PRICE_TAG_REGEX.lastIndex = 0
    let match
    while ((match = PRICE_TAG_REGEX.exec(html)) !== null) {
      const cardId = match[1]
      const priceText = match[2]
      if (cardId !== undefined) {
        currentCardId = cardId.trim()
      } else if (priceText !== undefined && currentCardId) {
        const priceNum = parseInt(priceText.replace(PRICE_STRIP_REGEX, ''), 10)
        if (!Number.isNaN(priceNum)) {
          const count = (seenCount.get(currentCardId) || 0) + 1
          seenCount.set(currentCardId, count)
          if (count === 1) {
            prices[currentCardId] = priceNum
          } else if (count === 2) {
            prices[`${currentCardId}_`] = prices[currentCardId]
            prices[currentCardId] = priceNum
          }
          currentCardId = null
        }
      }
    }
  }

  return prices
}

/**
 * Handles fetching all series URL hashes.
 * @param {AppContext} c - Hono context object.
 * @returns {Response}
 */
export const handleGetSeriesHashes = async (c) => {
  return c.json(seriesHashMap, 200, {
    'Cache-Control': 'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600',
  })
}

/**
 * Handles fetching series prices from Yuyu-tei based on seriesId.
 * Looks up the series Yuyu-tei URL from backend seriesYytMap, fetches pages,
 * parses prices, and caches JSON in KV.
 * Returns empty JSON object (200 OK) if series has no price configuration.
 * @param {AppContext} c - Hono context object.
 * @returns {Promise<Response>}
 */
export const handleGetSeriesPrices = async (c) => {
  try {
    const seriesId = c.req.param('seriesId')

    if (!seriesId) {
      return createErrorResponse(c, 400, '缺少 seriesId')
    }

    const yytUrl = seriesYytMap[seriesId]
    // 若该系列无价格配置（例如非日版/无游游亭端点），正常返回空对象 200，不作为错误处理
    if (!yytUrl) {
      return c.body('{}', 200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
        'X-URL-Hash': '',
      })
    }

    // SSRF Protection / Sanity check: Validate URL domain and protocol
    try {
      const url = new URL(yytUrl)
      if (url.protocol !== 'https:' || !url.hostname.endsWith('yuyu-tei.jp')) {
        return createErrorResponse(c, 400, '无效的 url')
      }
    } catch {
      return createErrorResponse(c, 400, '无效的 url')
    }

    // 0. Determine user role from optional JWT
    let isPremium = false
    const authHeader = c.req.header('Authorization')
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7)
      try {
        const payload = await verify(token, c.env.JWT_SECRET, 'HS256')
        if (payload && payload.role !== 0) {
          isPremium = true
        }
      } catch {
        // Ignore invalid tokens for this optional check
      }
    }

    const urlHash = seriesHashMap[seriesId]
    const kvKey = isPremium ? `premium:${seriesId}:${urlHash}` : `${seriesId}:${urlHash}`
    const ttl = isPremium ? 3 * 60 * 60 : 24 * 60 * 60 // 3 hours vs 1 day

    const cacheControl = isPremium
      ? 'private, no-cache, must-revalidate'
      : 'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600'

    // 1. Check KV cache (stream pre-parsed JSON directly without re-parsing)
    const cachedJson = await c.env.DAILY_SERIES_PRICE_KV.get(kvKey)
    if (cachedJson) {
      return c.body(cachedJson, 200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': cacheControl,
        'Vary': 'Authorization, Accept-Encoding',
        'X-URL-Hash': urlHash,
      })
    }

    const clientUa = c.req.header('UA') || c.req.header('User-Agent') || ''

    const firstPageHeaders = createBrowserHeaders(
      {
        Referer: 'https://yuyu-tei.jp/',
      },
      '',
      clientUa
    )

    // 2. Fetch the first page to get pagination info
    const isProd = import.meta.env.PROD
    const firstPageRes = await fetchPageWithFallback(
      yytUrl,
      {
        headers: firstPageHeaders,
        cf: { cacheEverything: true, cacheTtl: 300 },
      },
      c.env,
      isProd,
      2,
      c.executionCtx
    )
    if (!firstPageRes.ok) {
      return createErrorResponse(c, 502, '无法从 Yuyu-tei 获取数据')
    }
    const firstPageHtml = await firstPageRes.text()

    // Extract cookies to maintain stateful browser session across pagination requests
    const setCookieHeader =
      typeof firstPageRes.headers.getSetCookie === 'function'
        ? firstPageRes.headers.getSetCookie()
        : firstPageRes.headers.get('set-cookie')
    const sessionCookie = extractCookies(setCookieHeader)

    // Find max page from pagination
    const pageMatches = firstPageHtml.match(/page=(\d+)/g)
    let maxPage = 1
    if (pageMatches) {
      const pages = pageMatches.map((m) => parseInt(m.match(/\d+/)[0]))
      maxPage = Math.max(...pages)
    }

    const htmls = new Array(maxPage)
    htmls[0] = firstPageHtml

    // 3. Fetch subsequent pages with controlled batch concurrency (2) and jitter delay
    if (maxPage > 1) {
      const subsequentHeaders = createBrowserHeaders(
        {
          Referer: yytUrl,
        },
        sessionCookie,
        clientUa
      )

      const remainingPages = Array.from({ length: maxPage - 1 }, (_, i) => i + 2)
      const CONCURRENCY = 2

      for (let i = 0; i < remainingPages.length; i += CONCURRENCY) {
        const batch = remainingPages.slice(i, i + CONCURRENCY)
        const batchPromises = batch.map(async (page) => {
          const pageUrl = `${yytUrl}&page=${page}`
          const res = await fetchPageWithFallback(
            pageUrl,
            {
              headers: subsequentHeaders,
              cf: { cacheEverything: true, cacheTtl: 300 },
            },
            c.env,
            isProd,
            2,
            c.executionCtx
          )
          if (res.ok) {
            htmls[page - 1] = await res.text()
          }
        })

        await Promise.all(batchPromises)

        // Add slight jitter delay between batches (100ms~180ms) to prevent burst rate limits
        if (i + CONCURRENCY < remainingPages.length) {
          await sleep(100 + Math.floor(Math.random() * 80))
        }
      }

      for (let i = 1; i < maxPage; i++) {
        if (!htmls[i]) return createErrorResponse(c, 502, '无法从 Yuyu-tei 获取数据')
      }
    }

    // 4. Parse HTML pages in Worker and cache compact JSON directly in KV
    const payloadJson = JSON.stringify(parseYuyuTeiHtmlPrices(htmls))

    // 5. Store in KV
    await c.env.DAILY_SERIES_PRICE_KV.put(kvKey, payloadJson, {
      expirationTtl: ttl,
    })

    return c.body(payloadJson, 200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
      'Vary': 'Authorization, Accept-Encoding',
      'X-URL-Hash': urlHash,
    })
  } catch (error) {
    console.error('Error fetching series prices:', error)
    return createErrorResponse(c, 500, '服務器內部錯誤')
  }
}
