import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { etag } from 'hono/etag'
import {
  handleSendVerificationCode,
  handleVerifyAndRegister,
  handleLogin,
  handleRefreshSession,
  handleForgotPasswordRequest,
  handleResetPassword,
  authMiddleware,
} from './lib/auth.js'
import { handleAfdianWebhook } from './services/afdian.js'
import {
  handleCreateDeck,
  handleGetDecks,
  handleGetDecksMeta,
  handleGetDeckByKey,
  handleDeleteDeck,
  handleUpdateDeck,
  handleGetDecklogData,
  handleUpdateDeckTags,
} from './lib/decks.js'
import {
  handleGetDecksGallery,
  handleGetUserDecksGallery,
  handleDeleteGalleryDeck,
  handleGetMyGalleryCount,
  handleRateDeck,
  handleGetMyDeckRating,
  handleUpdateGalleryDeckMetadata,
} from './lib/gallery.js'
import { handleGetNotices, handleCreateNotice, handleDeleteNotice } from './lib/notices.js'
import {
  createRateLimiter,
  emailBodyKeyExtractor,
  ipKeyExtractor,
  userIdFromJwtKeyExtractor,
} from './lib/ratelimit.js'
import { handleInitiatePayment } from './lib/payments.js'
import { handleGetSeriesPrices, handleGetSeriesHashes } from './lib/prices.js'
import { handleCreateTranslationReport } from './lib/reports.js'
import { handleGetReleases, handleGetReleaseImage } from './lib/releases.js'
import {
  handleGetDeveloperKey,
  handleGenerateDeveloperKey,
  handleToggleDeveloperKey,
  openApiAuthMiddleware,
  openApiQuotaMiddleware,
} from './lib/open-api-auth.js'
import {
  handleV1GetMyDecks,
  handleV1GetGalleryDecks,
  handleV1GetDeckByKey,
  handleV1GetCards,
} from './lib/open-api.js'
import { cleanupDatabase } from './services/db-cleanup.js'
import { ScraperPool, getScraperPool } from './services/scraper-pool.js'
import { parseTokens } from './services/scraper.js'
import { syncReleaseSchedule, syncReleaseScheduleIfStale } from './services/release-scraper.js'
import { publicCache } from './lib/utils.js'

/** @type {AppInstance} */
const app = new Hono().basePath('/api')

// Enable CORS for Tauri desktop/mobile clients and local development (internal APIs only; /api/v1/* uses open CORS)
const internalCors = cors({
  origin: (origin) => {
    if (!origin) return 'https://www.uclimax.top'
    if (
      origin === 'http://tauri.localhost' ||
      origin === 'https://tauri.localhost' ||
      origin === 'tauri://localhost' ||
      origin === 'https://www.uclimax.top' ||
      origin === 'https://test.uclimax.top' ||
      origin === 'https://uclimax.top' ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    ) {
      return origin
    }
    return null
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'],
  allowHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'If-None-Match',
    'Accept',
    'Accept-Language',
    'Origin',
    'UA',
    'ua',
    'X-URL-Hash',
  ],
  exposeHeaders: ['Content-Length', 'ETag', 'X-URL-Hash'],
  maxAge: 86400,
  credentials: true,
})

app.use('*', async (c, next) => {
  if (c.req.path.startsWith('/api/v1')) return next()
  return internalCors(c, next)
})

// Open CORS for versioned public developer API (/api/v1/*)
app.use(
  '/v1/*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'HEAD', 'OPTIONS'],
    allowHeaders: ['Authorization', 'X-API-Key', 'Content-Type', 'Accept'],
    exposeHeaders: [
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset',
      'Retry-After',
      'X-Cache',
    ],
    maxAge: 86400,
  })
)

// Enable global ETag calculation (allows 304 Not Modified zero-byte response on weak networks)
app.use('*', etag())

// Fallback safety middleware: guarantee private no-cache for endpoints that don't explicitly declare public cache
app.use('*', async (c, next) => {
  await next()
  if (!c.res.headers.has('Cache-Control')) {
    c.header('Cache-Control', 'private, no-cache, no-store, must-revalidate, max-age=0')
    c.header('Pragma', 'no-cache')
  }
})

// === Rate Limiter Middlewares ===
/** @type {AppMiddleware} */
const authCodeLimiter = (c, next) =>
  createRateLimiter({
    limiter: c.env.AUTH_CODE_LIMITER,
    keyExtractor: emailBodyKeyExtractor,
  })(c, next)

/** @type {AppMiddleware} */
const authActionLimiter = (c, next) =>
  createRateLimiter({
    limiter: c.env.AUTH_ACTION_LIMITER,
    keyExtractor: ipKeyExtractor,
  })(c, next)

/** @type {AppMiddleware} */
const apiUserLimiter = (c, next) =>
  createRateLimiter({
    limiter: c.env.API_USER_LIMITER,
    keyExtractor: userIdFromJwtKeyExtractor,
  })(c, next)

/** @type {AppMiddleware} */
const publicReadLimiter = (c, next) =>
  createRateLimiter({
    limiter: c.env.PUBLIC_READ_LIMITER,
    keyExtractor: ipKeyExtractor,
  })(c, next)

// === 公開的 Auth 路由 ===
/** @type {AppInstance} */
const authRoutes = new Hono()
authRoutes.post('/register/send-code', authCodeLimiter, handleSendVerificationCode)
authRoutes.post('/register/verify', authActionLimiter, handleVerifyAndRegister)
authRoutes.post('/login', authActionLimiter, handleLogin)
authRoutes.post('/password/forgot', authCodeLimiter, handleForgotPasswordRequest)
authRoutes.post('/password/reset', authActionLimiter, handleResetPassword)

// === 受保護的 Auth 路由 ===
authRoutes.post('/session/refresh', authMiddleware, apiUserLimiter, handleRefreshSession)

// === 受保護的 Deck 路由 ===
/** @type {AppInstance} */
const deckRoutes = new Hono()
deckRoutes.use('/*', authMiddleware, apiUserLimiter)
deckRoutes.post('/', handleCreateDeck)
deckRoutes.put('/:key', handleUpdateDeck)
deckRoutes.put('/:key/tags', handleUpdateDeckTags)
deckRoutes.get('/', handleGetDecks)
deckRoutes.get('/meta', handleGetDecksMeta)
deckRoutes.delete('/:key', handleDeleteDeck)

// === 公開的 Deck 路由 ===
/** @type {AppInstance} */
const publicDeckRoutes = new Hono()
publicDeckRoutes.use('/*', publicReadLimiter)
publicDeckRoutes.get(
  '/:key',
  publicCache({ maxAge: 60, sMaxAge: 300, staleWhileRevalidate: 600 }),
  handleGetDeckByKey
)

// === 公開的 Decklog 路由 ===
/** @type {AppInstance} */
const decklogRoutes = new Hono()
decklogRoutes.use('/*', publicReadLimiter)
decklogRoutes.get(
  '/:key',
  publicCache({ maxAge: 300, sMaxAge: 1800, staleWhileRevalidate: 3600 }),
  handleGetDecklogData
)

// === Gallery 路由 ===
/** @type {AppInstance} */
const galleryRoutes = new Hono()
// 公開讀取
galleryRoutes.get(
  '/decks',
  publicReadLimiter,
  publicCache({ maxAge: 15, sMaxAge: 60, staleWhileRevalidate: 120 }),
  handleGetDecksGallery
)
// 需要驗證
galleryRoutes.use('/*', authMiddleware, apiUserLimiter)
galleryRoutes.get('/my-decks', handleGetUserDecksGallery)
galleryRoutes.get('/my-count', handleGetMyGalleryCount)
galleryRoutes.put('/decks/:key', handleUpdateGalleryDeckMetadata)
galleryRoutes.delete('/decks/:key', handleDeleteGalleryDeck)
galleryRoutes.post('/decks/:key/rating', handleRateDeck)
galleryRoutes.get('/decks/:key/rating', handleGetMyDeckRating)

// === Notice 路由 ===
/** @type {AppInstance} */
const noticeRoutes = new Hono()
noticeRoutes.get(
  '/',
  publicReadLimiter,
  publicCache({ maxAge: 60, sMaxAge: 300, staleWhileRevalidate: 600 }),
  handleGetNotices
)
noticeRoutes.post('/', authMiddleware, apiUserLimiter, handleCreateNotice)
noticeRoutes.delete('/:id', authMiddleware, apiUserLimiter, handleDeleteNotice)

// === Price 路由 ===
/** @type {AppInstance} */
const priceRoutes = new Hono()
priceRoutes.get('/hashes', publicReadLimiter, handleGetSeriesHashes)
priceRoutes.get('/:seriesId', publicReadLimiter, handleGetSeriesPrices)

// === 受保護的 Payment 路由 ===
/** @type {AppInstance} */
const paymentRoutes = new Hono()
paymentRoutes.use('/*', authMiddleware, apiUserLimiter) // 必須登入才能創建訂單
paymentRoutes.post('/initiate', handleInitiatePayment)

// === Report 路由 ===
/** @type {AppInstance} */
const reportRoutes = new Hono()
reportRoutes.post('/translation', publicReadLimiter, handleCreateTranslationReport)

// === Releases 路由 ===
/** @type {AppInstance} */
const releaseRoutes = new Hono()
releaseRoutes.get(
  '/',
  publicReadLimiter,
  publicCache({ maxAge: 300, sMaxAge: 1800, staleWhileRevalidate: 3600 }),
  handleGetReleases
)
releaseRoutes.get('/image/:key', publicReadLimiter, handleGetReleaseImage)

// === Webhook 路由 (公開, 但受簽名保護) ===
/** @type {AppInstance} */
const webhookRoutes = new Hono()
webhookRoutes.post('/afdian', handleAfdianWebhook)

// === 開發者 API Key 管理路由 (需登入 JWT) ===
/** @type {AppInstance} */
const developerRoutes = new Hono()
developerRoutes.use('/*', authMiddleware, apiUserLimiter)
developerRoutes.get('/key', handleGetDeveloperKey)
developerRoutes.post('/key', handleGenerateDeveloperKey)
developerRoutes.patch('/key', handleToggleDeveloperKey)

// === 開放 API v1 路由 (API Key 認證 + 每日配額與防突發限流) ===
/** @type {AppInstance} */
const openApiV1Routes = new Hono()
openApiV1Routes.use('/*', openApiAuthMiddleware)
openApiV1Routes.get('/decks', openApiQuotaMiddleware, handleV1GetMyDecks)
openApiV1Routes.get('/decks/:key', openApiQuotaMiddleware, handleV1GetDeckByKey)
openApiV1Routes.get('/gallery/decks', openApiQuotaMiddleware, handleV1GetGalleryDecks)
openApiV1Routes.get('/cards', handleV1GetCards)

// === 組合所有路由 ===
app.route('/', authRoutes)
app.route('/decks', deckRoutes)
app.route('/shared-decks', publicDeckRoutes)
app.route('/decklog', decklogRoutes)
app.route('/gallery', galleryRoutes)
app.route('/notices', noticeRoutes)
app.route('/prices', priceRoutes)
app.route('/webhooks', webhookRoutes)
app.route('/payments', paymentRoutes)
app.route('/reports', reportRoutes)
app.route('/releases', releaseRoutes)
app.route('/developer', developerRoutes)
app.route('/v1', openApiV1Routes)

// === 系統預熱路由 ===
app.get('/warmup', publicReadLimiter, async (c) => {
  const pool = getScraperPool(c.env)
  const keys = parseTokens(c.env.SCRAPER_API_KEY)
  if (pool && keys.length > 0) {
    await pool.sync(keys)
  }
  const releasesSynced = await syncReleaseScheduleIfStale(c.env, c.executionCtx)
  return c.json({
    success: true,
    message: 'ScraperPool warmed up',
    releasesSynced,
  })
})

export { ScraperPool }

export default {
  fetch: app.fetch,
  /**
   * Handles Cloudflare Workers Cron Triggers scheduled tasks.
   * Dispatches tasks based on the `event.cron` string defined in the `wrangler.jsonc` crons array.
   * (When testing locally, append the URL-encoded `?cron` parameter to the `/cdn-cgi/handler/scheduled` request)
   *
   * @param {ScheduledController} event - The scheduled controller containing the cron string that triggered the event.
   * @param {Env} env - Environment variables and bindings.
   * @param {ExecutionContext} ctx - Execution context providing methods like waitUntil.
   */
  scheduled: async (event, env, ctx) => {
    if (event.cron === '0 0 * * 7') {
      ctx.waitUntil(cleanupDatabase(env))
    } else if (event.cron === '5 3,15 * * *') {
      ctx.waitUntil(syncReleaseSchedule(env, ctx))
    } else {
      const pool = getScraperPool(env)
      const keys = parseTokens(env.SCRAPER_API_KEY)
      if (pool && keys.length > 0) {
        ctx.waitUntil(pool.sync(keys))
      }
    }
  },
}
