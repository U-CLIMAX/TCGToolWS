<template>
  <v-btn
    :icon="btnIcon"
    :color="btnColor"
    :loading="isActiveTarget"
    variant="text"
    density="compact"
    class="ml-1 flex-shrink-0"
    v-tooltip:bottom="{ text: btnTooltip, disabled: isTouch }"
    @click="handleAction"
  />
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useDevice } from '@/composables/useDevice'
import { useSnackbar } from '@/composables/useSnackbar'
import { useOfflineCache } from '@/composables/useOfflineCache'

const props = defineProps({
  kind: {
    type: String,
    required: true, // 'series' | 'search'
  },
  targetId: {
    type: String,
    required: true,
  },
  label: {
    type: String,
    default: '',
  },
  cards: {
    type: Array,
    default: null,
  },
})

const { isTouch } = useDevice()
const { triggerSnackbar } = useSnackbar()
const {
  pinnedSeriesMap,
  offlineSearchMap,
  isDownloading,
  activeKind,
  activeTargetId,
  downloadProgress,
  refreshCacheStats,
  downloadSeriesOffline,
  downloadGlobalSearchOffline,
  cancelOfflineDownload,
} = useOfflineCache()

const isSeries = computed(() => props.kind === 'series')
const isDownloaded = computed(() =>
  isSeries.value
    ? pinnedSeriesMap.value.has(props.targetId)
    : offlineSearchMap.value.has(props.targetId)
)
const isActiveTarget = computed(
  () =>
    isDownloading.value &&
    activeKind.value === props.kind &&
    activeTargetId.value === props.targetId
)
const btnIcon = computed(() =>
  isDownloaded.value ? 'i-mdi:cloud-check-outline' : 'i-mdi:cloud-download-outline'
)
const btnColor = computed(() => (isDownloaded.value ? 'success' : undefined))
const btnTooltip = computed(() => {
  if (isActiveTarget.value) {
    const scope = isSeries.value ? '离线下载' : '下载离线搜索库'
    return `正在${scope} (${downloadProgress.value}%)，点击取消`
  }
  if (isDownloaded.value) {
    return isSeries.value
      ? '本系列已离线保存（点击重新校验）'
      : `${props.label} 搜索库已离线保存（点击重新校验）`
  }
  return isSeries.value ? '离线下载本系列卡表与卡图' : `离线下载 ${props.label} 全域搜索库`
})

const handleAction = () => {
  if (isActiveTarget.value) {
    cancelOfflineDownload()
    return
  }
  if (isDownloading.value) {
    triggerSnackbar('已有其他离线任务正在下载，可前往「设定」查看下载进度', 'info')
    return
  }
  if (isSeries.value) {
    triggerSnackbar('开始离线下载，可前往「设定」查看下载进度', 'info')
    downloadSeriesOffline(props.targetId, props.cards)
  } else {
    triggerSnackbar('开始下载离线搜索库，可前往「设定」查看下载进度', 'info')
    downloadGlobalSearchOffline(props.targetId)
  }
}

onMounted(() => {
  const map = isSeries.value ? pinnedSeriesMap.value : offlineSearchMap.value
  if (map.size === 0) {
    refreshCacheStats()
  }
})
</script>
