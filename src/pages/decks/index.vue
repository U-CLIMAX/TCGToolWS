<template>
  <div class="h-full w-full flex flex-col">
    <VirtualGrid
      ref="virtualGridRef"
      :items="displayedDecks"
      item-key="key"
      :resolve-grid="resolveDeckGrid"
      :estimate-row-height="estimateDeckRowHeight"
      content-class="mx-auto w-full md:max-w-[900px] lg:max-w-[1200px] xl:max-w-[1800px] deck-grid-wrap"
      :has-more="!isLocalMode && initialLoadingComplete && deckStore.pagination.hasMore"
      :loading="!isLocalMode && deckStore.isLoading"
      class="h-full themed-scrollbar py-4"
      :style="{ '--sb-margin-top': '27px' }"
      @load-more="loadMore"
    >
      <template #before>
        <!-- Header Area (Search & Filters) -->
        <div
          class="mx-auto w-full md:max-w-[900px] lg:max-w-[1200px] xl:max-w-[1800px]"
          :class="{ 'mt-3': smAndUp }"
        >
          <div class="flex justify-center px-3">
            <div
              class="search-container w-full p-4 sm:p-5 rounded-xl elevation-2"
              :class="hasBackgroundImage ? 'glass-sheet' : 'bg-surface'"
            >
              <!-- 標題區域 -->
              <div
                class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3"
              >
                <div class="flex items-center gap-3">
                  <UiIcon :icon="DeckIcon" color="primary" :size="32" />
                  <div>
                    <div class="flex items-center gap-2" style="line-height: 1.2">
                      <span class="text-h6 font-bold">
                        我的卡组
                        <span
                          v-if="!authStore.isAuthenticated || !authStore.isOnline"
                          class="text-subtitle-1 font-medium text-medium-emphasis"
                        >
                          （本地卡组）
                        </span>
                      </span>
                      <UiChip
                        v-if="!authStore.isOnline"
                        size="x-small"
                        color="warning"
                        variant="tonal"
                        prepend-icon="i-mdi:cloud-off-outline"
                        class="font-medium rounded-pill"
                      >
                        离线模式
                      </UiChip>
                    </div>
                    <div class="text-caption font-light">管理并搜索您收藏的卡组</div>
                  </div>
                </div>

                <!-- 卡組來源切換 (在線且已登入時提供切換) -->
                <div
                  v-if="authStore.isAuthenticated && authStore.isOnline"
                  class="flex gap-2 items-center sm:grow-0 grow w-full sm:w-auto"
                >
                  <InsetTabs v-model="deckSourceMode" :options="deckSourceOptions">
                    <template #tab-item="{ option }">
                      <UiIcon
                        :icon="
                          option.value === 'cloud' ? 'i-mdi:cloud-outline' : 'i-mdi:folder-outline'
                        "
                        :size="16"
                        class="mr-1"
                      />
                      {{ option.title }}
                    </template>
                  </InsetTabs>
                </div>
              </div>

              <!-- 搜尋與篩選區域 -->
              <div class="flex flex-col gap-2">
                <InsetTabs
                  v-model="selectedGameType"
                  :options="GAME_TYPE_OPTIONS"
                  :color="selectedGameColor"
                  @update:model-value="onGameTypeChange"
                />

                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div class="sm:col-span-7">
                    <UiInput
                      v-model="deckNameSearchTerm"
                      placeholder="搜索卡组名称"
                      variant="solo-filled"
                      rounded="pill"
                      density="comfortable"
                      append-inner-icon="i-mdi:magnify"
                      hide-details
                    />
                  </div>
                  <div class="sm:col-span-5">
                    <UiCombobox
                      v-model="selectedSeries"
                      :items="availableSeriesOptions"
                      item-title="title"
                      item-value="value"
                      placeholder="筛选系列"
                      variant="solo-filled"
                      rounded="pill"
                      density="comfortable"
                      hide-details
                      clearable
                      :menu-class="uiStore.menuClass"
                      @update:model-value="handleSearch"
                    />
                  </div>
                </div>

                <div class="mb-1">
                  <UiCombobox
                    v-model="selectedTags"
                    :items="allAvailableTags"
                    placeholder="筛选标签"
                    multiple
                    chips
                    closable-chips
                    variant="solo-filled"
                    rounded="pill"
                    density="comfortable"
                    hide-details
                    clearable
                    :menu-class="uiStore.menuClass"
                    @update:model-value="handleSearch"
                  />
                </div>
              </div>

              <UiBtn
                v-if="authStore.isOnline"
                block
                variant="flat"
                rounded="pill"
                color="primary"
                prepend-icon="i-mdi:import"
                class="mt-2 h-11"
                @click="showDeckCodeDialog = true"
              >
                通过卡组代码查看
              </UiBtn>
            </div>
          </div>
        </div>

        <!-- Group Header -->
        <div
          v-if="initialLoadingComplete || isLocalMode"
          class="mx-auto w-full md:max-w-[900px] lg:max-w-[1200px] xl:max-w-[1800px]"
        >
          <div class="group-header">
            <div class="flex items-center gap-4 flex-wrap">
              <div class="flex items-center gap-2">
                <UiIcon :icon="DeckIcon" :size="24" />
                <span>{{ currentDeckCount }} / {{ maxDecks === Infinity ? '∞' : maxDecks }}</span>
                <span
                  v-if="maxDecks !== Infinity && currentDeckCount >= maxDecks"
                  class="text-error font-bold"
                >
                  已达上限
                </span>
              </div>

              <div class="flex items-center gap-3 text-caption text-medium-emphasis">
                <div v-for="opt in GAME_TYPE_OPTIONS" :key="opt.value" class="flex items-center">
                  <span class="mr-1">{{ opt.title }}:</span>
                  <span class="font-bold text-high-emphasis">
                    {{ currentGameTypeCounts[opt.value] || 0 }}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div
            v-if="isTouch"
            class="text-caption font-medium ml-3 mt-1 mb-2 flex items-center gap-1"
          >
            <UiIcon icon="i-mdi:gesture-tap-hold" :size="14" />
            <span>提示：长按卡组可开启管理功能</span>
          </div>
        </div>
      </template>

      <template #default="{ item }">
        <DeckCard
          :deck="item.deck"
          :deckKey="item.key"
          :is-editing="item.isEditing"
          :is-touch="isTouch"
          :sm-and-down="smAndDown"
          :all-existing-tags="allAvailableTags"
          :on-delete="handleDeleteDeck"
          :on-save-tags="handleSaveTags"
          :on-upload-cloud="handleUploadCloud"
        />
      </template>

      <template #empty>
        <div
          v-if="(initialLoadingComplete || isLocalMode) && !deckStore.isLoading"
          class="text-center text-medium-emphasis mt-10"
        >
          暂无卡组
        </div>
      </template>
    </VirtualGrid>

    <!-- Code Dialog -->
    <UiDialog v-model="showDeckCodeDialog" max-width="600px">
      <UiCard class="rounded-2lg p-2">
        <div class="px-4 py-3 text-h6 font-medium">输入卡组代码</div>
        <div class="px-4 py-2">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <UiSelect
              v-model="deckCodeSource"
              :items="SOURCE_OPTIONS"
              item-title="title"
              item-value="value"
              label="代码来源"
              variant="outlined"
              density="compact"
              hide-details
            />
            <UiInput
              v-model="deckCode"
              label="卡组代码"
              variant="outlined"
              density="compact"
              hide-details
              autofocus
              @keydown.enter="navigateToSharedDeck"
            />
          </div>
        </div>
        <div class="flex items-center justify-end gap-2 px-5 py-3">
          <UiBtn variant="text" @click="showDeckCodeDialog = false">取消</UiBtn>
          <UiBtn color="primary" variant="tonal" :disabled="!deckCode" @click="navigateToSharedDeck"
            >确定</UiBtn
          >
        </div>
      </UiCard>
    </UiDialog>

    <BackToTopButton :scroll-container="scrollContainer" />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { useDisplay } from '@/composables/useDisplay'
import { useRouter } from 'vue-router'
import { useSeoMeta, useHead } from '@unhead/vue'
import { getWebsiteUrl } from '@/utils/api'
import { useDeckStore } from '@/stores/deck'
import { useAuthStore } from '@/stores/auth'
import { useUIStore } from '@/stores/ui'
import { useSnackbar } from '@/composables/useSnackbar'
import { useDevice } from '@/composables/useDevice'
import { debounceRef } from '@/composables/useDebounceRef'
import { seriesMap, GAME_TYPE_OPTIONS } from '@/maps/series-map'

import DeckIcon from '@/assets/ui/deck.svg'

definePage({
  name: 'Decks',
  meta: { group: 'decks' },
})

const siteUrl = getWebsiteUrl()

useSeoMeta({
  title: '我的卡组 | U-CLIMAX',
  description: '管理与构筑您的个人 Weiβ Schwarz 卡组。',
  robots: 'noindex, nofollow',
  ogTitle: '我的卡组 | U-CLIMAX',
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/decks` }],
})

const SOURCE_OPTIONS = Object.freeze([
  { title: 'U CLIMAX', value: 'uclimax', routeName: 'ShareDeckDetail' },
  { title: 'DeckLog JP', value: 'decklog', routeName: 'DeckLog' },
])

const router = useRouter()
const deckStore = useDeckStore()
const authStore = useAuthStore()
const uiStore = useUIStore()
const { triggerSnackbar } = useSnackbar()
const { smAndUp, smAndDown } = useDisplay()
const { isTouch } = useDevice()

const virtualGridRef = ref(null)
const scrollContainer = computed(() => virtualGridRef.value?.scrollEl || null)

const deckSourceMode = ref(authStore.isAuthenticated && authStore.isOnline ? 'cloud' : 'local')
const isLocalMode = computed(() => deckSourceMode.value === 'local')

const deckSourceOptions = computed(() => [
  { title: `云端卡组 (${deckStore.meta.totalCount || 0})`, value: 'cloud' },
  { title: `本地卡组 (${deckStore.localDecksList.length})`, value: 'local' },
])

// 監聽登入與連線狀態：未登入或離線時自動切換至本地卡組
watch([() => authStore.isAuthenticated, () => authStore.isOnline], ([isAuth, isOnline]) => {
  if (!isAuth || !isOnline) {
    deckSourceMode.value = 'local'
  }
})

const handleDeleteDeck = async (key) => {
  uiStore.setLoading(true)
  try {
    if (key === 'local') {
      deckStore.clearDeck()
    } else if (deckStore.localDecks[key]) {
      deckStore.deleteLocalDeck(key)
    } else {
      await deckStore.deleteDeck(key)
    }
    triggerSnackbar('卡组已删除', 'success')
  } catch (error) {
    triggerSnackbar(error.message || '删除失败', 'error')
    throw error
  } finally {
    uiStore.setLoading(false)
  }
}

const handleUploadCloud = async (key) => {
  if (!authStore.isOnline) {
    triggerSnackbar('网络连接不可用，请检查网络状态', 'warning')
    return
  }
  if (!authStore.isAuthenticated) {
    triggerSnackbar('请先登录后再上传至云端', 'warning')
    return
  }
  uiStore.setLoading(true)
  try {
    await deckStore.uploadLocalDeckToCloud(key)
    triggerSnackbar('卡组已成功同步至云端！', 'success')
  } catch (err) {
    triggerSnackbar(err.message || '上传失败', 'error')
  } finally {
    uiStore.setLoading(false)
  }
}

const handleSaveTags = async (key, tags) => {
  try {
    if (deckStore.localDecks[key]) {
      deckStore.updateLocalDeckTags(key, tags)
    } else {
      await deckStore.updateDeckTags(key, tags)
    }
    triggerSnackbar('标签更新成功！', 'success')
  } catch (error) {
    triggerSnackbar(error.message || '保存失败', 'error')
    throw error
  }
}

if (deckStore.shouldResetView) {
  uiStore.setLoading(true, { mode: 'page' })
  deckStore.decks = []
}

const deckCode = ref('')
const deckNameSearchTerm = debounceRef(
  deckStore.shouldResetView ? '' : deckStore.filters.search,
  300
)
const selectedGameType = ref(
  deckStore.shouldResetView && deckStore.pendingGameType
    ? deckStore.pendingGameType
    : deckStore.filters.gameType
)
const selectedSeries = ref(deckStore.shouldResetView ? null : deckStore.filters.series)
const selectedTags = ref(deckStore.shouldResetView ? [] : deckStore.filters.tags)

const initialLoadingComplete = ref(!deckStore.shouldResetView && deckStore.decks.length > 0)
const showDeckCodeDialog = ref(false)
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)
const selectedGameColor = computed(
  () => GAME_TYPE_OPTIONS.find((o) => o.value === selectedGameType.value)?.color
)

const handleSearch = async () => {
  deckStore.filters.search = deckNameSearchTerm.value
  deckStore.filters.gameType = selectedGameType.value
  deckStore.filters.series = selectedSeries.value
  deckStore.filters.tags = selectedTags.value

  if (deckSourceMode.value === 'cloud' && authStore.isAuthenticated && authStore.isOnline) {
    try {
      await deckStore.fetchDecks()
    } catch (error) {
      triggerSnackbar(error.message || '搜索失败', 'error')
    }
  }

  virtualGridRef.value?.reset()
}

let isResetting = false
let resetTimer = null

// 监听防抖搜索关键词变更并触发卡组筛选
watch(deckNameSearchTerm, () => {
  if (isResetting) return
  handleSearch()
})

const onGameTypeChange = () => {
  deckNameSearchTerm.value = ''
  selectedSeries.value = null
  selectedTags.value = []
  handleSearch()
}

const localDecksSummary = computed(() => {
  const seriesCounts = {}
  const gameTypeCounts = {}
  const tagSet = new Set()

  for (const deck of deckStore.localDecksList) {
    if (deck.seriesId) {
      seriesCounts[deck.seriesId] = (seriesCounts[deck.seriesId] || 0) + 1
    }
    const gt = deck.game_type || 'ws'
    gameTypeCounts[gt] = (gameTypeCounts[gt] || 0) + 1
    if (Array.isArray(deck.tags)) {
      for (let i = 0; i < deck.tags.length; i++) tagSet.add(deck.tags[i])
    }
  }

  return { seriesCounts, gameTypeCounts, tags: Array.from(tagSet) }
})

const allAvailableTags = computed(() =>
  isLocalMode.value ? localDecksSummary.value.tags : deckStore.meta.allTags || []
)

const deckCodeSource = ref('uclimax')

const availableSeriesOptions = computed(() => {
  const counts = isLocalMode.value
    ? localDecksSummary.value.seriesCounts
    : deckStore.meta.seriesCounts || {}
  const options = []

  for (const [seriesId, count] of Object.entries(counts)) {
    const info = seriesMap[seriesId]
    if (info && (!selectedGameType.value || info.game === selectedGameType.value)) {
      options.push({
        title: `${info.name.replace('[cn]', '')} (${count})`,
        value: seriesId,
      })
    }
  }

  return options.sort((a, b) => a.title.localeCompare(b.title))
})

const currentDeckCount = computed(() =>
  isLocalMode.value ? deckStore.localDecksList.length : deckStore.meta.totalCount || 0
)

const currentGameTypeCounts = computed(() =>
  isLocalMode.value ? localDecksSummary.value.gameTypeCounts : deckStore.meta.gameTypeCounts || {}
)

const maxDecks = computed(() => {
  if (isLocalMode.value) return Infinity
  return authStore.userRole === 0 ? 20 : Infinity
})

const navigateToSharedDeck = () => {
  const code = deckCode.value.trim()
  if (!code) return
  const selectedOption = SOURCE_OPTIONS.find((opt) => opt.value === deckCodeSource.value)
  router.push({ name: selectedOption.routeName, params: { key: code } })
  showDeckCodeDialog.value = false
  deckCode.value = ''
}

const localDeck = computed(() => {
  if (deckStore.totalCardCount > 0 && !deckStore.editingDeckKey) {
    const cards = Object.values(deckStore.cardsInDeck)
    return {
      name: '未命名卡组',
      cards: deckStore.cardsInDeck,
      coverCardId: deckStore.coverCardId || (cards.length > 0 ? cards[0].id : null),
      seriesId: deckStore.seriesId,
    }
  }
  return null
})

const displayedDecks = computed(() => {
  const items = []
  if (isLocalMode.value) {
    if (localDeck.value) {
      items.push({ deck: localDeck.value, key: 'local', isEditing: true })
    }
    const gameType = selectedGameType.value
    const searchLower = deckNameSearchTerm.value ? deckNameSearchTerm.value.toLowerCase() : ''
    const series = selectedSeries.value
    const tags = selectedTags.value
    for (const deck of deckStore.localDecksList) {
      if (gameType && deck.game_type !== gameType) continue
      if (searchLower && !deck.name.toLowerCase().includes(searchLower)) continue
      if (series && deck.seriesId !== series) continue
      if (tags.length > 0 && !tags.every((t) => deck.tags?.includes(t))) continue
      items.push({ deck, key: deck.key, isEditing: deck.key === deckStore.editingDeckKey })
    }
    return items
  }

  if (!initialLoadingComplete.value) return items
  if (localDeck.value) {
    items.push({ deck: localDeck.value, key: 'local', isEditing: true })
  }
  for (const deck of deckStore.decks) {
    items.push({ deck, key: deck.key, isEditing: deck.key === deckStore.editingDeckKey })
  }
  return items
})

const resolveDeckGrid = (_containerWidth, viewportWidth) => {
  if (viewportWidth >= 2000) return { cols: 10, gap: 16 }
  if (viewportWidth >= 1680) return { cols: 8, gap: 14 }
  if (viewportWidth >= 1360) return { cols: 7, gap: 14 }
  if (viewportWidth >= 1080) return { cols: 6, gap: 12 }
  if (viewportWidth >= 800) return { cols: 5, gap: 12 }
  if (viewportWidth >= 600) return { cols: 4, gap: 10 }
  if (viewportWidth >= 480) return { cols: 3, gap: 10 }
  return { cols: 3, gap: 8 }
}

const estimateDeckRowHeight = (colWidth) => Math.round(colWidth)

const loadMore = async () => {
  if (isLocalMode.value || !initialLoadingComplete.value || deckStore.isLoading) return
  if (!deckStore.pagination.hasMore) return
  try {
    await deckStore.fetchDecks(true)
  } catch (err) {
    triggerSnackbar(err.message || '加载更多失败', 'error')
  }
}

// 监听卡组来源（云端/本地）切换，按需拉取云端数据并重置滚动位置
watch(deckSourceMode, async (newMode) => {
  if (newMode === 'cloud' && authStore.isAuthenticated && authStore.isOnline) {
    if (deckStore.decks.length === 0) {
      uiStore.setLoading(true, { mode: 'page' })
      try {
        await deckStore.fetchDecksMeta()
        await deckStore.fetchDecks()
      } catch (err) {
        triggerSnackbar(err.message || '加载云端卡组失败', 'error')
      } finally {
        uiStore.setLoading(false, { mode: 'page' })
        initialLoadingComplete.value = true
      }
    }
  }
  virtualGridRef.value?.reset()
})

const resetViewAndFetch = async () => {
  isResetting = true
  deckStore.shouldResetView = false

  deckNameSearchTerm.value = ''
  selectedSeries.value = null
  selectedTags.value = []

  if (deckStore.pendingGameType) {
    selectedGameType.value = deckStore.pendingGameType
    deckStore.pendingGameType = null
  }

  deckStore.filters.search = ''
  deckStore.filters.gameType = selectedGameType.value
  deckStore.filters.series = null
  deckStore.filters.tags = []

  uiStore.setLoading(true, { mode: 'page' })
  try {
    await deckStore.fetchDecksMeta()
    await deckStore.fetchDecks()
    virtualGridRef.value?.reset()
    if (resetTimer) clearTimeout(resetTimer)
    resetTimer = setTimeout(() => {
      isResetting = false
      resetTimer = null
    }, 350)
  } catch (error) {
    triggerSnackbar(error.message || '加载卡组失败', 'error')
    isResetting = false
  } finally {
    uiStore.setLoading(false, { mode: 'page' })
    initialLoadingComplete.value = true
  }
}

// 监听外部触发的视图重置标记
watch(
  () => deckStore.shouldResetView,
  (val) => {
    if (val) {
      initialLoadingComplete.value = false
      deckStore.decks = []
      resetViewAndFetch()
    }
  }
)

onMounted(async () => {
  const canFetchCloud = authStore.isAuthenticated && authStore.isOnline
  if (deckSourceMode.value === 'cloud' && canFetchCloud) {
    if (deckStore.shouldResetView) {
      await resetViewAndFetch()
    } else {
      const hasExistingDecks = deckStore.decks.length > 0
      if (!hasExistingDecks) {
        uiStore.setLoading(true, { mode: 'page' })
      }
      try {
        await deckStore.fetchDecksMeta()
        if (!hasExistingDecks) {
          await deckStore.fetchDecks()
        }
      } catch (error) {
        triggerSnackbar(error.message, 'error')
      } finally {
        if (!hasExistingDecks) {
          uiStore.setLoading(false, { mode: 'page' })
          initialLoadingComplete.value = true
        }
      }
    }
  } else {
    deckSourceMode.value = 'local'
    initialLoadingComplete.value = true
  }
})

onUnmounted(() => {
  if (resetTimer) clearTimeout(resetTimer)
  uiStore.setLoading(false, { mode: 'page' })
})
</script>

<style scoped>
.search-container {
  width: 100%;
  max-width: 600px;
  padding: 16px;
}

.group-header {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  background-color: rgba(var(--ui-surface), 0.7);
  backdrop-filter: blur(4px) saturate(180%);
  -webkit-backdrop-filter: blur(4px) saturate(180%);
  padding: 4px 12px;
  border-radius: 16px;
  margin-bottom: 4px;
  margin-top: 12px;
  margin-left: 12px;
  border: 1px solid rgba(var(--ui-border-color), var(--ui-border-opacity));
  color: rgb(var(--ui-on-surface));
  font-size: 0.875rem;
}

:deep(.deck-grid-wrap) {
  padding: 4px 8px;
}

@media (min-width: 480px) {
  :deep(.deck-grid-wrap) {
    padding: 6px 10px;
  }
}

@media (min-width: 600px) {
  :deep(.deck-grid-wrap) {
    padding: 8px 12px 12px;
  }
}
</style>
