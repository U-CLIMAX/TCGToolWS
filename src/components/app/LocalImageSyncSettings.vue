<template>
  <section>
    <!-- Section Title Row -->
    <div class="d-flex align-center justify-space-between mb-2 px-1">
      <span class="apple-section-label">离线储存空间</span>
      <button
        type="button"
        class="apple-icon-btn"
        :disabled="isDownloading || isLoadingStats"
        aria-label="刷新储存空间统计"
        @click="refreshCacheStats"
      >
        <v-icon icon="i-mdi:refresh" size="16" :class="{ 'apple-spin': isLoadingStats }" />
      </button>
    </div>

    <!-- 1. Apple Storage Overview Card -->
    <div class="apple-group-card pa-4">
      <div class="d-flex align-baseline justify-space-between mb-3">
        <span class="apple-card-title">本地已用空间</span>
        <span class="apple-total-value apple-nums">{{ formatBytes(totalUsedBytes) }}</span>
      </div>

      <!-- Segmented Storage Bar -->
      <div class="apple-storage-bar mb-3" role="img" aria-label="离线储存空间分布">
        <div
          v-for="seg in storageSegments"
          :key="seg.key"
          class="apple-storage-seg"
          :style="{ width: `${seg.pct}%`, backgroundColor: seg.color }"
        />
      </div>

      <!-- Compact Legend -->
      <div class="apple-legend-grid">
        <div v-for="item in legendItems" :key="item.key" class="apple-legend-item">
          <span class="apple-dot" :style="{ backgroundColor: item.color }" />
          <span class="apple-legend-label">{{ item.label }}</span>
          <span class="apple-legend-size apple-nums">{{ formatBytes(item.bytes) }}</span>
        </div>
      </div>

      <!-- Active Download Progress -->
      <div v-if="isDownloading" class="apple-progress-panel mt-3 pt-3">
        <div class="d-flex align-center justify-space-between mb-2">
          <span class="apple-progress-title text-truncate">
            正在下载「{{ activeTargetName }}」
          </span>
          <span class="apple-progress-pct apple-nums ml-2">{{ downloadProgress }}%</span>
        </div>
        <div class="apple-progress-track mb-2">
          <div class="apple-progress-fill" :style="{ width: `${downloadProgress}%` }" />
        </div>
        <div class="d-flex align-center justify-space-between">
          <span class="apple-row-sub apple-nums">
            {{ completedCount }} / {{ totalCount }}
            <template v-if="downloadedBytes > 0"> · {{ formatBytes(downloadedBytes) }}</template>
          </span>
          <button type="button" class="apple-text-action" @click="cancelOfflineDownload">
            取消
          </button>
        </div>
      </div>

      <div v-if="downloadError" class="apple-error-banner mt-3">
        <v-icon icon="i-mdi:alert-circle-outline" size="15" class="flex-shrink-0" />
        <span>{{ downloadError }}</span>
      </div>
    </div>

    <!-- 2. Global Search Offline Packages -->
    <div class="apple-section-label mt-4 mb-2 px-1">全域搜索索引</div>
    <div class="apple-group-card">
      <template v-for="(row, idx) in searchGameRows" :key="row.game.id">
        <div v-if="idx > 0" class="apple-inset-divider" />
        <div class="apple-row">
          <div
            class="apple-app-badge"
            :style="{ backgroundColor: `${row.game.color}1F`, color: row.game.color }"
          >
            {{ row.game.shortLabel }}
          </div>

          <div class="apple-row-body">
            <div class="apple-row-title">{{ row.game.label }}</div>
            <div class="apple-row-sub apple-nums">
              <template v-if="row.record">
                {{ row.record.cardCount.toLocaleString() }} 张 ·
                {{ formatBytes(row.record.sizeBytes) }}
              </template>
              <template v-else>未离线保存</template>
            </div>
          </div>

          <div class="apple-row-actions">
            <template v-if="row.record">
              <button
                v-if="row.hasUpdate"
                type="button"
                class="apple-pill-btn is-warning"
                :disabled="isDownloading"
                @click="downloadGlobalSearchOffline(row.game.id)"
              >
                更新
              </button>
              <v-icon v-else icon="i-mdi:check-circle" size="17" class="apple-done-icon" />
              <button
                type="button"
                class="apple-icon-btn is-destructive"
                :disabled="isDownloading"
                :aria-label="`删除 ${row.game.label} 离线搜索索引`"
                @click="handleRemoveSearch(row.game)"
              >
                <v-icon icon="i-mdi:trash-can-outline" size="17" />
              </button>
            </template>
            <button
              v-else
              type="button"
              class="apple-pill-btn is-primary"
              :disabled="isDownloading"
              @click="downloadGlobalSearchOffline(row.game.id)"
            >
              下载
            </button>
          </div>
        </div>
      </template>
    </div>

    <!-- 3. Downloaded Offline Series -->
    <div class="apple-section-label mt-4 mb-2 px-1">
      已离线系列 ({{ cacheStats.pinnedSeries.length }})
    </div>
    <div class="apple-group-card">
      <template v-if="cacheStats.pinnedSeries.length > 0">
        <template v-for="(item, idx) in cacheStats.pinnedSeries" :key="item.seriesId">
          <div v-if="idx > 0" class="apple-inset-divider is-compact" />
          <div class="apple-row">
            <div class="apple-row-body">
              <div class="apple-row-title text-truncate">{{ item.seriesName }}</div>
              <div class="apple-row-sub apple-nums">
                {{ item.cardCount.toLocaleString() }} 张卡 · {{ formatBytes(item.sizeBytes) }}
              </div>
            </div>

            <div class="apple-row-actions">
              <button
                v-if="hasSeriesUpdate(item.seriesId)"
                type="button"
                class="apple-pill-btn is-warning"
                :disabled="isDownloading"
                @click="downloadSeriesOffline(item.seriesId)"
              >
                更新
              </button>
              <button
                type="button"
                class="apple-icon-btn is-destructive"
                :disabled="isDownloading"
                :aria-label="`移除 ${item.seriesName} 离线资料`"
                @click="handleRemoveSeries(item)"
              >
                <v-icon icon="i-mdi:trash-can-outline" size="17" />
              </button>
            </div>
          </div>
        </template>
      </template>
      <div v-else class="apple-empty-state">
        前往任意系列卡表页点击系列名称右侧的下载按钮，即可将该系列的卡表与卡图离线保存。
      </div>
    </div>

    <!-- 4. Destructive Clear-All Grouped Button -->
    <div v-if="clearableBytes > 0" class="apple-group-card mt-4">
      <button
        type="button"
        class="apple-destructive-row"
        :disabled="isDownloading || isClearingAll"
        @click="isConfirmClearAllOpen = true"
      >
        {{ isClearingAll ? '正在清空...' : `清空全部离线数据 (${formatBytes(clearableBytes)})` }}
      </button>
    </div>
  </section>

  <!-- Apple-style Confirmation Sheet Dialog -->
  <v-dialog v-model="isConfirmClearAllOpen" max-width="340" persistent>
    <v-card class="rounded-xl pa-2">
      <v-card-title class="text-subtitle-1 font-weight-bold text-center pt-3 pb-1">
        清空全部离线数据？
      </v-card-title>
      <v-card-text class="text-caption text-medium-emphasis text-center px-4 pb-3">
        将移除所有已手动下载的系列卡表、卡图、全域搜索索引及旧版残留文件（共
        {{ formatBytes(clearableBytes) }}），后续可随时重新下载。
      </v-card-text>
      <v-divider />
      <div class="d-flex">
        <v-btn
          variant="text"
          class="flex-1-1 rounded-0"
          height="44"
          :disabled="isClearingAll"
          @click="isConfirmClearAllOpen = false"
        >
          取消
        </v-btn>
        <v-divider vertical />
        <v-btn
          variant="text"
          color="error"
          class="flex-1-1 rounded-0 font-weight-bold"
          height="44"
          :loading="isClearingAll"
          @click="handleClearAll"
        >
          清空
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { OFFLINE_SEARCH_GAMES, useOfflineCache, formatBytes } from '@/composables/useOfflineCache'
import { useSnackbar } from '@/composables/useSnackbar'

const { triggerSnackbar } = useSnackbar()
const {
  cacheStats,
  offlineSearchMap,
  isLoadingStats,
  isDownloading,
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
} = useOfflineCache()

const isConfirmClearAllOpen = ref(false)
const isClearingAll = ref(false)

const searchGameRows = computed(() =>
  OFFLINE_SEARCH_GAMES.map((game) => ({
    game,
    record: offlineSearchMap.value.get(game.id) || null,
    hasUpdate: hasSearchUpdate(game.id),
  }))
)

const totalUsedBytes = computed(() => {
  const s = cacheStats.value
  return (s.seriesBytes || 0) + (s.searchBytes || 0) + (s.metaBytes || 0) + (s.legacyBytes || 0)
})

const clearableBytes = computed(() => {
  const s = cacheStats.value
  return (s.seriesBytes || 0) + (s.searchBytes || 0) + (s.legacyBytes || 0)
})

const legendItems = computed(() => {
  const s = cacheStats.value
  const items = [
    { key: 'series', label: '卡表与卡图', bytes: s.seriesBytes || 0, color: '#007AFF' },
    { key: 'search', label: '搜索索引', bytes: s.searchBytes || 0, color: '#5856D6' },
    { key: 'meta', label: '基础资料', bytes: s.metaBytes || 0, color: '#34C759' },
  ]
  if (s.legacyBytes > 0) {
    items.push({ key: 'legacy', label: '旧版残留', bytes: s.legacyBytes, color: '#8E8E93' })
  }
  return items
})

const storageSegments = computed(() => {
  const total = totalUsedBytes.value
  if (total <= 0) return []
  return legendItems.value
    .filter((i) => i.bytes > 0)
    .map((i) => ({
      key: i.key,
      color: i.color,
      pct: Math.max(2, (i.bytes / total) * 100),
    }))
})

onMounted(() => {
  refreshCacheStats()
})

const handleRemoveSeries = async (item) => {
  try {
    await removePinnedSeries(item.seriesId)
    triggerSnackbar(`已移除「${item.seriesName}」离线资料`, 'success')
  } catch (err) {
    triggerSnackbar(`移除失败: ${err.message || err}`, 'error')
  }
}

const handleRemoveSearch = async (game) => {
  try {
    await removeOfflineSearch(game.id)
    triggerSnackbar(`已移除「${game.label}」离线搜索索引`, 'success')
  } catch (err) {
    triggerSnackbar(`移除失败: ${err.message || err}`, 'error')
  }
}

const handleClearAll = async () => {
  isClearingAll.value = true
  try {
    await clearAllOfflineCache()
    isConfirmClearAllOpen.value = false
    triggerSnackbar('已清空全部离线数据', 'success')
  } catch (err) {
    triggerSnackbar(`清空失败: ${err.message || err}`, 'error')
  } finally {
    isClearingAll.value = false
  }
}
</script>

<style scoped>
.apple-nums {
  font-variant-numeric: tabular-nums;
}

.apple-section-label {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--apple-secondary);
}

.apple-group-card {
  background-color: var(--apple-surface);
  border: 1px solid var(--apple-border);
  border-radius: 14px;
  overflow: hidden;
}

.apple-card-title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.apple-total-value {
  font-size: 13px;
  font-weight: 500;
  color: var(--apple-secondary);
}

.apple-storage-bar {
  display: flex;
  gap: 2px;
  height: 8px;
  width: 100%;
  border-radius: 999px;
  background-color: rgba(var(--v-theme-on-surface), 0.09);
  overflow: hidden;
}

.apple-storage-seg {
  height: 100%;
  border-radius: 2px;
  transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.apple-legend-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
}

.apple-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
}

.apple-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.apple-legend-label {
  color: var(--apple-secondary);
}

.apple-legend-size {
  font-weight: 500;
}

.apple-progress-panel {
  border-top: 1px solid var(--apple-divider);
}

.apple-progress-title {
  font-size: 12.5px;
  font-weight: 500;
}

.apple-progress-pct {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--apple-blue);
}

.apple-progress-track {
  height: 5px;
  width: 100%;
  border-radius: 999px;
  background-color: rgba(var(--v-theme-on-surface), 0.1);
  overflow: hidden;
}

.apple-progress-fill {
  height: 100%;
  border-radius: 999px;
  background-color: var(--apple-blue);
  transition: width 0.18s ease-out;
}

.apple-error-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 10px;
  font-size: 12px;
  color: var(--apple-red);
  background-color: rgba(255, 59, 48, 0.12);
}

.apple-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 8px 14px;
}

.apple-app-badge {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
  flex-shrink: 0;
}

.apple-row-body {
  flex: 1 1 auto;
  min-width: 0;
}

.apple-row-title {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.3;
}

.apple-row-sub {
  font-size: 12px;
  color: var(--apple-secondary);
  line-height: 1.35;
  margin-top: 1px;
}

.apple-row-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.apple-inset-divider {
  height: 1px;
  margin-left: 56px;
  background-color: var(--apple-divider);
}

.apple-inset-divider.is-compact {
  margin-left: 14px;
}

.apple-pill-btn {
  height: 28px;
  padding: 0 13px;
  border-radius: 999px;
  border: none;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.apple-pill-btn:active {
  transform: scale(0.96);
}

.apple-pill-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.apple-pill-btn.is-primary {
  background-color: rgba(0, 122, 255, 0.14);
  color: var(--apple-blue);
}

.apple-pill-btn.is-warning {
  background-color: rgba(255, 149, 0, 0.16);
  color: var(--apple-amber);
}

.apple-done-icon {
  color: var(--apple-green);
}

.apple-icon-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--apple-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.apple-icon-btn:hover:not(:disabled) {
  background-color: rgba(var(--v-theme-on-surface), 0.08);
}

.apple-icon-btn.is-destructive:hover:not(:disabled) {
  color: var(--apple-red);
  background-color: rgba(255, 59, 48, 0.12);
}

.apple-icon-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.apple-text-action {
  border: none;
  background: transparent;
  color: var(--apple-red);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 4px;
}

.apple-empty-state {
  padding: 18px 16px;
  text-align: center;
  font-size: 12px;
  line-height: 1.5;
  color: var(--apple-secondary);
}

.apple-destructive-row {
  width: 100%;
  height: 44px;
  border: none;
  background: transparent;
  color: var(--apple-red);
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.apple-destructive-row:hover:not(:disabled) {
  background-color: rgba(255, 59, 48, 0.08);
}

.apple-destructive-row:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.apple-spin {
  animation: apple-rotate 0.8s linear infinite;
}

@keyframes apple-rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
