const SESSION_KEY = 'ucx_wx_mp'
const JWEIXIN_SDK_URL = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js'
const SDK_TIMEOUT_MS = 5000
const MAX_DIRECT_BYTES = 500 * 1024
const MP_QUERY_RE = /(?:^|[?&])mp=1(?:&|$)/
const WX_MP_UA_RE = /(?=.*micromessenger)(?=.*miniprogram)/i

const detectWeChatMiniProgram = () => {
  if (typeof window === 'undefined') return false

  let detected =
    window.__wxjs_environment === 'miniprogram' ||
    MP_QUERY_RE.test(window.location.search) ||
    WX_MP_UA_RE.test(navigator.userAgent || '')

  try {
    if (detected) {
      window.sessionStorage.setItem(SESSION_KEY, '1')
    } else {
      detected = window.sessionStorage.getItem(SESSION_KEY) === '1'
    }
  } catch {
    // Ignore storage access errors in restricted webviews
  }

  return detected
}

/**
 * Detect if running inside a WeChat Mini Program <web-view>.
 * Evaluated once at startup in O(1) without bundling WeChat JS-SDK.
 * @type {boolean}
 */
export const isWeChatMiniProgram = detectWeChatMiniProgram()

let sdkPromise = null

const loadWeChatMiniProgramSdk = () => {
  if (!isWeChatMiniProgram || typeof document === 'undefined') return Promise.resolve(null)
  if (window.wx?.miniProgram) return Promise.resolve(window.wx.miniProgram)
  if (sdkPromise) return sdkPromise

  sdkPromise = new Promise((resolve) => {
    const script = document.createElement('script')
    let settled = false

    const finish = (miniProgram) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (!miniProgram) {
        sdkPromise = null
        script.remove()
      }
      resolve(miniProgram)
    }

    const timer = setTimeout(() => finish(null), SDK_TIMEOUT_MS)

    script.src = JWEIXIN_SDK_URL
    script.async = true
    script.onload = () => finish(window.wx?.miniProgram || null)
    script.onerror = () => finish(null)
    document.head.appendChild(script)
  })

  return sdkPromise
}

const readBlobAsDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('Failed to read image blob'))
    reader.readAsDataURL(blob)
  })

const encodeImageForRelay = async (blob) => {
  if (blob.size <= MAX_DIRECT_BYTES || typeof createImageBitmap !== 'function') {
    return readBlobAsDataUrl(blob)
  }

  const bitmap = await createImageBitmap(blob)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return readBlobAsDataUrl(blob)
    ctx.drawImage(bitmap, 0, 0)
    return canvas.toDataURL('image/jpeg', 0.9)
  } finally {
    bitmap.close()
  }
}

/**
 * Relay an exported image Blob to the WeChat Mini Program save-image page.
 * Returns true if handed off to Mini Program, false to allow fallback download.
 * @param {{ blob: Blob, returnPath?: string }} options
 * @returns {Promise<boolean>}
 */
export const relayImageToWeChatMiniProgram = async ({ blob, returnPath = '' }) => {
  if (!isWeChatMiniProgram || !blob) return false

  const miniProgram = await loadWeChatMiniProgramSdk()
  if (
    typeof miniProgram?.postMessage !== 'function' ||
    typeof miniProgram?.redirectTo !== 'function'
  ) {
    return false
  }

  const dataUrl = await encodeImageForRelay(blob)
  if (!dataUrl) return false

  miniProgram.postMessage({
    data: {
      type: 'saveImage',
      dataUrl,
      returnPath,
    },
  })
  miniProgram.redirectTo({
    url: '/pages/save-image/index?source=message',
  })
  return true
}
