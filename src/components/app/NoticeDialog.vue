<template>
  <UiDialog v-model="menuOpen" :max-width="500" :fullscreen="!smAndUp">
    <UiCard
      class="overflow-hidden flex flex-col"
      :class="!smAndUp ? 'h-full' : ''"
      :rounded="smAndUp ? '3md' : '0'"
      :elevation="8"
    >
      <div class="flex items-center px-5 py-4">
        <span class="text-h6 font-bold">最近公告</span>
        <div class="flex-1" />
        <div class="flex gap-1">
          <UiBtn
            icon="i-mdi:refresh"
            variant="text"
            size="small"
            color="primary"
            rounded="lg"
            :loading="isRefreshing"
            @click="handleRefresh"
          />
          <UiBtn
            v-if="isAdmin"
            icon="i-mdi:plus"
            variant="tonal"
            size="small"
            color="primary"
            rounded="pill"
            @click="showCreateDialog = true"
          />
        </div>
      </div>

      <UiDivider :opacity="0.1" />

      <UiList
        class="notice-list py-2 themed-scrollbar flex-1"
        :style="smAndUp ? { maxHeight: '480px' } : undefined"
      >
        <template v-if="noticeStore.notices.length > 0">
          <UiListItem
            v-for="notice in noticeStore.notices"
            :key="notice.id"
            link
            class="px-5 py-3 notice-item"
            @click="viewDetail(notice)"
          >
            <template #prepend>
              <div class="notice-indicator-wrapper mr-2">
                <div :class="['notice-indicator', { 'is-important': notice.is_important }]" />
                <UiIcon
                  :color="notice.is_important ? 'warning' : ''"
                  :class="notice.is_important ? '' : 'text-medium-emphasis'"
                  :icon="
                    notice.is_important ? 'i-mdi:alert-circle-outline' : 'i-mdi:information-outline'
                  "
                  :size="20"
                />
              </div>
            </template>

            <div class="flex items-center mb-1 gap-2">
              <span class="text-subtitle-2 font-bold text-high-emphasis truncate">{{
                notice.title
              }}</span>
              <UiChip
                v-if="notice.is_important"
                size="x-small"
                color="warning"
                variant="tonal"
                class="font-bold px-2 h-[18px]"
              >
                重要
              </UiChip>
              <span class="text-caption text-disabled whitespace-nowrap ml-auto shrink-0">{{
                formatDate(notice.updated_at)
              }}</span>
            </div>

            <div class="flex items-start gap-2">
              <div
                class="text-caption text-medium-emphasis text-truncate-2 line-height-1-4 flex-1 min-w-0"
              >
                {{ notice.content }}
              </div>
              <UiBtn
                v-if="isAdmin"
                icon="i-mdi:trash-can-outline"
                variant="text"
                density="compact"
                size="x-small"
                color="error"
                rounded="lg"
                class="delete-btn shrink-0"
                @click.stop="handleDelete(notice.id)"
              />
            </div>
          </UiListItem>
        </template>
        <div v-else class="flex flex-col items-center justify-center py-12 px-6 text-center">
          <UiIcon icon="i-mdi:bell-off-outline" :size="48" class="mb-3 text-disabled opacity-20" />
          <div class="text-body-2 text-disabled">目前暂无公告</div>
        </div>
      </UiList>

      <div class="mt-auto flex justify-end px-4 py-3">
        <UiBtn variant="text" @click="menuOpen = false">关闭</UiBtn>
      </div>
    </UiCard>
  </UiDialog>

  <!-- 公告詳情 Dialog -->
  <UiDialog v-model="showDetailDialog" :max-width="500">
    <UiCard v-if="selectedNotice" rounded="2lg" class="overflow-hidden">
      <div class="flex items-center pt-6 px-6">
        <UiAvatar
          :color="selectedNotice.is_important ? 'warning' : 'primary'"
          variant="tonal"
          :size="32"
          class="mr-3"
        >
          <UiIcon
            :icon="selectedNotice.is_important ? 'i-mdi:alert-circle' : 'i-mdi:information'"
            :size="18"
          />
        </UiAvatar>
        <span class="text-h6 font-bold">{{ selectedNotice.title }}</span>
      </div>
      <div class="px-6 pb-4 pt-1 flex items-center text-caption text-medium-emphasis">
        <UiIcon icon="i-mdi:clock-outline" :size="14" class="mr-1" />
        {{ formatDateFull(selectedNotice.updated_at) }}
      </div>

      <UiDivider class="mx-6 w-auto" :opacity="0.1" />

      <div
        class="p-6 text-body-1 themed-scrollbar whitespace-pre-wrap line-height-1-6 text-high-emphasis max-h-[260px] overflow-y-auto"
      >
        {{ selectedNotice.content }}
      </div>

      <div class="p-6 pt-2 flex justify-end">
        <UiBtn color="primary" variant="tonal" class="px-6" @click="showDetailDialog = false">
          我知道了
        </UiBtn>
      </div>
    </UiCard>
  </UiDialog>

  <!-- 發布公告 Dialog -->
  <UiDialog v-model="showCreateDialog" :max-width="500" persistent>
    <UiCard rounded="2lg">
      <div class="pt-6 px-6 pb-2 text-h6 font-bold">发布新公告</div>
      <div class="px-6 pt-2">
        <UiInput
          v-model="newNotice.title"
          label="公告标题"
          placeholder="输入简洁明了的标题"
          variant="outlined"
          rounded="lg"
          class="mb-4"
          hide-details
        />
        <UiTextarea
          v-model="newNotice.content"
          label="公告內容"
          variant="outlined"
          rounded="lg"
          :rows="5"
          class="mb-4"
          hide-details
        />
        <UiSwitch v-model="newNotice.is_important" label="标记为重要公告" color="warning" />
      </div>
      <div class="p-6 flex justify-end gap-2">
        <UiBtn variant="text" class="px-4" @click="showCreateDialog = false">取消</UiBtn>
        <UiBtn
          color="primary"
          variant="tonal"
          class="px-6"
          :loading="loading"
          :disabled="!newNotice.title || !newNotice.content"
          @click="handleCreate"
        >
          立即发布
        </UiBtn>
      </div>
    </UiCard>
  </UiDialog>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useDisplay } from '@/composables/useDisplay'
import { useNoticeStore } from '@/stores/notice'
import { useAuthStore } from '@/stores/auth'

const noticeStore = useNoticeStore()
const authStore = useAuthStore()
const { smAndUp } = useDisplay()

const menuOpen = ref(false)
const showCreateDialog = ref(false)
const showDetailDialog = ref(false)
const selectedNotice = ref(null)
const loading = ref(false)
const isRefreshing = ref(false)

const isAdmin = computed(() => authStore.userRole === 2)

const newNotice = ref({
  title: '',
  content: '',
  is_important: false,
})

const handleRefresh = async () => {
  isRefreshing.value = true
  await noticeStore.fetchNotices()
  setTimeout(() => {
    isRefreshing.value = false
  }, 500)
}

const viewDetail = (notice) => {
  selectedNotice.value = notice
  showDetailDialog.value = true
}

const handleCreate = async () => {
  loading.value = true
  const success = await noticeStore.createNotice({
    ...newNotice.value,
    id: Math.random().toString(36).substring(2, 11),
    updated_at: Date.now(),
    is_important: newNotice.value.is_important ? 1 : 0,
  })

  if (success) {
    showCreateDialog.value = false
    newNotice.value = { title: '', content: '', is_important: false }
  }
  loading.value = false
}

const handleDelete = async (id) => {
  if (confirm('确定要删除这条公告吗？')) {
    await noticeStore.deleteNotice(id)
    if (selectedNotice.value?.id === id) {
      showDetailDialog.value = false
    }
  }
}

const formatDate = (timestamp) => {
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now - date

  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}

const formatDateFull = (timestamp) => {
  const date = new Date(timestamp)
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const open = () => {
  menuOpen.value = true
  noticeStore.markAsRead()
}

defineExpose({
  open,
})
</script>

<style scoped>
.notice-list {
  overflow-y: auto;
}

.notice-item {
  transition: background-color 0.2s ease;
  border-bottom: 1px solid rgba(var(--ui-border-color), 0.05);
}

.notice-item:last-child {
  border-bottom: none;
}

.notice-item:hover {
  background-color: rgba(var(--ui-primary), 0.04);
}

.notice-indicator-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.notice-indicator {
  position: absolute;
  left: -20px;
  width: 4px;
  height: 0;
  background-color: rgb(var(--ui-primary));
  border-radius: 0 4px 4px 0;
  transition: height 0.3s ease;
}

.notice-item:hover .notice-indicator {
  height: 24px;
}

.notice-indicator.is-important {
  background-color: rgb(var(--ui-warning));
}

.text-truncate-2 {
  display: -webkit-box;
  line-clamp: 2;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.line-height-1-4 {
  line-height: 1.4;
}

.line-height-1-6 {
  line-height: 1.6;
}

.whitespace-nowrap {
  white-space: nowrap;
}

.whitespace-pre-wrap {
  white-space: pre-wrap;
}

.delete-btn {
  opacity: 0;
  transition: opacity 0.2s ease;
}

.notice-item:hover .delete-btn {
  opacity: 1;
}
</style>
