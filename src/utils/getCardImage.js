import { IS_TAURI_BUILD, UCX_IMG_BASE } from '@/utils/assetUrl'
import { getImageRevision, getTauriImageOrigin, hasLocalImageFolder } from '@/utils/remoteData'
import { useUIStore } from '@/stores/ui'

const CN_BASE_URL = import.meta.env.VITE_IMAGE_BASE_URL
const CN_BLUR_URL = import.meta.env.VITE_BLUR_IMAGE_BASE_URL
const GLOBAL_BASE_URL = import.meta.env.VITE_IMAGE_GLOBAL_URL
const GLOBAL_BLUR_URL = import.meta.env.VITE_BLUR_IMAGE_GLOBAL_URL

let cachedUiStore = null
const getUIStore = () => {
  if (!cachedUiStore) {
    try {
      cachedUiStore = useUIStore()
    } catch {
      // pinia not yet initialized
    }
  }
  return cachedUiStore
}

/**
 * 取得卡牌圖片與模糊預覽圖 URL
 * - Tauri：已手動離線的系列走本地 ucx:// 磁碟直讀，其餘在線系列直連 CDN（保留原生 HTTP/3 與磁碟快取），一律跳過 blur，修訂圖自動掛 ?v=<hash>
 * - Web：維持原地區 CDN 分流邏輯不變
 * @param {string} prefix
 * @param {string} id
 * @returns {{ base: string|null, blur: string|null }}
 */
export const getCardUrls = (prefix, id) => {
  if (!id || !prefix) return { base: null, blur: null }

  const filename = id.replace(/\//g, '-')
  const encodedPath = `${encodeURIComponent(prefix)}/${encodeURIComponent(filename)}.webp`
  const isCN = getUIStore()?.country === 'CN'

  if (IS_TAURI_BUILD) {
    const rev = getImageRevision(prefix, filename)
    const qs = rev ? `?v=${rev}` : ''
    if (hasLocalImageFolder(prefix)) {
      const region = isCN ? 'cn' : 'global'
      return {
        base: `${UCX_IMG_BASE}/${region}/${encodedPath}${qs}`,
        blur: '',
      }
    }
    const origin = getTauriImageOrigin(isCN) || (isCN ? CN_BASE_URL : GLOBAL_BASE_URL)
    return {
      base: `${origin}/${encodedPath}${qs}`,
      blur: '',
    }
  }

  const imageBaseUrl = isCN ? CN_BASE_URL : GLOBAL_BASE_URL
  const imageBlurUrl = isCN ? CN_BLUR_URL : GLOBAL_BLUR_URL

  return {
    base: `${imageBaseUrl}/${encodedPath}`,
    blur: `${imageBlurUrl}/${encodedPath}`,
  }
}
