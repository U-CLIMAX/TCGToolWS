export const IS_TAURI_BUILD = import.meta.env.MODE === 'tauri'
export const UCX_DATA_BASE = 'http://ucx.localhost/data'
export const UCX_IMG_BASE = 'http://ucx.localhost/img'

/**
 * Resolves a static data path to local ucx:// cache gateway in Tauri builds,
 * or root-relative URL on Web (compile-time dead-code eliminated by Vite).
 * @param {string} relPath
 * @returns {string}
 */
export const resolveDataUrl = (relPath) => {
  const clean = relPath.startsWith('/') ? relPath.slice(1) : relPath
  return IS_TAURI_BUILD ? `${UCX_DATA_BASE}/${clean}` : `/${clean}`
}

/**
 * Resolves a base directory prefix (always ending with `/`) for chunked Brotli streams.
 * @param {string} [dir='']
 * @returns {string}
 */
export const resolveDataBasePath = (dir = '') => {
  const clean = dir.replace(/^\/+|\/+$/g, '')
  if (IS_TAURI_BUILD) {
    return clean ? `${UCX_DATA_BASE}/${clean}/` : `${UCX_DATA_BASE}/`
  }
  return clean ? `/${clean}/` : '/'
}
