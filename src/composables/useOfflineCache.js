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

export const OFFLINE_SEARCH_GAMES = Object.freeze([
  { id: 'ws', label: 'Weiβ Schwarz', shortLabel: 'WS', color: '#007AFF' },
  { id: 'wsr', label: 'Weiβ Schwarz Rose', shortLabel: 'WSR', color: '#FF2D55' },
  { id: 'wsc', label: 'Weiβ Schwarz 简中', shortLabel: 'WSC', color: '#30B0C7' },
])

const cacheStats = ref({
  pinnedSeries: [],
  offlineSearch: [],
  seriesBytes: 0,
  searchBytes: 0,
  metaBytes: 0,
  legacyBytes: 0,
})
const cardDataManifestRef = ref(null)
const searchManifestVersions = ref({})
const isLoadingStats = ref(false)
const isDownloading = ref(false)
const activeKind = ref('') // 'series' | 'search'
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

const offlineSearchMap = computed(() => {
  const map = new Map()
  const list = cacheStats.value.offlineSearch
  for (let i = 0; i < list.length; i++) {
    map.set(list[i].game, list[i])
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

export const hasSearchUpdate = (game) => {
  const rec = offlineSearchMap.value.get(game)
  if (!rec) return false
  const remoteVer = searchManifestVersions.value[game]
  return Boolean(remoteVer && rec.version !== remoteVer)
}

const outdatedOfflineCount = computed(() => {
  let count = 0
  for (const item of cacheStats.value.pinnedSeries) {
    if (hasSeriesUpdate(item.seriesId)) count++
  }
  for (const item of cacheStats.value.offlineSearch) {
    if (hasSearchUpdate(item.game)) count++
  }
  return count
})

const fetchSearchManifest = async (game) => {
  const res = await fetch(resolveDataUrl(`card-db-manifest-${game}.json`))
  if (!res.ok) throw new Error(`无法读取 ${game.toUpperCase()} 搜索索引清单 (${res.status})`)
  return res.json()
}

export const refreshCacheStats = async () => {
  if (!isTauri) return cacheStats.value
  isLoadingStats.value = true
  try {
    const [stats] = await Promise.all([invoke('get_cache_stats'), refreshLocalImageState()])
    cacheStats.value = stats

    const tasks = []
    let nextVersions = null
    if (stats.pinnedSeries.length > 0) {
      tasks.push(
        loadCardDataManifest()
          .then((m) => {
            if (m) cardDataManifestRef.value = m
          })
          .catch(() => {})
      )
    }
    if (stats.offlineSearch.length > 0) {
      nextVersions = { ...searchManifestVersions.value }
      for (const rec of stats.offlineSearch) {
        tasks.push(
          fetchSearchManifest(rec.game)
            .then((m) => {
              if (m?.version) nextVersions[rec.game] = m.version
            })
            .catch(() => {})
        )
      }
    }
    if (tasks.length > 0) {
      await Promise.all(tasks)
      if (nextVersions) searchManifestVersions.value = nextVersions
    }
  } catch (err) {
    console.warn('Failed to load cache stats:', err)
  } finally {
    isLoadingStats.value = false
  }
  return cacheStats.value
}

const detachProgressListener = () => {
  if (unlistenProgress) {
    unlistenProgress()
    unlistenProgress = null
  }
}

const attachProgressListener = async (kind, targetId) => {
  detachProgressListener()
  unlistenProgress = await listen('offline-download-progress', (event) => {
    const payload = event.payload
    if (!payload || payload.kind !== kind || payload.targetId !== targetId) return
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

const beginDownload = (kind, targetId, targetName) => {
  isDownloading.value = true
  activeKind.value = kind
  activeTargetId.value = targetId
  activeTargetName.value = targetName
  completedCount.value = 0
  totalCount.value = 0
  downloadedBytes.value = 0
  downloadError.value = ''
  notifyAndroidStart()
}

const handleDownloadError = (err, triggerSnackbar) => {
  const msg = err?.message || String(err || '')
  notifyCancel()
  if (msg.includes('Cancelled')) {
    triggerSnackbar('已取消离线下载', 'info')
  } else {
    downloadError.value = msg
    triggerSnackbar(`下载失败: ${msg}`, 'error')
  }
}

const finishDownload = () => {
  isDownloading.value = false
  activeKind.value = ''
  activeTargetId.value = ''
  activeTargetName.value = ''
  detachProgressListener()
}

export const downloadSeriesOffline = async (seriesId, preloadedCards = null) => {
  if (!isTauri || isDownloading.value) return false
  const series = seriesMap[seriesId]
  if (!series) return false

  const { triggerSnackbar } = useSnackbar()
  const uiStore = useUIStore()
  const cleanName = series.name.replace('[cn]', '')

  beginDownload('series', seriesId, cleanName)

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

    await attachProgressListener('series', seriesId)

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
    handleDownloadError(err, triggerSnackbar)
    return false
  } finally {
    finishDownload()
  }
}

export const downloadGlobalSearchOffline = async (game) => {
  if (!isTauri || isDownloading.value) return false
  const gameId = String(game || 'ws').toLowerCase()
  const gameMeta = OFFLINE_SEARCH_GAMES.find((g) => g.id === gameId)
  const label = gameMeta?.label || gameId.toUpperCase()
  const { triggerSnackbar } = useSnackbar()

  beginDownload('search', gameId, `${label} 搜索库`)

  try {
    const manifest = await fetchSearchManifest(gameId)
    const dbFiles = manifest.chunked ? manifest.chunks || [] : [manifest.fileName].filter(Boolean)
    const indexFiles = manifest.indexFiles ? Object.values(manifest.indexFiles).flat() : []
    const files = [...dbFiles, ...indexFiles]

    await attachProgressListener('search', gameId)

    await invoke('cache_global_search_offline', {
      game: gameId,
      version: manifest.version || '',
      cardCount: manifest.cardCount || 0,
      manifestPath: `card-db-manifest-${gameId}.json`,
      files,
    })

    searchManifestVersions.value = {
      ...searchManifestVersions.value,
      [gameId]: manifest.version || '',
    }

    notifyComplete('全域搜索索引已离线保存', label)
    triggerSnackbar(`「${label}」搜索库离线保存完成`, 'success')
    await refreshCacheStats()
    return true
  } catch (err) {
    handleDownloadError(err, triggerSnackbar)
    return false
  } finally {
    finishDownload()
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

export const removeOfflineSearch = async (game) => {
  if (!isTauri || isDownloading.value) return false
  await invoke('remove_offline_search', { game })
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
  offlineSearchMap,
  outdatedOfflineCount,
  isLoadingStats,
  isDownloading,
  activeKind,
  activeTargetId,
  activeTargetName,
  completedCount,
  totalCount,
  downloadedBytes,
  downloadProgress,
  downloadError,
  hasSeriesUpdate,
  hasSearchUpdate,
  refreshCacheStats,
  downloadSeriesOffline,
  downloadGlobalSearchOffline,
  cancelOfflineDownload,
  removePinnedSeries,
  removeOfflineSearch,
  clearAllOfflineCache,
})
