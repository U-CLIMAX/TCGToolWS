import { createErrorResponse } from './utils.js'
import {
  SCHEDULE_KV_KEY,
  RELEASE_IMAGE_KEY_REGEX,
  getJstDateString,
  syncReleaseSchedule,
} from '../services/release-scraper.js'

/**
 * Returns upcoming WS & WSR release schedules filtered by current Japan Standard Time date.
 * Automatically seeds KV once if empty; O(1) pass-through when cached jstDate matches today.
 * @param {AppContext} c - Hono context object.
 * @returns {Promise<Response>}
 */
export const handleGetReleases = async (c) => {
  try {
    const todayJst = getJstDateString()
    /** @type {{ updatedAt?: number, jstDate?: string, ws?: Array<object>, wsr?: Array<object> } | null} */
    const data =
      (await c.env.RELEASE_SCHEDULE_KV.get(SCHEDULE_KV_KEY, 'json')) ||
      (await syncReleaseSchedule(c.env, c.executionCtx, null))

    const isSameDay = data.jstDate === todayJst
    const ws = isSameDay ? data.ws : data.ws.filter((item) => item.date >= todayJst)
    const wsr = isSameDay ? data.wsr : data.wsr.filter((item) => item.date >= todayJst)

    return c.json({
      updatedAt: data.updatedAt,
      jstDate: todayJst,
      ws,
      wsr,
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
