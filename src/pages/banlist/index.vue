<template>
  <div class="banlist-view h-full flex flex-col">
    <div
      ref="scrollContainerRef"
      class="h-full overflow-y-auto themed-scrollbar"
      :style="{ '--sb-margin-top': '27px' }"
    >
      <div
        class="mx-auto w-full md:max-w-[900px] lg:max-w-[1200px] xl:max-w-[1800px]"
        :class="smAndUp ? 'mt-8 px-4 pb-12' : 'p-4 pb-10'"
      >
        <div class="px-3">
          <div class="flex items-center" :class="smAndUp ? 'gap-4 mb-8' : 'gap-3 mb-4'">
            <UiAvatar
              color="light-blue-accent-3"
              :size="smAndUp ? 77 : 56"
              class="rounded-circle shadow-sm p-2"
            >
              <UiIcon :icon="banListIcon" :size="smAndUp ? 56 : 40" />
            </UiAvatar>
            <div>
              <h1 :class="smAndUp ? 'text-h4' : 'text-h5'" class="font-bold mb-1">限制卡表</h1>
              <div class="text-caption text-medium-emphasis -mt-1">标准构筑，系列限制构筑</div>
              <div class="text-caption text-medium-emphasis opacity-80">
                [{{ deckRestrictionsLastUpdated }}]表更新
              </div>
            </div>
          </div>

          <div
            class="h-[3px] bg-[rgba(var(--ui-border-color),var(--ui-border-opacity))]"
            :class="smAndUp ? 'mb-8' : 'mb-0'"
            :style="{ width: smAndUp ? '60%' : '100%' }"
          />

          <div class="flex flex-wrap items-center gap-4 mt-8 mb-4">
            <!-- 游戏种类选择 -->
            <div class="grow sm:grow-0">
              <InsetTabs
                v-model="activeGame"
                :options="GAME_TYPE_OPTIONS"
                :color="GAME_TYPE_OPTIONS.find((o) => o.value === activeGame)?.color"
                @update:model-value="onGameChange"
              />
            </div>

            <!-- 系列选择 -->
            <div class="grow sm:grow-0 min-w-[250px]">
              <UiCombobox
                v-model="selectedSeries"
                :items="filterOptions"
                placeholder="系列"
                variant="outlined"
                density="compact"
                hide-details
                rounded="pill"
                class="w-full"
                clearable
                :menu-class="uiStore.menuClass"
              />
            </div>
          </div>

          <div class="pt-2">
            <div
              v-if="filteredBanlistData.length === 0"
              class="text-center text-medium-emphasis mt-10"
            >
              暂无限制卡表
            </div>
            <div v-else class="banlist-masonry w-full">
              <div
                v-for="series in filteredBanlistData"
                :key="series.id"
                class="masonry-item"
                :class="{ 'mb-10': !smAndUp }"
              >
                <div class="px-2">
                  <h2 :class="smAndUp ? 'text-h4' : 'text-h5'" class="font-medium mb-3">
                    {{ series.title }}
                  </h2>

                  <div v-for="(cat, idx) in series.categories" :key="idx" class="mb-8">
                    <div
                      class="inline-block text-white px-4 py-1 mb-4 font-bold"
                      :style="{
                        backgroundColor: cat.color,
                        borderRadius: '20px',
                        fontSize: '14px',
                      }"
                    >
                      {{ cat.label }}
                    </div>

                    <div v-for="(group, gIdx) in cat.groups" :key="gIdx" class="mb-6">
                      <div class="flex flex-wrap gap-3 mb-4">
                        <CardImage
                          v-for="card in group"
                          :key="card.name"
                          :src="card.image"
                          :blur="card.lazyImage"
                          rounded="lg"
                          class="preload-img w-[100px] max-w-[100px]"
                        />
                      </div>

                      <div class="flex mt-2">
                        <div
                          :style="{
                            width: '6px',
                            backgroundColor: cat.color,
                            borderRadius: '3px',
                          }"
                          class="mr-3 shrink-0"
                        ></div>
                        <div class="flex flex-col justify-center gap-1 min-h-6">
                          <template v-for="card in group" :key="card.name">
                            <div class="flex flex-wrap items-center mb-1">
                              <span class="text-body-2 font-bold mr-2" style="line-height: 1.4">
                                {{ card.name }}
                              </span>
                              <span
                                class="font-DINCond font-light text-caption text-medium-emphasis"
                                style="line-height: 1.4"
                              >
                                {{ card.ids.join(' / ') }}
                              </span>
                            </div>
                            <div
                              v-if="card.desc"
                              class="mt-1 mb-2 p-3 rounded-lg ui-border"
                              :class="isDark ? 'bg-grey-darken-3' : 'bg-grey-lighten-4'"
                              style="line-height: 1.5; font-size: 13px"
                              v-html="card.desc"
                            ></div>
                          </template>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <BackToTopButton :scroll-container="scrollContainer" />
  </div>
</template>

<script setup>
import { computed, ref, onMounted, nextTick } from 'vue'
import { useSeoMeta, useHead } from '@unhead/vue'
import { getWebsiteUrl } from '@/utils/api'
import banListIcon from '@/assets/ui/banlist.svg'
import { useDisplay } from '@/composables/useDisplay'
import { useTheme } from '@/composables/useTheme'
import { deckRestrictionsLastUpdated, deckRestrictions } from '@/maps/deck-restrictions'
import { ALL_SERIES_OPTIONS, GAME_TYPE_OPTIONS } from '@/maps/series-map'
import { getCardUrls } from '@/utils/getCardImage'
import { useUIStore } from '@/stores/ui'

definePage({
  name: 'BanList',
  meta: { group: 'toolbox' },
})

useSeoMeta({
  title: '限制卡表 | U-CLIMAX',
  description: '最新 Weiβ Schwarz (WS/WSC/WSR) 限制卡表与选拔卡表查询。',
  ogTitle: '限制卡表 | U-CLIMAX',
  ogDescription: '最新 Weiβ Schwarz (WS/WSC/WSR) 限制卡表与选拔卡表查询。',
})

const siteUrl = getWebsiteUrl()

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/banlist` }],
})

const { smAndUp } = useDisplay()
const { isDark } = useTheme()
const uiStore = useUIStore()

const scrollContainerRef = ref(null)
const scrollContainer = ref(null)

onMounted(() => {
  nextTick(() => {
    scrollContainer.value = scrollContainerRef.value
  })
})

const normalizeCard = (cardObj) => {
  const urls = getCardUrls(cardObj.prefix, cardObj.cardId[0])
  return {
    name: cardObj.cardName,
    ids: cardObj.cardId,
    prefix: cardObj.prefix,
    limit: cardObj.limit,
    image: urls.base,
    lazyImage: urls.blur,
    desc: cardObj.desc,
  }
}

const banlistData = (() => {
  const result = []
  for (const [seriesId, restrictions] of Object.entries(deckRestrictions)) {
    const seriesInfo = ALL_SERIES_OPTIONS.find((s) => s.value === seriesId)
    const seriesTitle = seriesInfo ? seriesInfo.title : seriesId

    const seriesData = {
      id: seriesId,
      title: seriesTitle,
      game: restrictions.game,
      categories: [],
    }

    if (restrictions.banned && restrictions.banned.length > 0) {
      const cards = restrictions.banned.map(normalizeCard)
      const plainCards = cards.filter((c) => !c.desc)
      const descCards = cards.filter((c) => c.desc)
      const groups = [...(plainCards.length > 0 ? [plainCards] : []), ...descCards.map((c) => [c])]
      seriesData.categories.push({
        type: 'banned',
        label: '不能投入',
        color: '#990000',
        groups,
      })
    }

    if (restrictions.limited && restrictions.limited.length > 0) {
      const cards = restrictions.limited.map(normalizeCard)
      cards.forEach((card) => {
        seriesData.categories.push({
          type: 'limited',
          label: `限制${card.limit}张`,
          color: '#B06A00',
          groups: [[card]],
        })
      })
    }

    if (restrictions.choice && restrictions.choice.length > 0) {
      restrictions.choice.forEach((group) => {
        const cards = group.map(normalizeCard)
        seriesData.categories.push({
          type: 'choice',
          label: '选拔限制',
          color: '#004D99',
          groups: [cards],
        })
      })
    }

    result.push(seriesData)
  }
  return result
})()

const activeGame = ref('ws')

const onGameChange = () => {
  selectedSeries.value = null
}

const filterOptions = computed(() => {
  const filtered = banlistData.filter((series) => series.game === activeGame.value)
  return [
    { title: '全部系列', value: null },
    ...filtered.map((series) => ({ title: series.title, value: series.id })),
  ]
})

const selectedSeries = ref(null)

const filteredBanlistData = computed(() => {
  const gameData = banlistData.filter((series) => series.game === activeGame.value)
  if (!selectedSeries.value) return gameData
  return gameData.filter((series) => series.id === selectedSeries.value)
})
</script>

<style scoped>
[data-theme='light'] .banlist-view {
  background-color: rgba(243, 241, 241, 0.7);
}

[data-theme='dark'] .banlist-view {
  background-color: rgba(44, 43, 43, 0.7);
}

.banlist-masonry {
  column-count: 1;
  column-gap: 64px;
}

@media (min-width: 600px) {
  .banlist-masonry {
    column-count: 2;
  }
}

.masonry-item {
  break-inside: avoid;
  page-break-inside: avoid;
  -webkit-column-break-inside: avoid;
  display: inline-block;
  width: 100%;
}
</style>
