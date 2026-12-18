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
  seriesId: {
    type: String,
    required: true,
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
  isDownloading,
  activeTargetId,
  downloadProgress,
  refreshCacheStats,
  downloadSeriesOffline,
  cancelOfflineDownload,
} = useOfflineCache()

const isDownloaded = computed(() => pinnedSeriesMap.value.has(props.seriesId))
const isActiveTarget = computed(
  () => isDownloading.value && activeTargetId.value === props.seriesId
)
const btnIcon = computed(() =>
  isDownloaded.value ? 'i-mdi:cloud-check-outline' : 'i-mdi:cloud-download-outline'
)
const btnColor = computed(() => (isDownloaded.value ? 'success' : undefined))
const btnTooltip = computed(() => {
  if (isActiveTarget.value) {
    return `正在离线下载 (${downloadProgress.value}%)，点击取消`
  }
  if (isDownloaded.value) {
    return '本系列已离线保存（点击重新校验）'
  }
  return '离线下载本系列卡表与卡图'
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
  triggerSnackbar('开始离线下载，可前往「设定」查看下载进度', 'info')
  downloadSeriesOffline(props.seriesId, props.cards)
}

onMounted(() => {
  if (pinnedSeriesMap.value.size === 0) {
    refreshCacheStats()
  }
})
</script>
