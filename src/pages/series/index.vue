<template>
  <div class="h-full p-0">
    <FloatingSearchBar />
    <VirtualGrid
      ref="virtualGridRef"
      :items="filteredSeries"
      item-key="id"
      :resolve-grid="resolveSeriesGrid"
      :estimate-row-height="estimateSeriesRowHeight"
      content-class="page-container px-10 sm:px-4 pt-0"
      item-class="flex justify-center w-full"
      class="h-full themed-scrollbar py-4"
      :style="{ '--sb-margin-top': '27px' }"
    >
      <template #before>
        <div class="page-container px-4 py-0 sm:mt-3">
          <div
            v-if="recentlyViewed.length > 0"
            class="rounded-xl elevation-2"
            :class="[
              hasBackgroundImage ? 'glass-card bg-transparent' : 'bg-surface',
              !smAndDown ? 'pt-2 mb-2' : 'py-1.5 pr-2 pl-2 mx-1',
            ]"
          >
            <div :class="smAndDown ? 'flex items-center overflow-hidden' : ''">
              <div
                :class="[
                  smAndDown
                    ? 'flex flex-col items-center justify-center pr-1 pl-0.5 py-1'
                    : 'flex items-center pl-2',
                ]"
              >
                <UiIcon
                  class="text-medium-emphasis"
                  :class="smAndDown ? 'mb-1' : 'mr-2'"
                  icon="i-mdi:history"
                  :size="smAndDown ? 'x-small' : 'small'"
                />
                <div
                  class="text-medium-emphasis font-bold"
                  :class="smAndDown ? 'text-caption' : 'text-subtitle-2'"
                  :style="
                    smAndDown
                      ? {
                          writingMode: 'vertical-rl',
                          textOrientation: 'upright',
                          letterSpacing: '3px',
                          fontSize: '0.75rem',
                        }
                      : {}
                  "
                >
                  最近查看
                </div>
              </div>

              <div
                ref="recentScrollRef"
                class="recent-scroll flex items-center flex-1 min-w-0 overflow-x-auto select-none"
                :class="[
                  smAndDown ? 'py-0 pl-1 gap-2' : 'p-2 gap-3 cursor-grab active:cursor-grabbing',
                ]"
                @pointerdown="onRecentPointerDown"
                @click.capture="onRecentClickCapture"
              >
                <div
                  v-for="item in recentlyViewed"
                  :key="item.id"
                  class="shrink-0"
                  :class="smAndDown ? 'my-1' : 'my-1'"
                  :style="{ width: smAndDown ? '95px' : '150px' }"
                >
                  <SeriesCard :series-name="item.name" :series-data="item" :is-compact="true" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="page-container px-10 sm:px-4 py-0">
          <div class="flex flex-col sm:flex-row items-center mt-4 mb-4">
            <InsetTabs
              v-model="selectedGameType"
              :options="GAME_TYPE_OPTIONS"
              :color="selectedGameColor"
              class="mb-4 sm:mb-0"
            >
              <template #tab-item="{ option }">
                <span class="font-bold">{{ option.title }}</span>
              </template>
            </InsetTabs>

            <div class="flex-1 flex justify-end w-full sm:w-auto">
              <UiBtn
                v-for="field in SORT_FIELDS"
                :key="field.value"
                density="compact"
                rounded="pill"
                class="px-4 mx-1"
                @click="toggleSort(field.value)"
              >
                <UiIcon
                  v-if="seriesSortBy === field.value"
                  size="large"
                  class="-ml-1.5"
                  :icon="
                    seriesSortAscending ? 'i-mdi:triangle-small-up' : 'i-mdi:triangle-small-down'
                  "
                />
                {{ field.label }}
              </UiBtn>
            </div>
          </div>
        </div>
      </template>

      <template #default="{ item }">
        <SeriesCard :series-name="item.displayName" :series-data="item" />
      </template>
    </VirtualGrid>

    <BackToTopBtn :scroll-container="scrollContainer" />
  </div>
</template>

<script setup>
import { ref, computed, watch, onUnmounted } from 'vue'
import { useDisplay } from '@/composables/useDisplay'
import { useSeoMeta, useHead } from '@unhead/vue'
import { getWebsiteUrl } from '@/utils/api'
import { storeToRefs } from 'pinia'
import { useUIStore } from '@/stores/ui'
import { useRecentStore } from '@/stores/recent'
import { seriesMap, GAME_TYPE_OPTIONS } from '@/maps/series-map.js'
import collator from '@/utils/collator.js'

definePage({
  name: 'SeriesCardTable',
  meta: {
    group: 'series',
  },
})

const siteUrl = getWebsiteUrl()

useSeoMeta({
  title: '系列卡表 | U-CLIMAX',
  description: '浏览所有收录的 Weiβ Schwarz 系列作品，包含 WS、WSC、WSR 各系列卡片数据库与卡表。',
  ogTitle: '系列卡表 | U-CLIMAX',
  ogDescription: '浏览所有收录的 Weiβ Schwarz 系列作品，包含 WS、WSC、WSR 各系列卡片数据库与卡表。',
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/series` }],
})

const SORT_FIELDS = Object.freeze([
  { label: 'Date', value: 'date' },
  { label: 'Name', value: 'name' },
])

// Pre-compute lowercase search keys, display strings, and release timestamps once to keep filtering/sorting/rendering allocation-free
const seriesById = Object.create(null)
const allSeries = Object.values(seriesMap).map((item) => {
  const enriched = {
    ...item,
    displayName: item.name.replace('[cn]', ''),
    displayPrefixes: item.prefixes.map((p) => p.replace('[cn]', '')).join(', '),
    _nameLower: item.name.toLowerCase(),
    _prefixesLower: item.prefixes.map((p) => p.toLowerCase()),
    _releaseTime: item.latestReleaseDate === '-' ? 0 : Date.parse(item.latestReleaseDate) || 0,
  }
  seriesById[item.id] = enriched
  return enriched
})

const virtualGridRef = ref(null)
const scrollContainer = computed(() => virtualGridRef.value?.scrollEl || null)

// Drag-to-scroll for horizontal recently-viewed strip (replaces hidden scrollbar)
const recentScrollRef = ref(null)
let isPointerDown = false
let isDraggingRecent = false
let dragStartX = 0
let dragStartScrollLeft = 0
let suppressClickUntil = 0

const onRecentPointerMove = (e) => {
  if (!isPointerDown || !recentScrollRef.value) return
  const dx = e.clientX - dragStartX
  if (!isDraggingRecent && Math.abs(dx) > 5) {
    isDraggingRecent = true
  }
  if (isDraggingRecent) {
    recentScrollRef.value.scrollLeft = dragStartScrollLeft - dx
  }
}

const stopRecentDrag = () => {
  if (isDraggingRecent) {
    suppressClickUntil = performance.now() + 80
  }
  isPointerDown = false
  isDraggingRecent = false
  window.removeEventListener('pointermove', onRecentPointerMove)
  window.removeEventListener('pointerup', stopRecentDrag)
  window.removeEventListener('pointercancel', stopRecentDrag)
}

const onRecentPointerDown = (e) => {
  // Let touch devices use native inertial horizontal scroll
  if (e.pointerType === 'touch' || e.button !== 0 || !recentScrollRef.value) return
  isPointerDown = true
  isDraggingRecent = false
  dragStartX = e.clientX
  dragStartScrollLeft = recentScrollRef.value.scrollLeft
  window.addEventListener('pointermove', onRecentPointerMove, { passive: true })
  window.addEventListener('pointerup', stopRecentDrag, { once: true })
  window.addEventListener('pointercancel', stopRecentDrag, { once: true })
}

const onRecentClickCapture = (e) => {
  if (performance.now() < suppressClickUntil) {
    e.preventDefault()
    e.stopPropagation()
  }
}

onUnmounted(stopRecentDrag)

const uiStore = useUIStore()
const { seriesSearchTerm, seriesSortBy, seriesSortAscending, selectedGameType } =
  storeToRefs(uiStore)

const toggleSort = (field) => {
  if (seriesSortBy.value === field) {
    seriesSortAscending.value = !seriesSortAscending.value
  } else {
    seriesSortBy.value = field
  }
}

const recentStore = useRecentStore()
const { seriesIds } = storeToRefs(recentStore)

const recentlyViewed = computed(() => seriesIds.value.map((id) => seriesById[id]).filter(Boolean))

const { smAndDown } = useDisplay()
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)
const selectedGameColor = computed(
  () => GAME_TYPE_OPTIONS.find((o) => o.value === selectedGameType.value)?.color
)

const filteredSeries = computed(() => {
  const term = seriesSearchTerm.value.trim().toLowerCase()
  const game = selectedGameType.value
  const sortByDate = seriesSortBy.value === 'date'
  const dir = seriesSortAscending.value ? 1 : -1

  const list = allSeries.filter((item) => {
    if (item.game !== game) return false
    if (!term) return true
    return item._nameLower.includes(term) || item._prefixesLower.some((p) => p.includes(term))
  })

  return list.sort((a, b) => {
    const cmp = sortByDate ? a._releaseTime - b._releaseTime : collator.compare(a.name, b.name)
    return cmp * dir
  })
})

const resolveSeriesGrid = (containerWidth, viewportWidth) => {
  if (viewportWidth < 480) return { cols: 2, gap: 16 }
  if (viewportWidth < 600) return { cols: 3, gap: 12 }
  return { cols: Math.max(1, Math.floor((containerWidth + 24) / 184)), gap: 24 }
}

const estimateSeriesRowHeight = (colWidth) => Math.round(colWidth + 64)

// 监听搜索、排序或游戏类型变更，重置虚拟网格滚动位置至顶部
watch([seriesSearchTerm, seriesSortBy, seriesSortAscending, selectedGameType], () => {
  virtualGridRef.value?.reset()
})
</script>

<style scoped>
.recent-scroll {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.recent-scroll::-webkit-scrollbar {
  display: none;
}

.recent-scroll :deep(a),
.recent-scroll :deep(img) {
  -webkit-user-drag: none;
}
</style>
