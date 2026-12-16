import { createErrorResponse } from './utils.js'

const API_KEY_HEX_RE = /^[a-f0-9]{48}$/
const UTC8_OFFSET_MS = 8 * 60 * 60 * 1000
const DAY_SECONDS = 86400
const BURST_LIMIT_PER_MIN = 60

const textEncoder = new TextEncoder()

/** @type {Record<number, number | null>} */
const DAILY_QUOTA_BY_ROLE = {
  0: 100, // 普通用户
  1: 5000, // 付费会员
  2: null, // 开发者无限制
  4: null, // 合作伙伴无限制
}

/**
 * Convert Uint8Array bytes to lowercase hex string.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
const bytesToHex = (bytes) => {
  let hex = ''
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0')
  }
  return hex
}

/**
 * Compute current UTC+8 calendar date ('YYYY-MM-DD') and next midnight UTC+8 Unix timestamp (seconds).
 * @param {number} [nowMs=Date.now()]
 * @returns {{ usageDate: string, resetAt: number }}
 */
const getUtc8DateInfo = (nowMs = Date.now()) => {
  const shiftedDate = new Date(nowMs + UTC8_OFFSET_MS)
  const year = shiftedDate.getUTCFullYear()
  const monthIdx = shiftedDate.getUTCMonth()
  const dayNum = shiftedDate.getUTCDate()
  const usageDate = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
  const resetAt = Math.floor(
    (Date.UTC(year, monthIdx, dayNum) + DAY_SECONDS * 1000 - UTC8_OFFSET_MS) / 1000
  )
  return { usageDate, resetAt }
}

/**
 * Resolve daily limit for a user role (null indicates unlimited).
 * @param {number} role
 * @returns {number | null}
 */
const getDailyLimitForRole = (role) =>
  role in DAILY_QUOTA_BY_ROLE ? DAILY_QUOTA_BY_ROLE[role] : DAILY_QUOTA_BY_ROLE[0]

/**
 * Standardized JSON error response for public /api/v1/* endpoints.
 * @param {AppContext} c
 * @param {number} status
 * @param {string} code
 * @param {string} message
 * @returns {Response}
 */
export const createOpenApiError = (c, status, code, message) =>
  c.json({ error: { code, message } }, status)

/**
 * Compute hex-encoded SHA-256 digest using Web Crypto API.
 * @param {string} value
 * @returns {Promise<string>}
 */
const sha256Hex = async (value) => {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(value))
  return bytesToHex(new Uint8Array(digest))
}

/**
 * Generate a cryptographically secure 48-char hex API key (192-bit entropy).
 * @returns {{ rawKey: string, keyPrefix: string, keySuffix: string }}
 */
const generateRawApiKey = () => {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  const rawKey = bytesToHex(bytes)
  return {
    rawKey,
    keyPrefix: rawKey.slice(0, 6),
    keySuffix: rawKey.slice(-4),
  }
}

/**
 * Format masked display string matching `xxxxxx••••••••xxxx`.
 * @param {string} prefix
 * @param {string} suffix
 * @returns {string}
 */
const formatMaskedKey = (prefix, suffix) => `${prefix}••••••••${suffix}`

/**
 * Extract API key from `X-API-Key` header or `Authorization: Bearer <key>`.
 * @param {AppContext} c
 * @returns {string | null}
 */
const extractApiKey = (c) => {
  const headerKey = c.req.header('X-API-Key')?.trim()
  if (headerKey) return headerKey

  const authHeader = c.req.header('Authorization')?.trim()
  return authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
}

/**
 * Attach standard rate-limit response headers.
 * @param {AppContext} c
 * @param {{ limit: number | null, remaining: number | null, resetAt: number }} quota
 */
const setRateLimitHeaders = (c, quota) => {
  c.header('X-RateLimit-Limit', quota.limit === null ? 'unlimited' : String(quota.limit))
  c.header(
    'X-RateLimit-Remaining',
    quota.remaining === null ? 'unlimited' : String(Math.max(0, quota.remaining))
  )
  c.header('X-RateLimit-Reset', String(quota.resetAt))
}

/**
 * Handler: Get current user's API key metadata and today's quota usage.
 * Protected by JWT `authMiddleware`.
 * @param {AppContext} c
 * @returns {Promise<Response>}
 */
export const handleGetDeveloperKey = async (c) => {
  try {
    const user = c.get('user')
    const { usageDate, resetAt } = getUtc8DateInfo()
    const limit = getDailyLimitForRole(user.role)

    const [keyResult, usageResult] = await c.env.DB.batch([
      c.env.DB.prepare(
        'SELECT key_prefix, key_suffix, is_active FROM api_keys WHERE user_id = ?1'
      ).bind(user.id),
      c.env.DB.prepare(
        'SELECT request_count FROM api_daily_usage WHERE user_id = ?1 AND usage_date = ?2'
      ).bind(user.id, usageDate),
    ])

    const keyRow = keyResult.results?.[0] || null
    const used = usageResult.results?.[0]?.request_count || 0
    const unlimited = limit === null

    return c.json({
      key: keyRow
        ? {
            hasKey: true,
            maskedKey: formatMaskedKey(keyRow.key_prefix, keyRow.key_suffix),
            isActive: keyRow.is_active === 1,
          }
        : {
            hasKey: false,
            maskedKey: null,
            isActive: false,
          },
      quota: {
        used,
        limit,
        remaining: unlimited ? null : Math.max(0, limit - used),
        unlimited,
        resetAt,
        burstLimit: unlimited ? null : BURST_LIMIT_PER_MIN,
      },
    })
  } catch (error) {
    console.error('Error fetching developer API key info:', error)
    return createErrorResponse(c, 500, '服务器内部错误')
  }
}

/**
 * Handler: Generate or regenerate the user's API key (returns full key once).
 * Protected by JWT `authMiddleware`.
 * @param {AppContext} c
 * @returns {Promise<Response>}
 */
export const handleGenerateDeveloperKey = async (c) => {
  try {
    const user = c.get('user')
    const { rawKey, keyPrefix, keySuffix } = generateRawApiKey()
    const keyHash = await sha256Hex(rawKey)
    const now = Math.floor(Date.now() / 1000)

    const info = await c.env.DB.prepare(
      `INSERT INTO api_keys (user_id, key_hash, key_prefix, key_suffix, is_active, created_at, last_used_at)
       VALUES (?1, ?2, ?3, ?4, 1, ?5, NULL)
       ON CONFLICT(user_id) DO UPDATE SET
         key_hash = excluded.key_hash,
         key_prefix = excluded.key_prefix,
         key_suffix = excluded.key_suffix,
         is_active = 1,
         created_at = excluded.created_at,
         last_used_at = NULL`
    )
      .bind(user.id, keyHash, keyPrefix, keySuffix, now)
      .run()

    if (!info.success) {
      return createErrorResponse(c, 500, '生成 API Key 失败')
    }

    return c.json(
      {
        apiKey: rawKey,
        key: {
          hasKey: true,
          maskedKey: formatMaskedKey(keyPrefix, keySuffix),
          isActive: true,
        },
      },
      201
    )
  } catch (error) {
    console.error('Error generating developer API key:', error)
    return createErrorResponse(c, 500, '服务器内部错误')
  }
}

/**
 * Handler: Enable or disable the user's existing API key.
 * Protected by JWT `authMiddleware`.
 * @param {AppContext} c
 * @returns {Promise<Response>}
 */
export const handleToggleDeveloperKey = async (c) => {
  try {
    const user = c.get('user')
    const body = await c.req.json().catch(() => null)
    if (!body || typeof body.isActive !== 'boolean') {
      return createErrorResponse(c, 400, '参数 isActive 必须为布尔值')
    }

    const info = await c.env.DB.prepare('UPDATE api_keys SET is_active = ?1 WHERE user_id = ?2')
      .bind(body.isActive ? 1 : 0, user.id)
      .run()

    if (!info.success) {
      return createErrorResponse(c, 500, '更新 API Key 状态失败')
    }
    if (info.meta?.changes === 0) {
      return createErrorResponse(c, 404, '尚未生成 API Key')
    }

    return c.json({ success: true, isActive: body.isActive })
  } catch (error) {
    console.error('Error toggling developer API key:', error)
    return createErrorResponse(c, 500, '服务器内部错误')
  }
}

/**
 * Atomically deduct `cost` daily quota points for the authenticated Open API user
 * and record the resulting quota state on context for response header attachment.
 * Returns a 429 Response on quota exhaustion, or null on success.
 * @param {AppContext} c
 * @param {number} [cost=1]
 * @returns {Promise<Response | null>}
 */
export const consumeOpenApiQuota = async (c, cost = 1) => {
  const user = c.get('openApiUser')
  const nowMs = Date.now()
  const { usageDate, resetAt } = getUtc8DateInfo(nowMs)
  const dailyLimit = getDailyLimitForRole(user.role)

  if (dailyLimit === null) {
    await c.env.DB.prepare(
      `INSERT INTO api_daily_usage (user_id, usage_date, request_count)
       VALUES (?1, ?2, ?3)
       ON CONFLICT(user_id, usage_date)
       DO UPDATE SET request_count = request_count + ?3`
    )
      .bind(user.id, usageDate, cost)
      .run()

    c.set('openApiQuota', { limit: null, remaining: null, resetAt })
    return null
  }

  const row = await c.env.DB.prepare(
    `INSERT INTO api_daily_usage (user_id, usage_date, request_count)
     VALUES (?1, ?2, ?3)
     ON CONFLICT(user_id, usage_date)
     DO UPDATE SET request_count = request_count + ?3
     WHERE request_count + ?3 <= ?4
     RETURNING request_count`
  )
    .bind(user.id, usageDate, cost, dailyLimit)
    .first()

  if (!row) {
    let remaining = 0
    if (cost > 1) {
      const current = await c.env.DB.prepare(
        'SELECT request_count FROM api_daily_usage WHERE user_id = ?1 AND usage_date = ?2'
      )
        .bind(user.id, usageDate)
        .first()
      remaining = Math.max(0, dailyLimit - (current?.request_count || 0))
    }
    setRateLimitHeaders(c, { limit: dailyLimit, remaining, resetAt })
    c.header('Retry-After', String(Math.max(1, resetAt - Math.floor(nowMs / 1000))))
    const message =
      remaining > 0
        ? `今日剩余额度不足（本次需要 ${cost} 点，剩余 ${remaining} 点，上限 ${dailyLimit} 点/日），配额将于每日 00:00 (UTC+8) 重置`
        : `已达到今日额度上限（${dailyLimit} 点/日），配额将于每日 00:00 (UTC+8) 重置`
    return createOpenApiError(c, 429, 'DAILY_QUOTA_EXCEEDED', message)
  }

  c.set('openApiQuota', {
    limit: dailyLimit,
    remaining: Math.max(0, dailyLimit - row.request_count),
    resetAt,
  })
  return null
}

/**
 * Middleware: Deduct 1 daily quota point before executing a fixed-cost route handler.
 * @type {AppMiddleware}
 */
export const openApiQuotaMiddleware = async (c, next) => {
  const quotaError = await consumeOpenApiQuota(c, 1)
  if (quotaError) return quotaError
  await next()
}

/**
 * Middleware: Authenticate /api/v1/* requests via API key and enforce burst limits.
 * Performs O(1) format pre-check and indexed hash lookup; daily quota is deducted by
 * `requireOpenApiQuota` or variable-cost handlers via `consumeOpenApiQuota`.
 * @type {AppMiddleware}
 */
export const openApiAuthMiddleware = async (c, next) => {
  const rawKey = extractApiKey(c)
  if (!rawKey) {
    return createOpenApiError(
      c,
      401,
      'UNAUTHORIZED',
      '缺少有效的 API Key，请在请求头中提供 Authorization: Bearer <API_KEY> 或 X-API-Key'
    )
  }

  // O(1) format guard prevents oversized or malformed keys from consuming SHA-256 CPU or D1 reads
  if (!API_KEY_HEX_RE.test(rawKey)) {
    return createOpenApiError(c, 401, 'INVALID_API_KEY', 'API Key 无效或已被重新生成')
  }

  try {
    const keyHash = await sha256Hex(rawKey)
    const record = await c.env.DB.prepare(
      `SELECT k.user_id, k.is_active, u.role, u.premium_expire_time
       FROM api_keys k
       INNER JOIN users u ON u.id = k.user_id
       WHERE k.key_hash = ?1`
    )
      .bind(keyHash)
      .first()

    if (!record) {
      return createOpenApiError(c, 401, 'INVALID_API_KEY', 'API Key 无效或已被重新生成')
    }

    if (record.is_active !== 1) {
      return createOpenApiError(c, 403, 'API_KEY_DISABLED', '该 API Key 已被停用')
    }

    const nowSec = Math.floor(Date.now() / 1000)
    let effectiveRole = record.role
    if (record.role === 1 && record.premium_expire_time && record.premium_expire_time < nowSec) {
      effectiveRole = 0
      c.executionCtx.waitUntil(
        c.env.DB.prepare('UPDATE users SET role = 0 WHERE id = ?1').bind(record.user_id).run()
      )
    }

    // Per-minute burst protection (unlimited roles: developer / partner bypass burst limit)
    if (getDailyLimitForRole(effectiveRole) !== null && c.env.OPEN_API_BURST_LIMITER) {
      try {
        const { success } = await c.env.OPEN_API_BURST_LIMITER.limit({ key: record.user_id })
        if (!success) {
          c.header('Retry-After', '60')
          return createOpenApiError(
            c,
            429,
            'RATE_LIMIT_EXCEEDED',
            `请求过于频繁，每分钟最多允许 ${BURST_LIMIT_PER_MIN} 次请求，请稍后再试`
          )
        }
      } catch (err) {
        console.error('Open API burst limiter error:', err)
      }
    }

    c.executionCtx.waitUntil(
      c.env.DB.prepare('UPDATE api_keys SET last_used_at = ?1 WHERE user_id = ?2')
        .bind(nowSec, record.user_id)
        .run()
    )

    c.set('openApiUser', { id: record.user_id, role: effectiveRole })

    await next()

    const quota = c.get('openApiQuota')
    if (quota) setRateLimitHeaders(c, quota)
    c.header('Cache-Control', 'private, no-store, max-age=0')
    c.header('Vary', 'Authorization, X-API-Key')
  } catch (error) {
    console.error('Open API auth middleware error:', error)
    return createOpenApiError(c, 500, 'INTERNAL_ERROR', '服务器内部错误')
  }
}
