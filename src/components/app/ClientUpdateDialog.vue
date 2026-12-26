<template>
  <UiDialog v-model="showClientUpdateDialog" persistent :close-on-back="false" :max-width="480">
    <UiCard rounded="2lg" class="p-4">
      <!-- 頂部圖標與版本標題 -->
      <div class="text-center pt-2 pb-1">
        <UiAvatar
          :size="56"
          :color="downloadStatus === 'error' ? 'error' : 'primary'"
          variant="tonal"
          class="mb-3"
        >
          <UiIcon
            :icon="
              downloadStatus === 'error'
                ? 'i-mdi:alert-circle'
                : downloadStatus === 'installing'
                  ? 'i-mdi:progress-check'
                  : 'i-mdi:cloud-download'
            "
            :size="32"
            :color="downloadStatus === 'error' ? 'error' : 'primary'"
          />
        </UiAvatar>

        <h3 class="text-h6 font-bold">
          {{ downloadStatus === 'error' ? '更新下载失败' : '发现新版本客户端' }}
        </h3>

        <!-- 版本標籤對比 -->
        <div class="flex justify-center items-center gap-2 mt-2">
          <UiChip size="small" variant="tonal" color="grey"> 当前: v{{ localAppVersion }} </UiChip>
          <UiIcon icon="i-mdi:arrow-right" :size="14" color="grey" />
          <UiChip size="small" variant="flat" color="green" class="font-bold">
            最新: v{{ clientUpdateVersion }}
          </UiChip>
        </div>
      </div>

      <!-- 更新日誌內容卡片 -->
      <div v-if="formattedNotesHtml && downloadStatus === 'idle'" class="mt-4">
        <UiCard variant="outlined" rounded="lg" class="p-3">
          <div class="flex items-center gap-1 text-caption font-bold text-medium-emphasis mb-2">
            <UiIcon icon="i-mdi:text-box-outline" :size="16" color="primary" />
            <span>更新日志</span>
          </div>

          <div
            class="themed-scrollbar text-body-2 text-high-emphasis pr-1 markdown-body max-h-[180px] overflow-y-auto"
          >
            <div v-html="formattedNotesHtml" />
          </div>
        </UiCard>
      </div>

      <!-- 下载进度条與狀態展示 -->
      <div
        v-if="downloadStatus === 'downloading' || downloadStatus === 'installing'"
        class="mt-4 px-1"
      >
        <div class="flex justify-between text-caption text-medium-emphasis mb-1">
          <span>
            {{ downloadStatus === 'installing' ? '正在启动安装程序...' : '正在下载更新包...' }}
          </span>
          <span class="font-bold text-primary">{{ downloadProgress.toFixed(1) }}%</span>
        </div>

        <UiProgressLinear
          :model-value="downloadProgress"
          color="primary"
          :height="8"
          rounded
          :indeterminate="
            downloadStatus === 'installing' || (downloadProgress === 0 && isDownloading)
          "
        />

        <div class="flex justify-between text-caption text-disabled mt-2">
          <span>{{ downloadedSize }} / {{ totalSize || '未知大小' }}</span>
          <span v-if="downloadSpeed">{{ downloadSpeed }}</span>
        </div>
      </div>

      <!-- 錯誤提示 -->
      <div v-if="downloadStatus === 'error'" class="mt-3">
        <UiAlert
          type="error"
          variant="tonal"
          density="compact"
          class="text-caption"
          :text="downloadError || '更新下载失败，请点击下方「浏览器手动下载」前往下载页面。'"
        />
      </div>

      <!-- 按鈕操作區 -->
      <div class="pt-4 flex gap-2">
        <!-- 初始檢測狀態 -->
        <template v-if="downloadStatus === 'idle'">
          <UiBtn
            variant="tonal"
            color="grey"
            class="flex-1"
            rounded="lg"
            @click="dismissUpdateDialog"
          >
            稍后提醒
          </UiBtn>
          <UiBtn
            color="primary"
            variant="flat"
            class="flex-1"
            rounded="lg"
            @click="startDownloadAndInstall"
          >
            立即在线更新
          </UiBtn>
        </template>

        <!-- 下載進行中 -->
        <template v-else-if="downloadStatus === 'downloading'">
          <UiBtn variant="tonal" color="error" class="flex-1" rounded="lg" @click="cancelDownload">
            取消下载
          </UiBtn>
        </template>

        <!-- 安裝中狀態 -->
        <template v-else-if="downloadStatus === 'installing'">
          <UiBtn variant="flat" color="primary" class="flex-1" rounded="lg" disabled loading>
            正在启动安装...
          </UiBtn>
        </template>

        <!-- 失敗狀態 -->
        <template v-else-if="downloadStatus === 'error'">
          <UiBtn
            variant="tonal"
            color="grey"
            class="flex-1"
            rounded="lg"
            :to="{ name: 'Download' }"
            @click="showClientUpdateDialog = false"
          >
            浏览器手动下载
          </UiBtn>
          <UiBtn
            color="primary"
            variant="flat"
            class="flex-1"
            rounded="lg"
            @click="startDownloadAndInstall"
          >
            重试在线更新
          </UiBtn>
        </template>
      </div>
    </UiCard>
  </UiDialog>
</template>

<script setup>
import { computed } from 'vue'
import { marked } from 'marked'
import { useClientUpdate } from '@/composables/useClientUpdate'

const {
  showClientUpdateDialog,
  clientUpdateVersion,
  localAppVersion,
  updateNotes,
  isDownloading,
  downloadProgress,
  downloadSpeed,
  downloadedSize,
  totalSize,
  downloadStatus,
  downloadError,
  startDownloadAndInstall,
  cancelDownload,
  dismissUpdateDialog,
} = useClientUpdate()

const formattedNotesHtml = computed(() => {
  if (!updateNotes.value) return ''
  try {
    return marked.parse(updateNotes.value, {
      gfm: true,
      breaks: true,
    })
  } catch (e) {
    console.error('Failed to parse markdown notes:', e)
    return updateNotes.value
  }
})
</script>

<style scoped>
.markdown-body :deep(ul) {
  list-style-type: disc;
  padding-left: 1.25rem;
  margin-top: 0.25rem;
  margin-bottom: 0.4rem;
}
.markdown-body :deep(ol) {
  list-style-type: decimal;
  padding-left: 1.25rem;
  margin-top: 0.25rem;
  margin-bottom: 0.4rem;
}
.markdown-body :deep(li) {
  margin-bottom: 0.25rem;
  line-height: 1.5;
}
.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3),
.markdown-body :deep(h4) {
  font-weight: 700;
  margin-top: 0.5rem;
  margin-bottom: 0.25rem;
}
.markdown-body :deep(h3) {
  font-size: 0.95rem;
  color: rgb(var(--ui-primary));
}
.markdown-body :deep(p) {
  margin-bottom: 0.4rem;
}
.markdown-body :deep(code) {
  font-size: 0.85em;
  padding: 0.1rem 0.3rem;
  border-radius: 4px;
  background-color: rgba(var(--ui-surface-variant), 0.5);
}
</style>
