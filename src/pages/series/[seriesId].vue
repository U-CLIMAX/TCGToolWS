<template>
  <div class="h-full p-0 overflow-hidden relative">
    <FloatingCardClickModeToggle v-if="!smAndUp" />

    <div v-if="!filterStore.isLoading" class="flex flex-col h-full">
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
              :icon="filterIcon"
              variant="text"
              density="compact"
              v-tooltip:bottom="{
                text: isFilterOpen ? '关闭筛选' : '开启筛选',
                disabled: isTouch,
              }"
              @click="isFilterOpen = !isFilterOpen"
            />
          </div>

          <div class="header-center flex items-center">
            <UiBtn
              icon="i-mdi:arrow-left"
              variant="text"
              density="compact"
              :to="{ name: 'SeriesCardTable' }"
              class="shrink-0"
            />
            <h1 class="text-h6 sm:text-h5 truncate text-center px-2 flex-1 min-w-0">
              {{ seriesName.replace('[cn]', '') }}
            </h1>
            <UiChip
              :size="smAndUp ? 'default' : 'x-small'"
              prepend-icon="i-mdi:cards-diamond-outline"
              class="counter-chip font-bold shrink-0"
            >
              {{ filterStore.filteredCards.length }}
            </UiChip>
            <OfflineDownloadBtn
              v-if="IS_TAURI_BUILD"
              :series-id="seriesId"
              :cards="filterStore.allCards"
            />
            <Transition name="ui-fade">
              <div v-if="priceStore.isLoading" class="ml-2 flex items-center shrink-0">
                <UiProgressCircular
                  indeterminate
                  :size="smAndUp ? 18 : 14"
                  :width="2"
                  color="primary"
                />
                <span v-if="smAndUp" class="text-caption ml-1 text-medium-emphasis">
                  价格加载中
                </span>
              </div>
            </Transition>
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
              variant="text"
              density="compact"
              v-tooltip:bottom="{
                text: isTableModeActive ? '切换预设模式' : '切换紧凑模式',
                disabled: isTouch,
              }"
              @click="isTableModeActive = !isTableModeActive"
            />
            <UiBadge
              v-if="smAndUp"
              :content="deckStore.totalCardCount"
              :model-value="deckStore.totalCardCount > 0"
              color="primary"
              :offset-x="3"
              :offset-y="3"
            >
              <UiBtn
                :icon="isCardDeckOpen ? 'i-mdi:cards' : 'i-mdi:cards-outline'"
                variant="text"
                density="compact"
                v-tooltip:bottom="{
                  text: isCardDeckOpen ? '隐藏卡组' : '检视卡组',
                  disabled: isTouch,
                }"
                @click="isCardDeckOpen = !isCardDeckOpen"
              />
            </UiBadge>
          </div>
        </div>
      </div>

      <div class="flex flex-row overflow-hidden flex-1 min-h-0 relative">
        <ResizableSidebar
          v-if="smAndUp"
          :open="isFilterOpen"
          side="left"
          :width="filterSidebarWidth"
          :display-width="sidebarLayout.leftDisplay"
          :min-width="LEFT_MIN_WIDTH"
          :max-width="sidebarLayout.leftMax"
          :top-offset="headerOffsetHeight + 18"
          @update:width="onLeftSidebarWidthUpdate"
        >
          <FilterSidebar
            class="h-full w-full pl-4 pb-4"
            :header-offset-height="headerOffsetHeight"
          />
        </ResizableSidebar>

        <CardInfiniteScrollList
          ref="listRef"
          :cards="filterStore.filteredCards"
          :header-offset-height="headerOffsetHeight"
          :is-table-mode-active="isTableModeActive"
          :is-external-modal-visible="isDeckModalVisible"
          class="flex-1 themed-scrollbar"
          :class="[
            smAndUp && isFilterOpen ? 'pl-1' : 'pl-4',
            smAndUp && isCardDeckOpen ? 'pr-3' : 'pr-4',
          ]"
          :style="{ '--sb-margin-top': `${headerOffsetHeight + 20}px` }"
        />

        <ResizableSidebar
          v-if="smAndUp"
          :open="isCardDeckOpen"
          side="right"
          :width="deckSidebarWidth"
          :display-width="sidebarLayout.rightDisplay"
          :min-width="RIGHT_MIN_WIDTH"
          :max-width="sidebarLayout.rightMax"
          :top-offset="headerOffsetHeight + 18"
          @update:width="onRightSidebarWidthUpdate"
        >
          <DeckSidebar
            v-model:is-modal-visible="isDeckModalVisible"
            class="h-full w-full pr-4 pb-4"
            :header-offset-height="headerOffsetHeight"
          />
        </ResizableSidebar>
      </div>

      <!-- Mobile FABs for Bottom Sheet -->
      <div v-if="!smAndUp" class="h-0 overflow-hidden">
        <div class="fab-bottom-left">
          <UiBtn
            icon="i-mdi:filter"
            color="primary"
            class="w-12 h-12 opacity-90 elevation-4"
            @click="sheetContent = 'filter'"
          />

          <UiBadge
            :content="deckStore.totalCardCount"
            :model-value="deckStore.totalCardCount > 0"
            color="surface-variant"
            :offset-x="8"
            :offset-y="8"
            class="opacity-90"
          >
            <UiBtn
              icon="i-mdi:cards"
              color="primary"
              class="w-12 h-12 elevation-4"
              @click="sheetContent = 'deck'"
            />
          </UiBadge>
        </div>
      </div>

      <!-- Bottom Sheet for Mobile -->
      <DraggableBottomSheet v-model:content="sheetContent">
        <template #header="{ content }">
          <span class="text-h6">{{ content === 'filter' ? '筛选' : '卡组' }}</span>
        </template>
        <template #default="{ contentHeight, content }">
          <FilterSidebar
            v-if="content === 'filter'"
            :header-offset-height="0"
            :container-height="contentHeight"
            transparent
          />
          <DeckSidebar
            v-if="content === 'deck'"
            v-model:is-modal-visible="isDeckModalVisible"
            :header-offset-height="0"
            :container-height="contentHeight"
            transparent
          />
        </template>
      </DraggableBottomSheet>
    </div>
  </div>
</template>

<script setup>
import {
  ref,
  computed,
  watchEffect,
  onMounted,
  onUnmounted,
  watch,
  defineAsyncComponent,
} from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDisplay } from '@/composables/useDisplay'
import { useSeoMeta, useHead } from '@unhead/vue'
import { getWebsiteUrl } from '@/utils/api'
import { storeToRefs } from 'pinia'
import { seriesMap } from '@/maps/series-map.js'
import { useDeckStore } from '@/stores/deck'
import { useFilterStore } from '@/stores/filter'
import { useUIStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useRecentStore } from '@/stores/recent'
import { usePriceStore } from '@/stores/price'
import { useDevice } from '@/composables/useDevice'
import { useSnackbar } from '@/composables/useSnackbar'
import { getCardSeriesId } from '@/utils/card'
import { IS_TAURI_BUILD } from '@/utils/assetUrl'

const OfflineDownloadBtn = IS_TAURI_BUILD
  ? defineAsyncComponent(() => import('@/components/app/OfflineDownloadBtn.vue'))
  : null

definePage({
  name: 'SeriesDetail',
  props: (route) => ({
    seriesId: route.params.seriesId,
    initialProductName: route.query.p,
  }),
  meta: { group: 'series', showCardPrice: true },
})

const props = defineProps({
  seriesId: {
    type: String,
    required: true,
  },
  initialProductName: {
    type: String,
    default: null,
  },
})

const route = useRoute()
const router = useRouter()
const { smAndUp, lgAndUp, width: viewportWidth } = useDisplay()

const LEFT_MIN_WIDTH = 250
const LEFT_MAX_WIDTH = 480
const RIGHT_MIN_WIDTH = 360
const RIGHT_MAX_WIDTH = 680
const CENTER_MIN_WIDTH = 420
const HANDLE_GUTTER = 12

const deckStore = useDeckStore()
const filterStore = useFilterStore()
const uiStore = useUIStore()
const recentStore = useRecentStore()
const priceStore = usePriceStore()
const { isTouch } = useDevice()
const { triggerSnackbar } = useSnackbar()
const headerRef = ref(null)
const { isCardDeckOpen, isFilterOpen, isTableModeActive, filterSidebarWidth, deckSidebarWidth } =
  storeToRefs(uiStore)
const lastResizedSide = ref(null)

const clamp = (val, min, max) => Math.min(max, Math.max(min, val))

const sidebarLayout = computed(() => {
  const leftOpen = isFilterOpen.value
  const rightOpen = isCardDeckOpen.value
  const gutters = ((leftOpen ? 1 : 0) + (rightOpen ? 1 : 0)) * HANDLE_GUTTER
  const budget = Math.max(0, viewportWidth.value - CENTER_MIN_WIDTH - gutters)
  const rawLeft = clamp(filterSidebarWidth.value, LEFT_MIN_WIDTH, LEFT_MAX_WIDTH)
  const rawRight = clamp(deckSidebarWidth.value, RIGHT_MIN_WIDTH, RIGHT_MAX_WIDTH)

  if (!leftOpen || !rightOpen) {
    const leftMax = clamp(budget, LEFT_MIN_WIDTH, LEFT_MAX_WIDTH)
    const rightMax = clamp(budget, RIGHT_MIN_WIDTH, RIGHT_MAX_WIDTH)
    return {
      leftDisplay: Math.min(rawLeft, leftMax),
      rightDisplay: Math.min(rawRight, rightMax),
      leftMax,
      rightMax,
    }
  }

  const isCramped = rawLeft + rawRight > budget
  let leftDisplay = rawLeft
  let rightDisplay = rawRight

  if (isCramped) {
    if (lastResizedSide.value === 'left') {
      leftDisplay = Math.min(rawLeft, Math.max(LEFT_MIN_WIDTH, budget - RIGHT_MIN_WIDTH))
      rightDisplay = Math.min(rawRight, Math.max(RIGHT_MIN_WIDTH, budget - leftDisplay))
    } else if (lastResizedSide.value === 'right') {
      rightDisplay = Math.min(rawRight, Math.max(RIGHT_MIN_WIDTH, budget - LEFT_MIN_WIDTH))
      leftDisplay = Math.min(rawLeft, Math.max(LEFT_MIN_WIDTH, budget - rightDisplay))
    } else {
      const extraBudget = Math.max(0, budget - LEFT_MIN_WIDTH - RIGHT_MIN_WIDTH)
      const leftExtra = rawLeft - LEFT_MIN_WIDTH
      const rightExtra = rawRight - RIGHT_MIN_WIDTH
      const totalExtra = leftExtra + rightExtra
      const scale = totalExtra > 0 ? extraBudget / totalExtra : 0
      leftDisplay = Math.round(LEFT_MIN_WIDTH + leftExtra * scale)
      rightDisplay = Math.round(RIGHT_MIN_WIDTH + rightExtra * scale)
    }
  }

  return {
    leftDisplay,
    rightDisplay,
    leftMax: clamp(
      budget - (isCramped ? RIGHT_MIN_WIDTH : rightDisplay),
      LEFT_MIN_WIDTH,
      LEFT_MAX_WIDTH
    ),
    rightMax: clamp(
      budget - (isCramped ? LEFT_MIN_WIDTH : leftDisplay),
      RIGHT_MIN_WIDTH,
      RIGHT_MAX_WIDTH
    ),
  }
})

const onLeftSidebarWidthUpdate = (val) => {
  lastResizedSide.value = 'left'
  filterSidebarWidth.value = val
}

const onRightSidebarWidthUpdate = (val) => {
  lastResizedSide.value = 'right'
  deckSidebarWidth.value = val
}
const rawHeaderHeight = ref(0)
const filterIcon = computed(() => (isFilterOpen.value ? 'i-mdi:filter-off' : 'i-mdi:filter'))
const headerOffsetHeight = computed(() => rawHeaderHeight.value)
const listRef = ref(null)
const sheetContent = ref(null)
const isDeckModalVisible = ref(false)

const observer = new ResizeObserver(([entry]) => {
  if (entry && entry.target) {
    rawHeaderHeight.value = entry.target.offsetHeight
  }
})

watchEffect(() => {
  if (headerRef.value) {
    observer.observe(headerRef.value)
  }
})

watch(isFilterOpen, (newValue) => {
  if (newValue && !lgAndUp.value) {
    isCardDeckOpen.value = false
  }
})

watch(isCardDeckOpen, (newValue) => {
  if (newValue && !lgAndUp.value) {
    isFilterOpen.value = false
  }
})

// Close one sidebar if resizing from desktop to a smaller screen with both sidebars open
watch(lgAndUp, (isDesktop) => {
  if (!isDesktop && isFilterOpen.value && isCardDeckOpen.value) {
    isCardDeckOpen.value = false
  }
})

const seriesName = computed(() => {
  return seriesMap[props.seriesId]?.name || '未知系列'
})

useSeoMeta({
  title: computed(() => `${seriesName.value} | 系列卡表 | U-CLIMAX`),
  description: computed(
    () => `查看 ${seriesName.value} 系列的完整卡表、卡片效果、罕贵度与卡组构建参考。`
  ),
  ogTitle: computed(() => `${seriesName.value} | 系列卡表 | U-CLIMAX`),
  ogDescription: computed(
    () => `查看 ${seriesName.value} 系列的完整卡表、卡片效果、罕贵度与卡组构建参考。`
  ),
})

const siteUrl = getWebsiteUrl()

useHead({
  link: [
    {
      rel: 'canonical',
      href: computed(() => `${siteUrl}/series/${props.seriesId}`),
    },
  ],
})
const prefixes = computed(() => seriesMap[props.seriesId]?.prefixes ?? [])

// 使用雜湊函式，將長名稱轉換為短序號 (Base36)
const getShortHash = (str) => {
  if (!str) return undefined
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0
  }
  return (h >>> 0).toString(36)
}

// 同步系列卡表載入狀態至全域頁面載入遮罩
watch(
  () => filterStore.isLoading,
  (loading) => {
    uiStore.setLoading(loading, { mode: 'page' })
  },
  { immediate: true }
)

// 监听系列前缀变化，初始化该系列的卡片与筛选数据
watch(
  prefixes,
  async (newPrefixes) => {
    await filterStore.initialize(newPrefixes)

    // 從 URL 恢復產品篩選狀態 (透過雜湊值比對)
    if (props.initialProductName) {
      const found = filterStore.productNames.find(
        (item) => getShortHash(item.value) === props.initialProductName
      )
      if (found) {
        filterStore.selectedProductName = found.value
      }
    }
  },
  { immediate: true }
)

// 監聽 URL 參數變化 (如：點擊瀏覽器後退)，同步到 Store
watch(
  () => props.initialProductName,
  (newVal) => {
    if (!newVal) {
      filterStore.selectedProductName = null
      return
    }
    const found = filterStore.productNames.find((item) => getShortHash(item.value) === newVal)
    if (found && found.value !== filterStore.selectedProductName) {
      filterStore.selectedProductName = found.value
    }
  }
)
// 當產品名稱改變時，同步更新 URL
watch(
  () => filterStore.selectedProductName,
  (newVal) => {
    const hash = getShortHash(newVal)
    // 僅在不同時更新，避免無限迴圈
    if (route.query.p !== hash) {
      router.replace({
        query: {
          ...route.query,
          p: hash,
        },
      })
    }
  }
)

// 监听卡片筛选结果变化，重置列表滚动条与分页状态
watch([() => filterStore.filteredCards], () => {
  if (listRef.value) {
    listRef.value.reset()
  }
})

const initializePrices = async () => {
  const seriesIds = new Set()

  // Current series and its related series (sharing the same prefixes)
  const currentPrefixes = prefixes.value
  if (currentPrefixes.length > 0) {
    currentPrefixes.forEach((prefix) => {
      Object.values(seriesMap).forEach((s) => {
        if (s.prefixes && s.prefixes.some((p) => p === prefix)) {
          if (s.id) {
            seriesIds.add(s.id)
          }
        }
      })
    })
  }

  // Cards in deck series
  const cards = Object.values(deckStore.cardsInDeck)
  if (cards.length > 0) {
    cards.forEach((c) => {
      const infos = getCardSeriesId(c.cardIdPrefix)
      infos.forEach((info) => {
        if (info.id) {
          seriesIds.add(info.id)
        }
      })
    })
  }

  if (seriesIds.size > 0) {
    try {
      await priceStore.fetchPrices(Array.from(seriesIds))
    } catch (error) {
      console.error('Error fetching prices:', error)
    }
  }
}

onMounted(() => {
  recentStore.addSeries(props.seriesId)
  initializePrices()
})

onUnmounted(() => {
  observer.disconnect()
  filterStore.reset()
  uiStore.cardClickMode = 'none'
  uiStore.setLoading(false, { mode: 'page' })
})
</script>
