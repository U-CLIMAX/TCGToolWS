<template>
  <v-container fluid class="h-100 pa-0">
    <FloatingSearchBar />
    <VirtualGrid
      ref="virtualGridRef"
      :items="filteredSeries"
      item-key="id"
      :resolve-grid="resolveSeriesGrid"
      :estimate-row-height="estimateSeriesRowHeight"
      :content-class="['v-container pt-0', !smAndUp && 'px-10']"
      item-class="d-flex justify-center w-100"
      class="h-100 themed-scrollbar py-4"
      :style="{ '--sb-margin-top': '27px' }"
    >
      <template #before>
        <v-container class="py-0" :class="{ 'mt-3': smAndUp }">
          <v-sheet
            v-if="recentlyViewed.length > 0"
            :color="!hasBackgroundImage ? undefined : 'transparent'"
            rounded="xl"
            elevation="2"
            :class="{
              'glass-card': hasBackgroundImage,
              'pt-2 mb-2': !smAndDown,
              'py-1.5 pr-2 pl-2 mx-1': smAndDown,
            }"
          >
            <div :class="smAndDown ? 'd-flex align-center overflow-hidden' : ''">
              <div
                :class="[
                  smAndDown
                    ? 'd-flex flex-column align-center justify-center pr-1 pl-0.5 py-1'
                    : 'd-flex align-center pl-2',
                ]"
              >
                <v-icon
                  class="text-medium-emphasis"
                  :class="smAndDown ? 'mb-1' : 'mr-2'"
                  icon="i-mdi:history"
                  :size="smAndDown ? 'x-small' : 'small'"
                />
                <div
                  class="text-medium-emphasis font-weight-bold"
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

              <v-slide-group
                class="pa-2 flex-grow-1"
                :class="{ 'py-0 pl-1': smAndDown }"
                :show-arrows="!smAndDown"
              >
                <v-slide-group-item v-for="item in recentlyViewed" :key="item.id">
                  <div
                    :class="smAndDown ? 'my-1 mx-2' : 'ma-2'"
                    :style="{ width: smAndDown ? '95px' : '150px' }"
                  >
                    <SeriesCard :series-name="item.name" :series-data="item" :is-compact="true" />
                  </div>
                </v-slide-group-item>
              </v-slide-group>
            </div>
          </v-sheet>
        </v-container>

        <v-container class="py-0" :class="{ 'px-10': !smAndUp }">
          <div class="d-flex flex-column flex-sm-row align-center mt-4 mb-4">
            <InsetTabs
              v-model="selectedGameType"
              :options="GAME_TYPE_OPTIONS"
              :color="selectedGameColor"
              class="mb-4 mb-sm-0"
            >
              <template #tab-item="{ option }">
                <span class="font-weight-bold">{{ option.title }}</span>
              </template>
            </InsetTabs>

            <div class="flex-grow-1 d-flex justify-end w-100 w-sm-auto">
              <v-btn
                v-for="field in SORT_FIELDS"
                :key="field.value"
                density="compact"
                class="rounded-pill px-4 mx-1"
                :ripple="false"
                @click="toggleSort(field.value)"
              >
                <v-icon
                  v-if="seriesSortBy === field.value"
                  size="large"
                  :icon="
                    seriesSortAscending ? 'i-mdi:triangle-small-up' : 'i-mdi:triangle-small-down'
                  "
                />
                {{ field.label }}
              </v-btn>
            </div>
          </div>
        </v-container>
      </template>

      <template #default="{ item }">
        <SeriesCard :series-name="item.displayName" :series-data="item" />
      </template>
    </VirtualGrid>

    <BackToTopButton :scroll-container="scrollContainer" />
  </v-container>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useDisplay } from 'vuetify'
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

// Pre-compute lowercase search keys and release timestamps once to keep filtering/sorting allocation-free
const allSeries = Object.values(seriesMap).map((item) => ({
  ...item,
  displayName: item.name.replace('[cn]', ''),
  _nameLower: item.name.toLowerCase(),
  _prefixesLower: item.prefixes.map((p) => p.toLowerCase()),
  _releaseTime: item.latestReleaseDate === '-' ? 0 : Date.parse(item.latestReleaseDate) || 0,
}))

const virtualGridRef = ref(null)
const scrollContainer = computed(() => virtualGridRef.value?.scrollEl || null)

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

const recentlyViewed = computed(() => seriesIds.value.map((id) => seriesMap[id]).filter(Boolean))

const { smAndDown, smAndUp } = useDisplay()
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
