<template>
  <v-container fluid class="h-100 pa-0 d-flex flex-column">
    <v-navigation-drawer
      v-model="drawer"
      location="right"
      temporary
      :width="drawerWidth"
      :class="{
        'glass-sheet--low': hasBackgroundImage,
        'rounded-3md mt-7 mb-3 h-auto': smAndUp,
        'mr-4': drawer && smAndUp,
        'mobile-drawer-fade': !smAndUp,
      }"
      :style="{
        top: smAndUp ? '50px' : '0px',
        transition: isTauri && !smAndUp ? 'none !important' : undefined,
      }"
      touchless
      :close-on-back="false"
      :disable-route-watcher="true"
    >
      <ShareDeckDetail
        :deck-key="selectedDeckKey || ''"
        :embedded="true"
        v-model:is-modal-visible="isCardDetailOpen"
        @close="drawer = false"
      />
    </v-navigation-drawer>

    <VirtualGrid
      ref="virtualGridRef"
      :items="galleryStore.decks"
      item-key="key"
      :resolve-grid="resolveGalleryGrid"
      :estimate-row-height="estimateGalleryRowHeight"
      content-class="v-container pt-4 px-3"
      :has-more="galleryStore.pagination.hasMore"
      :loading="galleryStore.isLoading"
      class="h-100 themed-scrollbar py-4"
      :class="{ 'gallery-content--hidden': isTauri && !smAndUp && drawer }"
      :style="{ '--sb-margin-top': '27px' }"
      @load-more="loadMore"
    >
      <template #before>
        <v-container class="pa-0" :class="{ 'mt-3': smAndUp }">
          <div class="d-flex justify-center px-3">
            <v-row class="w-100" style="max-width: 1280px">
              <v-col cols="12">
                <v-sheet
                  class="search-container w-100 pa-4 pa-sm-5"
                  :class="{ 'glass-sheet': hasBackgroundImage }"
                  rounded="xl"
                  elevation="2"
                >
                  <div
                    class="d-flex flex-column flex-md-row justify-space-between align-start align-md-center mb-5 ga-3"
                  >
                    <div class="d-flex align-center ga-3">
                      <v-icon :icon="DeckGalleryIcon" color="primary" size="32" />
                      <div>
                        <div class="text-h6 font-weight-bold" style="line-height: 1.2">
                          卡组广场
                        </div>
                        <div class="text-caption text-medium-emphasis d-none d-sm-block">
                          浏览并搜索玩家分享的热门卡组
                        </div>
                      </div>
                    </div>

                    <div
                      class="d-flex ga-2 align-center flex-sm-grow-0 flex-grow-1 w-100 w-sm-auto"
                    >
                      <InsetTabs
                        v-model="localFilters.source"
                        :options="sourceOptions"
                        class="gallery-source-tabs"
                        @update:model-value="handleSearch"
                      >
                        <template #tab-item="{ option }">
                          <v-icon
                            :icon="option.value === 'mine' ? 'i-mdi:account-star' : 'i-mdi:earth'"
                            start
                          />
                          {{ option.title }}
                        </template>
                      </InsetTabs>
                    </div>
                  </div>

                  <v-row dense class="align-center">
                    <v-col cols="12" class="mb-2">
                      <InsetTabs
                        v-model="localFilters.gameType"
                        :options="GAME_TYPE_OPTIONS"
                        :color="selectedGameColor"
                        @update:model-value="onGameTypeChange"
                      />
                    </v-col>

                    <v-col cols="12" md="6" lg="5" class="d-flex ga-2">
                      <v-btn
                        :color="localFilters.hasArticle ? 'blue-accent-2' : 'grey-btn'"
                        :variant="localFilters.hasArticle ? 'flat' : 'tonal'"
                        rounded="pill"
                        height="48"
                        width="48"
                        :icon="
                          localFilters.hasArticle
                            ? 'i-mdi:newspaper-variant'
                            : 'i-mdi:newspaper-variant-outline'
                        "
                        elevation="0"
                        @click="toggleHasArticle"
                        v-tooltip:bottom="{
                          text: localFilters.hasArticle
                            ? '显示全部卡组'
                            : '仅显示有文章/视频的卡组',
                          disabled: isTouch,
                        }"
                      />

                      <v-btn
                        :color="isAdvancedFilterOpen ? 'blue-accent-2' : 'grey-btn'"
                        :variant="isAdvancedFilterOpen ? 'flat' : 'tonal'"
                        rounded="pill"
                        height="48"
                        width="48"
                        icon="i-mdi:trophy-variant-outline"
                        elevation="0"
                        @click="toggleAdvancedFilter"
                        v-tooltip:bottom="{
                          text: isAdvancedFilterOpen ? '显示全部卡组' : '仅显示上位卡组',
                          disabled: isTouch,
                        }"
                      />

                      <v-select
                        v-model="localFilters.sort"
                        :items="SORT_OPTIONS"
                        item-title="title"
                        item-value="value"
                        variant="solo-filled"
                        flat
                        rounded="pill"
                        density="comfortable"
                        hide-details
                        prepend-inner-icon="i-mdi:sort"
                        class="flex-grow-1"
                        :menu-props="uiStore.menuProps"
                        @update:model-value="handleSearch"
                      />
                    </v-col>

                    <v-col cols="12" md="6" lg="7" class="d-flex ga-2">
                      <v-autocomplete
                        v-model="localFilters.seriesId"
                        :items="galleryStore.seriesOptions"
                        item-title="title"
                        item-value="value"
                        label="搜索作品系列..."
                        variant="solo-filled"
                        flat
                        rounded="pill"
                        density="comfortable"
                        hide-details
                        clearable
                        prepend-inner-icon="i-mdi:magnify"
                        class="flex-grow-1"
                        :menu-props="uiStore.menuProps"
                        @update:model-value="handleSearch"
                      />

                      <v-btn
                        variant="tonal"
                        rounded="pill"
                        color="grey-btn"
                        height="48"
                        width="48"
                        icon="i-mdi:refresh"
                        elevation="0"
                        @click="resetFilters"
                      />
                    </v-col>
                  </v-row>

                  <!-- 进阶比赛筛选面板 -->
                  <v-expand-transition>
                    <div v-show="isAdvancedFilterOpen">
                      <div class="mt-4 pt-4 border-top">
                        <v-row dense>
                          <v-col cols="12" sm="4">
                            <v-select
                              v-model="localFilters.tournamentType"
                              :items="TOURNAMENT_TYPE_OPTIONS"
                              label="比赛类型"
                              variant="solo-filled"
                              flat
                              rounded="pill"
                              density="compact"
                              hide-details
                              prepend-inner-icon="i-mdi:trophy-outline"
                              :menu-props="uiStore.menuProps"
                              @update:model-value="handleSearch"
                            />
                          </v-col>

                          <v-col cols="12" sm="4">
                            <v-select
                              v-model="localFilters.participantCount"
                              :items="PARTICIPANT_COUNT_OPTIONS"
                              label="参赛人数"
                              variant="solo-filled"
                              flat
                              rounded="pill"
                              density="compact"
                              hide-details
                              prepend-inner-icon="i-mdi:account-group-outline"
                              :menu-props="uiStore.menuProps"
                              @update:model-value="handleSearch"
                            />
                          </v-col>

                          <v-col cols="12" sm="4">
                            <v-select
                              v-model="localFilters.placement"
                              :items="PLACEMENT_OPTIONS"
                              label="获得名次"
                              variant="solo-filled"
                              flat
                              rounded="pill"
                              density="compact"
                              hide-details
                              prepend-inner-icon="i-mdi:medal-outline"
                              :menu-props="uiStore.menuProps"
                              @update:model-value="handleSearch"
                            />
                          </v-col>
                        </v-row>
                      </div>
                    </div>
                  </v-expand-transition>
                </v-sheet>
              </v-col>
            </v-row>
          </div>
        </v-container>

        <v-container v-if="isMineSource" class="pt-4 pb-0 px-3">
          <div class="group-header">
            <div class="d-flex align-center ga-2">
              <v-icon :icon="DeckGalleryIcon" size="24" />
              <span>
                {{ galleryStore.userDeckCount }} /
                {{ maxDecks === Infinity ? '∞' : maxDecks }}
              </span>
              <span
                v-if="maxDecks !== Infinity && galleryStore.userDeckCount >= maxDecks"
                class="text-error font-weight-bold"
              >
                已达上限
              </span>
            </div>
          </div>
        </v-container>
      </template>

      <template #default="{ item }">
        <DecksGalleryItem
          :deck="item"
          :has-background-image="hasBackgroundImage"
          :is-mine="isMineSource"
          @delete="openDeleteDialog"
          @select="handleSelectDeck"
          @edit="openEditDialog"
        />
      </template>

      <template #empty>
        <div v-if="!galleryStore.isLoading" class="text-center text-medium-emphasis mt-10">
          暂无分享卡组
        </div>
      </template>
    </VirtualGrid>

    <v-dialog v-model="isDeleteDialogOpen" max-width="320">
      <v-card class="rounded-2lg pa-2">
        <v-card-title>确认删除</v-card-title>
        <v-card-text class="text-body-2 text-medium-emphasis">
          确定要从广场移除此卡组吗？此操作无法撤销。
        </v-card-text>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn variant="text" @click="isDeleteDialogOpen = false">取消</v-btn>
          <v-btn color="error" variant="tonal" class="px-4" @click="confirmDelete">删除</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <ShareToGalleryDialog
      v-if="isEditDialogVisible"
      v-model="isEditDialogVisible"
      :form="shareForm"
      :is-edit="true"
      @confirm="handleConfirmEdit"
    />

    <BackToTopButton :scroll-container="scrollContainer" />
  </v-container>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useSeoMeta, useHead } from '@unhead/vue'
import { getWebsiteUrl } from '@/utils/api'
import { useDecksGalleryStore } from '@/stores/decksGallery'
import { useUIStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useSnackbar } from '@/composables/useSnackbar'
import { useDeckExport } from '@/composables/useDeckExport'
import { useDevice } from '@/composables/useDevice'
import { useDisplay } from 'vuetify'
import { GAME_TYPE_OPTIONS } from '@/maps/game-types'
import { isTauri } from '@/utils/isTauri'

import DeckGalleryIcon from '@/assets/ui/deck-gallery.svg'

definePage({
  name: 'DecksGallery',
  meta: { group: 'gallery' },
})

useSeoMeta({
  title: '卡组广场 | U-CLIMAX',
  description: '浏览 Weiβ Schwarz (WS) 玩家公开分享的卡组构筑。',
  ogTitle: '卡组广场 | U-CLIMAX',
  ogDescription: '浏览 Weiβ Schwarz (WS) 玩家公开分享的卡组构筑。',
})

const siteUrl = getWebsiteUrl()

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/gallery` }],
})

const SORT_OPTIONS = Object.freeze([
  { title: '时间从新到旧', value: 'newest' },
  { title: '时间从旧到新', value: 'oldest' },
  { title: '评分从高到低', value: 'rating_desc' },
  { title: '评分从低到高', value: 'rating_asc' },
])

const TOURNAMENT_TYPE_OPTIONS = Object.freeze([
  { title: '所有比赛', value: 'any' },
  { title: '店赛', value: 'shop' },
  { title: '巡回赛', value: 'circuit' },
  { title: 'WGP', value: 'wgp' },
  { title: 'BCF', value: 'bcf' },
])

const PARTICIPANT_COUNT_OPTIONS = Object.freeze([
  { title: '所有人数', value: null },
  { title: '10人以下', value: 'under10' },
  { title: '10-20人', value: '10to20' },
  { title: '20-30人', value: '20to30' },
  { title: '30人以上', value: 'over30' },
])

const PLACEMENT_OPTIONS = Object.freeze([
  { title: '所有名次', value: null },
  { title: '冠军', value: 'champion' },
  { title: '亚军', value: 'runner_up' },
  { title: '四强', value: 'top4' },
  { title: '八强', value: 'top8' },
  { title: '十六强', value: 'top16' },
])

const DEFAULT_FILTERS = Object.freeze({
  seriesId: null,
  sort: 'newest',
  tournamentType: null,
  participantCount: null,
  placement: null,
  hasArticle: false,
})

const { triggerSnackbar } = useSnackbar()
const galleryStore = useDecksGalleryStore()
const uiStore = useUIStore()
const authStore = useAuthStore()
const { smAndUp, width } = useDisplay()
const { shareForm, updateGalleryDeckMetadata } = useDeckExport()
const { isTouch } = useDevice()

const virtualGridRef = ref(null)
const scrollContainer = computed(() => virtualGridRef.value?.scrollEl || null)
const drawer = ref(false)
const selectedDeckKey = ref(null)
const isCardDetailOpen = ref(false)

const drawerWidth = computed(() => {
  if (!smAndUp.value) return width.value
  return Math.min(Math.max(width.value * 0.35, 500), 620)
})

const maxDecks = computed(() => (authStore.userRole === 0 ? 20 : Infinity))
const isMineSource = computed(() => galleryStore.filters.source === 'mine')
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)

const sourceOptions = computed(() => {
  const options = [{ title: '全部卡组', value: 'all' }]
  if (authStore.isAuthenticated) {
    options.push({ title: '我的分享', value: 'mine' })
  }
  return options
})

const localFilters = ref({
  source: 'all',
  gameType: 'ws',
  ...DEFAULT_FILTERS,
})

const selectedGameColor = computed(
  () => GAME_TYPE_OPTIONS.find((o) => o.value === localFilters.value.gameType)?.color
)

const isAdvancedFilterOpen = ref(false)

const toggleAdvancedFilter = () => {
  isAdvancedFilterOpen.value = !isAdvancedFilterOpen.value
  if (isAdvancedFilterOpen.value) {
    localFilters.value.tournamentType = 'any'
  } else {
    localFilters.value.tournamentType = null
    localFilters.value.participantCount = null
    localFilters.value.placement = null
  }
  handleSearch()
}

const isEditDialogVisible = ref(false)
const editingDeckKey = ref(null)

const openEditDialog = (deck) => {
  editingDeckKey.value = deck.key
  shareForm.value.deckName = deck.deck_name || ''
  shareForm.value.includeTournamentInfo = !!deck.tournament_type
  shareForm.value.tournamentType = deck.tournament_type || 'shop'
  shareForm.value.participantCount = deck.participant_count || 'under10'
  shareForm.value.placement = deck.placement || 'champion'
  shareForm.value.articleLink = deck.article_link || ''
  isEditDialogVisible.value = true
}

const handleConfirmEdit = async (formData) => {
  if (formData) {
    Object.assign(shareForm.value, formData)
  }

  const success = await updateGalleryDeckMetadata(editingDeckKey.value, {
    name: shareForm.value.deckName,
    tournamentType: shareForm.value.includeTournamentInfo ? shareForm.value.tournamentType : null,
    participantCount: shareForm.value.includeTournamentInfo
      ? shareForm.value.participantCount
      : null,
    placement: shareForm.value.includeTournamentInfo ? shareForm.value.placement : null,
    articleLink: shareForm.value.articleLink || null,
  })

  if (success) {
    isEditDialogVisible.value = false
    await handleSearch()

    if (selectedDeckKey.value === editingDeckKey.value) {
      const currentKey = selectedDeckKey.value
      selectedDeckKey.value = null
      nextTick(() => {
        selectedDeckKey.value = currentKey
      })
    }
  }
}

const onGameTypeChange = () => {
  localFilters.value.seriesId = null
  handleSearch()
}

const toggleHasArticle = () => {
  localFilters.value.hasArticle = !localFilters.value.hasArticle
  handleSearch()
}

let fetchSeq = 0

const fetchGalleryDecks = async ({ errorText = '搜索失败', resetScroll = true } = {}) => {
  const seq = ++fetchSeq
  uiStore.setLoading(true, { mode: 'page' })
  try {
    await galleryStore.fetchDecks()
    if (seq === fetchSeq && resetScroll) {
      virtualGridRef.value?.reset()
    }
  } catch (error) {
    if (seq === fetchSeq) {
      triggerSnackbar(error.message || errorText, 'error')
    }
  } finally {
    if (seq === fetchSeq) {
      uiStore.setLoading(false, { mode: 'page' })
    }
  }
}

const handleSearch = () => {
  Object.assign(galleryStore.filters, localFilters.value)
  return fetchGalleryDecks()
}

const resetFilters = () => {
  isAdvancedFilterOpen.value = false
  Object.assign(localFilters.value, DEFAULT_FILTERS)
  Object.assign(galleryStore.filters, localFilters.value)
  return fetchGalleryDecks()
}

const handleSelectDeck = (key) => {
  selectedDeckKey.value = key
  drawer.value = true
}

const isDeleteDialogOpen = ref(false)
const deletingDeckKey = ref(null)

const openDeleteDialog = (key) => {
  deletingDeckKey.value = key
  isDeleteDialogOpen.value = true
}

const confirmDelete = async () => {
  if (!deletingDeckKey.value) return
  try {
    await galleryStore.deleteDeck(deletingDeckKey.value)
    triggerSnackbar('已取消分享', 'success')
  } catch (error) {
    triggerSnackbar(error.message || '操作失败', 'error')
  } finally {
    isDeleteDialogOpen.value = false
    deletingDeckKey.value = null
  }
}

const resolveGalleryGrid = (containerWidth, viewportWidth) => {
  if (viewportWidth <= 740) return { cols: 1, gap: 12 }
  return { cols: Math.max(1, Math.floor((containerWidth + 16) / 366)), gap: 16 }
}

const estimateGalleryRowHeight = () => 184

const loadMore = async () => {
  if (galleryStore.isLoading || !galleryStore.pagination.hasMore) return
  try {
    await galleryStore.fetchDecks(true)
  } catch (err) {
    triggerSnackbar(err.message || '加载更多失败', 'error')
  }
}

onBeforeRouteLeave((to) => {
  if (smAndUp.value) return true

  // 浏览器返回 (PopState) 时，window.history.state.current 已提前更新为 to.fullPath
  const isPopNavigation = window.history.state?.current === to.fullPath

  if (isPopNavigation) {
    if (isEditDialogVisible.value) {
      isEditDialogVisible.value = false
      return false
    }
    if (isCardDetailOpen.value) {
      isCardDetailOpen.value = false
      return false
    }
    if (drawer.value) {
      drawer.value = false
      return false
    }
  }

  isCardDetailOpen.value = false
  drawer.value = false
  return true
})

onMounted(async () => {
  if (!authStore.isOnline) {
    triggerSnackbar('当前处于离线状态，卡组广场已禁用', 'warning')
    return
  }

  Object.assign(localFilters.value, galleryStore.filters)
  if (localFilters.value.tournamentType) {
    isAdvancedFilterOpen.value = true
  }

  await fetchGalleryDecks({ errorText: '加载失败', resetScroll: false })
})

onUnmounted(() => {
  selectedDeckKey.value = null
  drawer.value = false
  uiStore.setLoading(false, { mode: 'page' })
})
</script>

<style scoped>
.search-container {
  padding: 16px;
}

.group-header {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  background-color: rgba(var(--v-theme-surface), 0.7);
  backdrop-filter: blur(4px) saturate(180%);
  -webkit-backdrop-filter: blur(4px) saturate(180%);
  padding: 4px 12px;
  border-radius: 16px;
  margin-bottom: 4px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.875rem;
}

.border-top {
  border-top: 1px solid rgba(var(--v-border-color), 0.1);
}

:deep(.v-navigation-drawer__scrim) {
  position: fixed;
}

:deep(.mobile-drawer-fade) {
  transition: opacity 0.18s cubic-bezier(0.4, 0, 0.2, 1) !important;
}

:deep(.mobile-drawer-fade.v-navigation-drawer--right) {
  transform: none !important;
}

:deep(.mobile-drawer-fade:not(.v-navigation-drawer--active)) {
  opacity: 0 !important;
  pointer-events: none !important;
  visibility: hidden !important;
}

:deep(.mobile-drawer-fade.v-navigation-drawer--active) {
  opacity: 1 !important;
}
</style>
