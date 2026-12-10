import { createErrorResponse } from './utils.js'
import {
  SCHEDULE_KV_KEY,
  RELEASE_IMAGE_KEY_REGEX,
  syncReleaseSchedule,
} from '../services/release-scraper.js'

/**
 * Returns cached WS & WSR release schedules directly from KV without re-parsing JSON.
 * Automatically seeds KV once if empty (e.g. fresh local dev or first boot).
 * @param {AppContext} c - Hono context object.
 * @returns {Promise<Response>}
 */
export const handleGetReleases = async (c) => {
  try {
    const payload =
      (await c.env.RELEASE_SCHEDULE_KV.get(SCHEDULE_KV_KEY)) ||
      (await syncReleaseSchedule(c.env, c.executionCtx, null))

    return c.body(payload, 200, {
      'Content-Type': 'application/json; charset=utf-8',
    })
  } catch (err) {
    console.error('[Releases] Failed to load release schedule:', err)
    return createErrorResponse(c, 500, '获取发售时间失败')
  }
}

/**
 * Streams a cached product image binary from RELEASE_SCHEDULE_KV with immutable edge caching.
 * @param {AppContext} c - Hono context object.
 * @returns {Promise<Response>}
 */
export const handleGetReleaseImage = async (c) => {
  try {
    const key = c.req.param('key')
    if (!RELEASE_IMAGE_KEY_REGEX.test(key)) {
      return createErrorResponse(c, 400, '无效的图片标识')
    }

    const { value, metadata } = await c.env.RELEASE_SCHEDULE_KV.getWithMetadata(key, 'arrayBuffer')
    if (!value) {
      return createErrorResponse(c, 404, '图片不存在')
    }

    return c.body(value, 200, {
      'Content-Type': metadata?.contentType || 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
    })
  } catch (err) {
    console.error('[Releases] Failed to serve release image:', err)
    return createErrorResponse(c, 500, '获取图片失败')
  }
}
