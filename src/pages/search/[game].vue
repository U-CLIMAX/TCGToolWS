<template>
  <div class="h-full p-0 overflow-hidden relative">
    <div class="flex flex-col h-full">
      <div ref="headerRef" class="overlay-header px-4 p-1" :class="smAndUp ? 'mt-4' : 'mt-0'">
        <div class="overlay-header-content">
          <div
            :class="{
              'glass-header': uiStore.backgroundImage && smAndUp,
              'bg-surface': !uiStore.backgroundImage,
              'header-left': smAndUp,
            }"
          >
            <UiBtn
              v-if="smAndUp"
              :icon="searchIcon"
              density="compact"
              variant="text"
              :disabled="globalSearchStore.isLoading"
              v-tooltip:bottom="{
                text: isFilterOpen ? '关闭搜索' : '开启搜索',
                disabled: isTouch,
              }"
              @click="isFilterOpen = !isFilterOpen"
            />
            <UiBtn
              v-if="smAndUp"
              icon="i-mdi:camera-outline"
              density="compact"
              variant="text"
              :disabled="globalSearchStore.isLoading"
              v-tooltip:bottom="{ text: '扫卡识别', disabled: isTouch }"
              @click="isScannerOpen = true"
            />
          </div>

          <div class="header-center flex items-center">
            <h1
              class="text-h6 sm:text-h5 truncate text-center px-2 flex-1 font-bold min-w-0"
              :class="gameColorClass"
            >
              {{ game.toUpperCase() }} 搜索结果
            </h1>
            <UiChip
              prepend-icon="i-mdi:cards-diamond-outline"
              class="counter-chip font-bold shrink-0"
              :color="isChipShowWarning ? 'warning' : undefined"
              :style="{ cursor: isChipShowWarning ? 'help' : undefined }"
              :disabled="globalSearchStore.isLoading"
              :size="smAndUp ? 'default' : 'x-small'"
              v-tooltip:bottom="{
                text: '结果超过阈值，请尝试增加条件',
                disabled: !isChipShowWarning,
              }"
            >
              {{ chipContent }}
            </UiChip>
          </div>

          <div
            :class="{
              'glass-header': uiStore.backgroundImage && smAndUp,
              'bg-surface': !uiStore.backgroundImage,
              'header-right': smAndUp,
            }"
          >
            <UiBtn
              v-if="smAndUp"
              :icon="isTableModeActive ? 'i-mdi:grid' : 'i-mdi:grid-large'"
              density="compact"
              variant="text"
              :disabled="globalSearchStore.isLoading"
              v-tooltip:bottom="{
                text: isTableModeActive ? '切换预设模式' : '切换紧凑模式',
                disabled: isTouch,
              }"
              @click="isTableModeActive = !isTableModeActive"
            />
          </div>
        </div>
      </div>

      <div class="flex flex-row overflow-hidden flex-1 min-h-0 relative">
        <ResizableSidebar
          v-if="smAndUp"
          v-model:width="filterSidebarWidth"
          :open="isFilterOpen"
          side="left"
          :min-width="LEFT_MIN_WIDTH"
          :max-width="leftMaxWidth"
          :top-offset="headerOffsetHeight + 18"
        >
          <FilterSidebar
            class="h-full w-full pl-4 pb-4"
            :header-offset-height="headerOffsetHeight"
            :global-filter="true"
            :disabled="globalSearchStore.isLoading"
          />
        </ResizableSidebar>

        <div
          v-if="displayEmptySearchMessage"
          class="flex items-center justify-center text-grey h-full w-full p-4"
        >
          <div class="rwd-text-wapper" :class="{ glass_wapper: hasBackgroundImage }">
            <h1 class="rwd-text">{{ currentEmptyText }}</h1>
          </div>
        </div>

        <CardInfiniteScrollList
          v-else-if="!globalSearchStore.isLoading"
          ref="cardListRef"
          :cards="globalSearchStore.searchResults"
          :header-offset-height="headerOffsetHeight"
          :is-table-mode-active="isTableModeActive"
          :empty-text="currentEmptyText"
          key="global-search-list"
          class="flex-1 themed-scrollbar pr-4"
          :class="smAndUp && isFilterOpen ? 'pl-1' : 'pl-4'"
          :style="{ '--sb-margin-top': `${headerOffsetHeight + 20}px` }"
        />
      </div>

      <!-- Mobile FABs for Bottom Sheet -->
      <div v-if="!smAndUp" class="h-0 overflow-hidden">
        <div class="fab-bottom-left">
          <UiBtn
            icon="i-mdi:layers-search"
            color="primary"
            class="w-12 h-12 opacity-90 elevation-4"
            :disabled="globalSearchStore.isLoading"
            @click="sheetContent = 'filter'"
          />
          <UiBtn
            icon="i-mdi:camera-outline"
            color="primary"
            class="w-12 h-12 opacity-90 elevation-4"
            :disabled="globalSearchStore.isLoading"
            @click="isScannerOpen = true"
          />
        </div>
      </div>

      <!-- Bottom Sheet for Mobile -->
      <DraggableBottomSheet v-model:content="sheetContent">
        <template #header="{ content }">
          <span class="text-h6">{{ content === 'filter' ? '搜索' : '卡组' }}</span>
        </template>
        <template #default="{ contentHeight, content }">
          <FilterSidebar
            v-if="content === 'filter'"
            :header-offset-height="0"
            :container-height="contentHeight"
            :global-filter="true"
            :disabled="globalSearchStore.isLoading"
            transparent
          />
        </template>
      </DraggableBottomSheet>

      <CardScannerDialog v-model="isScannerOpen" :game="game" @select="handleScanSelect" />
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref, watch, computed, watchEffect, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from '@/composables/useDisplay'
import { useSeoMeta, useHead } from '@unhead/vue'
import { getWebsiteUrl } from '@/utils/api'
import { storeToRefs } from 'pinia'
import { useGlobalSearchStore } from '@/stores/globalSearch'
import { useUIStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useDevice } from '@/composables/useDevice'
import { useSnackbar } from '@/composables/useSnackbar'
import { GAME_TYPE_OPTIONS } from '@/maps/series-map'

definePage({
  name: 'GlobalSearch',
  props: true,
  meta: { group: 'toolbox' },
})

const route = useRoute()
const { isTouch } = useDevice()
const { triggerSnackbar } = useSnackbar()
const authStore = useAuthStore()

const game = computed(() => route.params.game || 'ws')
const gameUpper = computed(() => (game.value || 'ws').toUpperCase())
const siteUrl = getWebsiteUrl()

useSeoMeta({
  title: computed(() => `${gameUpper.value}卡查 | U-CLIMAX`),
  description: computed(
    () => `U-CLIMAX ${gameUpper.value} 卡查工具，提供毫秒级全文检索、效果筛选、特征与等级过滤。`
  ),
  ogTitle: computed(() => `${gameUpper.value}卡查 | U-CLIMAX`),
  ogDescription: computed(
    () => `U-CLIMAX ${gameUpper.value} 卡查工具，提供毫秒级全文检索、效果筛选、特征与等级过滤。`
  ),
})

useHead({
  link: [
    {
      rel: 'canonical',
      href: computed(() => `${siteUrl}/search/${game.value}`),
    },
  ],
})
const GAME_COLOR_CLASS_MAP = {
  'primary': 'text-primary',
  'ws-rose': 'text-ws-rose',
  'ws-cn': 'text-ws-cn',
}

const gameColorClass = computed(() => {
  const color = GAME_TYPE_OPTIONS.find((opt) => opt.value === game.value)?.color
  return GAME_COLOR_CLASS_MAP[color] || ''
})

const LEFT_MIN_WIDTH = 250
const LEFT_MAX_WIDTH = 480
const CENTER_MIN_WIDTH = 420
const HANDLE_GUTTER = 12

const globalSearchStore = useGlobalSearchStore()
const uiStore = useUIStore()
const cardListRef = ref(null)
const headerRef = ref(null)
const { isFilterOpen, isTableModeActive, filterSidebarWidth } = storeToRefs(uiStore)
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)
const { searchCountDetails, hasActiveFilters, searchResults } = storeToRefs(globalSearchStore)
const rawHeaderHeight = ref(0)

const sheetContent = ref(null)
const isScannerOpen = ref(false)
const { smAndUp, width: viewportWidth } = useDisplay()

const leftMaxWidth = computed(() =>
  Math.max(
    LEFT_MIN_WIDTH,
    Math.min(LEFT_MAX_WIDTH, viewportWidth.value - CENTER_MIN_WIDTH - HANDLE_GUTTER)
  )
)

const handleScanSelect = ({ cardId }) => {
  globalSearchStore.searchMode = 'precise'
  globalSearchStore.searchTargets = ['id']
  globalSearchStore.keyword = cardId
}

const searchIcon = computed(() =>
  isFilterOpen.value ? 'i-mdi:layers-search' : 'i-mdi:layers-search-outline'
)
const headerOffsetHeight = computed(() => rawHeaderHeight.value)

const observer = new ResizeObserver(([entry]) => {
  if (entry && entry.target) {
    rawHeaderHeight.value = entry.target.offsetHeight + 2
  }
})

watchEffect(() => {
  if (headerRef.value) {
    observer.observe(headerRef.value)
  }
})

const displayEmptySearchMessage = computed(
  () => !hasActiveFilters.value && !globalSearchStore.isLoading
)
const currentEmptyText = computed(() =>
  displayEmptySearchMessage.value
    ? '请在左侧输入筛选条件或关键字以开始搜寻'
    : '~没有找到符合条件的卡片~'
)

const isChipShowWarning = computed(() => {
  return searchCountDetails.value.isCountOverThreshold && hasActiveFilters.value
})

const chipContent = computed(() => {
  if (isChipShowWarning.value) {
    return `${globalSearchStore.searchResults.length} / ${globalSearchStore.searchCountDetails.actualResultCount}`
  }
  return hasActiveFilters.value ? globalSearchStore.searchResults.length : 0
})

// 同步全局搜索初始化狀態至全域頁面載入遮罩
watch(
  [() => globalSearchStore.isLoading, () => globalSearchStore.isInitialSetup],
  ([loading, isInitialSetup]) => {
    if (loading) {
      const message = isInitialSetup ? '初始化中，这可能会需要一点时间...' : ''
      uiStore.setLoading(true, { mode: 'page', message })
    } else {
      uiStore.setLoading(false, { mode: 'page' })
    }
  },
  { immediate: true }
)

onMounted(async () => {
  uiStore.cardClickMode = 'none'
  if (!authStore.isOnline) {
    triggerSnackbar('当前处于离线状态，卡片搜索已禁用', 'warning')
    return
  }
  await globalSearchStore.initialize(game.value)
})

// 监听游戏切换，重新初始化全局搜索索引与状态
watch(game, async (newGame) => {
  if (!authStore.isOnline) return
  await globalSearchStore.initialize(newGame)
})

// 监听搜索结果变化（用户输入或筛选条件变更），重置卡片无限滚动分页与滚动位置
watch(searchResults, () => {
  cardListRef.value?.reset()
})

onUnmounted(() => {
  observer.disconnect()
  globalSearchStore.terminate()
  uiStore.setLoading(false, { mode: 'page' })
})
</script>
