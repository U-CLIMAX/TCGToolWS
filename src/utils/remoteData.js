import { ref } from 'vue'
import { IS_TAURI_BUILD, resolveDataUrl } from '@/utils/assetUrl'
import { applySeriesMapData } from '@/maps/series-map.js'
import { applyDeckRestrictionsData } from '@/maps/deck-restrictions.js'
import { applyProductCategoryData } from '@/maps/product-category-map.js'

const hasMapsUpdate = ref(false)

/** @type {Record<string, string>} O(1) null-prototype lookup: "prefix/filename" -> 6-char hash */
let imageRevisions = Object.create(null)
/** @type {Record<string, string>} O(1) per-base-prefix revision digest for exact series matching */
let prefixRevisionDigests = Object.create(null)
let activeMapsBundle = ''
let activeRevisionsFile = ''
let checkUpdatesPromise = null
let localImageFolders = new Set()
let localSeriesIcons = new Set()
let runtimeDataOrigin = ''
let runtimeImgCnOrigin = ''
let runtimeImgGlobalOrigin = ''

export const hasLocalImageFolder = (prefix) => localImageFolders.has(prefix.toLowerCase())

export const hasLocalSeriesIcon = (seriesId) => localSeriesIcons.has(seriesId.toLowerCase())

const DEFAULT_DATA_ORIGIN = (import.meta.env.VITE_WEBSITE_URL || 'https://www.uclimax.top').replace(
  /\/$/,
  ''
)

export const getTauriDataOrigin = () => runtimeDataOrigin || DEFAULT_DATA_ORIGIN

export const getTauriImageOrigin = (isCN) => (isCN ? runtimeImgCnOrigin : runtimeImgGlobalOrigin)

export const refreshLocalImageState = async () => {
  if (!IS_TAURI_BUILD) return
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    const state = await invoke('get_local_image_state')
    if (state) {
      localImageFolders = new Set(state.folders || [])
      localSeriesIcons = new Set(state.seriesIcons || [])
      runtimeDataOrigin = state.dataOrigin || ''
      runtimeImgCnOrigin = state.imgCnOrigin || ''
      runtimeImgGlobalOrigin = state.imgGlobalOrigin || ''
    }
  } catch {
    // Fallback silently to default CDN origins
  }
}

export const getImageRevision = (prefix, filenameWithoutExt) =>
  imageRevisions[`${prefix}/${filenameWithoutExt}`] || ''

/**
 * Computes an O(P) deterministic revision digest strictly for the given series prefixes.
 * Prevents an image fix in series A from flagging unrelated pinned series B.
 * @param {string[]} prefixes
 * @returns {string}
 */
export const getSeriesRevisionsDigest = (prefixes) => {
  if (!prefixes || prefixes.length === 0) return ''
  const parts = []
  for (let i = 0; i < prefixes.length; i++) {
    const digest = prefixRevisionDigests[prefixes[i].toLowerCase()]
    if (digest) parts.push(digest)
  }
  return parts.join('||')
}

const setImageRevisions = (raw) => {
  const next = Object.create(null)
  const byPrefix = Object.create(null)

  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v !== 'string' || !v) continue
      next[k] = v

      const slashIdx = k.indexOf('/')
      if (slashIdx <= 0) continue
      const folder = k.slice(0, slashIdx)
      const dashIdx = folder.indexOf('-')
      const basePrefix = (dashIdx === -1 ? folder : folder.slice(0, dashIdx)).toLowerCase()
      ;(byPrefix[basePrefix] ||= []).push(`${k}=${v}`)
    }
  }

  const digests = Object.create(null)
  for (const [prefix, entries] of Object.entries(byPrefix)) {
    entries.sort()
    digests[prefix] = entries.join('|')
  }

  imageRevisions = next
  prefixRevisionDigests = digests
}

const hydrateMapsBundle = (bundle) => {
  applySeriesMapData(bundle.seriesMap)
  applyDeckRestrictionsData(bundle)
  applyProductCategoryData(bundle)
}

const fetchJsonOrNull = async (url) => {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

/**
 * Tauri cold-start hydration: reads local disk-cached maps-bundle & image-revisions (<5ms, 0 network).
 */
export const initLocalRemoteData = async () => {
  if (!IS_TAURI_BUILD) return

  const [manifest] = await Promise.all([
    fetchJsonOrNull(`${resolveDataUrl('data-manifest.json')}?mode=local`),
    refreshLocalImageState(),
  ])
  if (!manifest) return

  const [bundle, revisions] = await Promise.all([
    manifest.mapsBundle
      ? fetchJsonOrNull(`${resolveDataUrl(manifest.mapsBundle)}?mode=local`)
      : null,
    manifest.imageRevisions
      ? fetchJsonOrNull(`${resolveDataUrl(manifest.imageRevisions)}?mode=local`)
      : null,
  ])

  if (bundle) {
    hydrateMapsBundle(bundle)
    activeMapsBundle = manifest.mapsBundle
  }
  if (revisions) {
    setImageRevisions(revisions)
    activeRevisionsFile = manifest.imageRevisions
  }
}

/**
 * Tauri background SWR update check via Rust ETag/304.
 */
export const checkRemoteDataUpdates = () => {
  if (!IS_TAURI_BUILD) return Promise.resolve(null)
  if (checkUpdatesPromise) return checkUpdatesPromise

  checkUpdatesPromise = (async () => {
    try {
      const manifest = await fetchJsonOrNull(resolveDataUrl('data-manifest.json'))
      if (!manifest) return null

      if (manifest.imageRevisions && manifest.imageRevisions !== activeRevisionsFile) {
        const revisions = await fetchJsonOrNull(resolveDataUrl(manifest.imageRevisions))
        if (revisions) {
          setImageRevisions(revisions)
          activeRevisionsFile = manifest.imageRevisions

          if (Object.keys(revisions).length > 0) {
            const { invoke } = await import('@tauri-apps/api/core')
            invoke('invalidate_revised_images', { revisions }).catch(() => {})
          }
        }
      }

      if (manifest.mapsBundle && manifest.mapsBundle !== activeMapsBundle) {
        const bundle = await fetchJsonOrNull(resolveDataUrl(manifest.mapsBundle))
        if (bundle) {
          if (!activeMapsBundle) {
            hydrateMapsBundle(bundle)
            activeMapsBundle = manifest.mapsBundle
          } else {
            hasMapsUpdate.value = true
          }
        }
      }

      return manifest
    } finally {
      checkUpdatesPromise = null
    }
  })()

  return checkUpdatesPromise
}

export const applyPendingMapsUpdate = () => {
  hasMapsUpdate.value = false
  window.location.reload()
}

export const dismissMapsUpdatePrompt = () => {
  hasMapsUpdate.value = false
}

export const useRemoteDataStatus = () => ({
  hasMapsUpdate,
  applyPendingMapsUpdate,
  dismissMapsUpdatePrompt,
})
