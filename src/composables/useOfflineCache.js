import { ref, computed } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { isTauri } from '@/utils/isTauri'
import { resolveDataUrl } from '@/utils/assetUrl'
import {
  getImageRevision,
  getSeriesRevisionsDigest,
  refreshLocalImageState,
} from '@/utils/remoteData'
import { loadCardDataManifest } from '@/stores/filter'
import { seriesMap } from '@/maps/series-map'
import { useUIStore } from '@/stores/ui'
import { useSnackbar } from '@/composables/useSnackbar'

const cacheStats = ref({
  pinnedSeries: [],
  seriesBytes: 0,
  metaBytes: 0,
  legacyBytes: 0,
})
const cardDataManifestRef = ref(null)
const isDownloading = ref(false)
const activeTargetId = ref('')
const activeTargetName = ref('')
const completedCount = ref(0)
const totalCount = ref(0)
const downloadedBytes = ref(0)
const downloadError = ref('')

let unlistenProgress = null

const pinnedSeriesMap = computed(() => {
  const map = new Map()
  const list = cacheStats.value.pinnedSeries
  for (let i = 0; i < list.length; i++) {
    map.set(list[i].seriesId, list[i])
  }
  return map
})

const downloadProgress = computed(() => {
  if (totalCount.value <= 0) return 0
  return Math.min(100, Math.round((completedCount.value / totalCount.value) * 100))
})

export const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0 || Number.isNaN(bytes)) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1)
  const val = bytes / Math.pow(k, i)
  return `${i === 0 ? Math.round(val) : val.toFixed(1)} ${sizes[i]}`
}

const IS_ANDROID = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)

const notifyAndroidStart = () => {
  if (IS_ANDROID) window.__AndroidNativeBridge__?.startSyncForegroundService?.()
}

const notifyAndroidProgress = (pct) => {
  if (IS_ANDROID) window.__AndroidNativeBridge__?.updateSyncProgressNotification?.(pct)
}

const notifyComplete = (title, body) => {
  if (IS_ANDROID) {
    window.__AndroidNativeBridge__?.completeSyncNotification?.()
    return
  }
  invoke('show_desktop_notification', { title, body: body || '' }).catch(() => {})
}

const notifyCancel = () => {
  if (IS_ANDROID) window.__AndroidNativeBridge__?.cancelSyncNotification?.()
}

const computeSeriesDataHash = (prefixes, manifest) => {
  if (!prefixes || !manifest) return ''
  const parts = []
  for (let i = 0; i < prefixes.length; i++) {
    const fileName = manifest[prefixes[i].toLowerCase()]
    if (fileName) parts.push(fileName)
  }
  return parts.join('|')
}

export const hasSeriesUpdate = (seriesId) => {
  const pinned = pinnedSeriesMap.value.get(seriesId)
  if (!pinned) return false

  const prefixes = seriesMap[seriesId]?.prefixes || pinned.prefixes
  if (prefixes && prefixes.length > 0) {
    if (getSeriesRevisionsDigest(prefixes) !== (pinned.revisionsHash || '')) {
      return true
    }

    const manifest = cardDataManifestRef.value
    if (manifest) {
      const latestDataHash = computeSeriesDataHash(prefixes, manifest)
      if (latestDataHash && pinned.dataHash !== latestDataHash) {
        return true
      }
    }
  }
  return false
}

const outdatedOfflineCount = computed(() => {
  let count = 0
  for (const item of cacheStats.value.pinnedSeries) {
    if (hasSeriesUpdate(item.seriesId)) count++
  }
  return count
})

export const refreshCacheStats = async () => {
  if (!isTauri) return cacheStats.value
  try {
    const [stats] = await Promise.all([invoke('get_cache_stats'), refreshLocalImageState()])
    cacheStats.value = stats

    if (stats.pinnedSeries.length > 0) {
      const manifest = await loadCardDataManifest().catch(() => null)
      if (manifest) cardDataManifestRef.value = manifest
    }
  } catch (err) {
    console.warn('Failed to load cache stats:', err)
  }
  return cacheStats.value
}

const detachProgressListener = () => {
  if (unlistenProgress) {
    unlistenProgress()
    unlistenProgress = null
  }
}

const attachProgressListener = async (targetId) => {
  detachProgressListener()
  unlistenProgress = await listen('offline-download-progress', (event) => {
    const payload = event.payload
    if (!payload || payload.targetId !== targetId) return
    completedCount.value = payload.completed || 0
    totalCount.value = payload.total || 0
    if (payload.downloadedBytes > 0) {
      downloadedBytes.value = payload.downloadedBytes
    }
    if (payload.total > 0) {
      notifyAndroidProgress(Math.round((payload.completed / payload.total) * 100))
    }
  })
}

const pushUniqueImage = (seen, items, prefix, id) => {
  const stem = id.replace(/\//g, '-')
  const key = `${prefix}/${stem}`
  if (seen.has(key)) return
  seen.add(key)
  const rev = getImageRevision(prefix, stem)
  items.push({
    prefix,
    filename: `${stem}.webp`,
    rev: rev || null,
  })
}

const collectImagesFromMemoryCards = (cards) => {
  const seen = new Set()
  const items = []
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i]
    if (!c?.id || !c?.cardIdPrefix) continue
    pushUniqueImage(seen, items, c.cardIdPrefix, c.id)
  }
  return items
}

const collectImagesFromPrefixFiles = async (fileNames) => {
  const seen = new Set()
  const items = []
  const responses = await Promise.all(
    fileNames.map((fileName) =>
      fetch(resolveDataUrl(`card-data/${fileName}`))
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null)
    )
  )

  for (let i = 0; i < responses.length; i++) {
    const entries = responses[i]
    if (!Array.isArray(entries)) continue
    for (let j = 0; j < entries.length; j++) {
      const { cardIdPrefix, content } = entries[j] || {}
      if (!cardIdPrefix || !content) continue
      for (const baseId in content) {
        const versions = content[baseId]?.all_cards
        if (!Array.isArray(versions)) continue
        for (let k = 0; k < versions.length; k++) {
          const id = versions[k]?.id
          if (id) pushUniqueImage(seen, items, cardIdPrefix, id)
        }
      }
    }
  }
  return items
}

export const downloadSeriesOffline = async (seriesId, preloadedCards = null) => {
  if (!isTauri || isDownloading.value) return false
  const series = seriesMap[seriesId]
  if (!series) return false

  const { triggerSnackbar } = useSnackbar()
  const uiStore = useUIStore()
  const cleanName = series.name.replace('[cn]', '')

  isDownloading.value = true
  activeTargetId.value = seriesId
  activeTargetName.value = cleanName
  completedCount.value = 0
  totalCount.value = 0
  downloadedBytes.value = 0
  downloadError.value = ''
  notifyAndroidStart()

  try {
    const manifest = await loadCardDataManifest()
    cardDataManifestRef.value = manifest

    const prefixes = series.prefixes || []
    const prefixFiles = []
    for (let i = 0; i < prefixes.length; i++) {
      const fileName = manifest[prefixes[i].toLowerCase()]
      if (fileName) prefixFiles.push(fileName)
    }

    const dataPaths = [
      ...prefixFiles.map((f) => `card-data/${f}`),
      `series-icons/original/${seriesId}.webp`,
    ]

    const images =
      Array.isArray(preloadedCards) && preloadedCards.length > 0
        ? collectImagesFromMemoryCards(preloadedCards)
        : await collectImagesFromPrefixFiles(prefixFiles)

    await attachProgressListener(seriesId)

    const region = uiStore.country === 'CN' ? 'cn' : 'global'
    const dataHash = computeSeriesDataHash(prefixes, manifest)
    const revisionsHash = getSeriesRevisionsDigest(prefixes)

    await invoke('cache_series_offline', {
      seriesId,
      seriesName: cleanName,
      prefixes,
      region,
      dataPaths,
      images,
      dataHash,
      revisionsHash,
    })

    notifyComplete('系列离线下载完成', cleanName)
    triggerSnackbar(`「${cleanName}」离线保存完成`, 'success')
    await refreshCacheStats()
    return true
  } catch (err) {
    const msg = err?.message || String(err || '')
    notifyCancel()
    if (msg.includes('Cancelled')) {
      triggerSnackbar('已取消离线下载', 'info')
      await refreshCacheStats()
    } else {
      downloadError.value = msg
      triggerSnackbar(`下载失败: ${msg}`, 'error')
    }
    return false
  } finally {
    isDownloading.value = false
    activeTargetId.value = ''
    activeTargetName.value = ''
    detachProgressListener()
  }
}

export const cancelOfflineDownload = () => {
  if (!isTauri || !isDownloading.value) return
  invoke('cancel_offline_download').catch(() => {})
}

export const removePinnedSeries = async (seriesId) => {
  if (!isTauri || isDownloading.value) return false
  await invoke('remove_pinned_series', { seriesId })
  await refreshCacheStats()
  return true
}

export const clearAllOfflineCache = async () => {
  if (!isTauri || isDownloading.value) return false
  await invoke('clear_all_offline_cache')
  await refreshCacheStats()
  return true
}

export const useOfflineCache = () => ({
  cacheStats,
  pinnedSeriesMap,
  outdatedOfflineCount,
  isDownloading,
  activeTargetId,
  activeTargetName,
  completedCount,
  totalCount,
  downloadedBytes,
  downloadProgress,
  downloadError,
  hasSeriesUpdate,
  refreshCacheStats,
  downloadSeriesOffline,
  cancelOfflineDownload,
  removePinnedSeries,
  clearAllOfflineCache,
})
