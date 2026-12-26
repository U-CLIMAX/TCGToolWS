<template>
  <div class="h-full relative">
    <!-- Progressive Header Blur -->
    <Transition name="ui-fade">
      <div
        v-if="embedded"
        class="header-progressive-blur"
        :class="{ 'rounded-3md': smAndUp }"
        :style="{
          '--header-height': `${headerOffsetHeight}px`,
        }"
      ></div>
    </Transition>

    <div class="h-full w-full">
      <div
        class="flex flex-col h-full overflow-hidden"
        :class="{ 'gallery-content--hidden': isTauri && !smAndUp && isModalVisible }"
      >
        <div
          ref="headerRef"
          class="overlay-header py-1"
          :class="smAndUp ? 'mt-4 px-4' : 'mt-0 px-0'"
        >
          <div class="overlay-header-content">
            <!-- 左側 -->
            <div
              class="header-left"
              :class="{
                'glass-header': uiStore.backgroundImage && smAndUp && !embedded,
                'bg-surface': !uiStore.backgroundImage && smAndUp && !embedded,
                'elevation-0': !smAndUp || embedded,
              }"
            >
              <template v-if="embedded">
                <UiBtn
                  icon="i-mdi:content-save-outline"
                  color="primary"
                  :variant="smAndUp || isGallery ? 'text' : 'elevated'"
                  :density="smAndUp ? 'compact' : 'default'"
                  :disabled="!deck"
                  @click="openSaveDialog"
                />
                <UiBtn
                  v-tooltip:bottom="{ text: '复制卡组代码', disabled: isTouch }"
                  icon="i-mdi:link-variant"
                  :variant="smAndUp || isGallery ? 'text' : 'elevated'"
                  :density="smAndUp ? 'compact' : 'default'"
                  :disabled="!deck || !deckKey"
                  @click="handleCopyDeckKey"
                />
              </template>
              <template v-else-if="smAndUp">
                <UiBtn
                  v-tooltip:bottom="{ text: '储存卡组', disabled: isTouch }"
                  icon="i-mdi:content-save-outline"
                  variant="text"
                  density="compact"
                  :disabled="!deck"
                  @click="openSaveDialog"
                />
                <UiBtn
                  v-tooltip:bottom="{ text: '汇出卡组', disabled: isTouch }"
                  icon="i-mdi:export-variant"
                  variant="text"
                  density="compact"
                  :disabled="!deck"
                  @click="openExportDialog"
                />
                <UiBtn
                  v-tooltip:bottom="{ text: '复制分享链接', disabled: isTouch }"
                  icon="i-mdi:link"
                  variant="text"
                  density="compact"
                  :disabled="!deck || !deckKey"
                  @click="handleShareCard"
                />
                <UiBtn
                  v-tooltip:bottom="{ text: '复制卡组代码', disabled: isTouch }"
                  icon="i-mdi:link-variant"
                  variant="text"
                  density="compact"
                  :disabled="!deck || !deckKey"
                  @click="handleCopyDeckKey"
                />
                <UiBtn
                  v-if="userRole !== 0"
                  v-tooltip:bottom="{ text: '起手模拟', disabled: isTouch }"
                  icon="i-mdi:dice-multiple"
                  variant="text"
                  density="compact"
                  :disabled="!deck"
                  @click="isSimulatorDialogVisible = true"
                />
              </template>
              <template v-else>
                <UiBtn
                  icon="i-mdi:dots-vertical"
                  variant="elevated"
                  @click="showMoreActionsBottomSheet = true"
                />
              </template>
            </div>

            <!-- 中間 -->
            <div class="header-center flex items-center">
              <UiTooltip v-if="deck" :text="deckTitle" location="bottom" open-on-click>
                <template #activator="{ props }">
                  <h1 v-bind="props" class="text-h6 sm:text-h5 truncate">
                    {{ deckTitle }}
                  </h1>
                </template>
              </UiTooltip>
              <h1 v-else class="text-h6 sm:text-h5 truncate">N/A</h1>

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

            <!-- 右側 -->
            <div
              class="header-right"
              :class="{
                'glass-header': uiStore.backgroundImage && smAndUp && !embedded,
                'bg-surface': !uiStore.backgroundImage && smAndUp && !embedded,
                'elevation-0': !smAndUp || embedded,
              }"
            >
              <template v-if="embedded">
                <UiBtn
                  v-tooltip:bottom="{ text: '前往分享页面', disabled: isTouch }"
                  icon="i-mdi:open-in-new"
                  variant="text"
                  density="compact"
                  :to="deckKey ? { name: 'ShareDeckDetail', params: { key: deckKey } } : undefined"
                  :disabled="!deckKey"
                />
              </template>
              <template v-else-if="smAndUp">
                <div class="w-30">
                  <UiSelect
                    v-model="groupBy"
                    :items="groupByOptions"
                    placeholder="分类"
                    density="compact"
                    variant="outlined"
                    rounded="pill"
                    hide-details
                    :disabled="!deck"
                    :menu-class="uiStore.menuClass"
                  />
                </div>
              </template>
              <template v-else>
                <UiBtn
                  icon="i-mdi:format-list-bulleted-type"
                  :variant="smAndUp ? 'text' : 'elevated'"
                  :size="smAndUp ? 'small' : 'default'"
                  @click="showBottomSheet = true"
                />
              </template>
            </div>
          </div>
        </div>

        <div
          class="h-full overflow-y-auto themed-scrollbar relative"
          :class="{
            'bg-surface': embedded && !uiStore.backgroundImage,
            'gallery-content--hidden': isTauri && !smAndUp && isModalVisible,
          }"
          :style="{
            'paddingTop': `${headerOffsetHeight}px`,
            '--sb-margin-top': `${headerOffsetHeight - 18}px`,
          }"
        >
          <div v-if="deck?.article_link && embedded" class="flex justify-center px-4 pt-1 pb-2">
            <UiBtn
              color="primary"
              variant="tonal"
              rounded="pill"
              size="small"
              class="font-medium"
              prepend-icon="i-mdi:newspaper-variant-outline"
              @click="copyArticleLink(deck.article_link)"
            >
              复制文章 / 视频链接
            </UiBtn>
          </div>

          <DeckCardList
            :display-grouped-cards="groupedCards"
            :stats-grouped-cards="groupedCards"
            :group-by="groupBy"
            :selected-card="selectedCardData"
            :selected-card-price="selectedCardPrice"
            :price-update-times="selectedCardPriceUpdateTimes"
            :is-modal-visible="isModalVisible"
            :selected-card-index="selectedCardIndex"
            :total-cards="deckCards.length"
            :deck-key="deckKey"
            :rating-avg="deck?.rating_avg || 0"
            :rating-count="deck?.rating_count || 0"
            :rating-breakdown="deck?.rating_breakdown || [0, 0, 0, 0, 0]"
            :embed="embedded"
            @card-click="handleCardClick"
            @update:isModalVisible="isModalVisible = $event"
            @show-new-card="handleShowNewCard"
            @prev-card="onPrevCard"
            @next-card="onNextCard"
          />
        </div>
      </div>
    </div>

    <!-- Auth Alert Dialog -->
    <AuthAlertDialog v-model="isAuthAlertOpen" />

    <!-- Save Deck Dialog -->
    <UiDialog
      v-model="isSaveDialogOpen"
      :fullscreen="!smAndUp"
      max-width="500px"
      @update:model-value="(val) => !val && closeSaveDialog()"
    >
      <UiCard
        class="flex flex-col p-2"
        :class="smAndUp ? 'rounded-2lg max-h-[85vh]' : 'h-full rounded-none'"
      >
        <div class="px-4 py-3 text-h6 font-medium">储存卡组</div>

        <div class="px-4 py-2 flex flex-col flex-1 min-h-0 overflow-hidden">
          <UiInput
            v-model="deckName"
            label="卡组名称"
            :counter="20"
            :maxlength="20"
            variant="outlined"
            density="compact"
            hide-details="auto"
            class="mb-2 shrink-0"
          />

          <UiCombobox
            v-model="deckTags"
            :items="allExistingTags"
            label="卡组标签"
            multiple
            chips
            closable-chips
            creatable
            variant="outlined"
            density="compact"
            :rules="[
              (v) => !v || v.length <= 2 || '最多只能选择 2 个标签',
              (v) => !v || v.every((tag) => tag.length <= 5) || '每个标签最多 5 个字',
            ]"
            hide-details="auto"
            class="mb-4 shrink-0"
            placeholder="添加标签 (按回车新建)"
            menu-class="themed-scrollbar scrollbar-gutter-auto"
          />

          <p class="text-subtitle-1 mb-2 shrink-0">选择封面</p>

          <div class="overflow-y-auto p-2 rounded themed-scrollbar flex-1 min-h-0 bg-default">
            <div class="grid grid-cols-3 lg:grid-cols-4 gap-2">
              <div v-for="card in Object.values(cards)" :key="card.id">
                <div
                  class="cover-card-container"
                  @click="selectedCoverCardId = { id: card.id, cardIdPrefix: card.cardIdPrefix }"
                >
                  <CardImage
                    :card="card"
                    rounded="lg"
                    class="preload-img"
                    :class="{
                      'selected-cover': selectedCoverCardId?.id === card.id,
                      'clickable': true,
                    }"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2 px-4 py-3 shrink-0">
          <UiBtn variant="text" text="取消" @click="isSaveDialogOpen = false" />
          <UiBtn
            color="primary"
            variant="tonal"
            text="确定"
            :disabled="
              !deckName.trim() ||
              !selectedCoverCardId ||
              (deckTags && (deckTags.length > 2 || deckTags.some((tag) => tag.length > 5)))
            "
            @click="handleSaveClick"
          />
        </div>
      </UiCard>
    </UiDialog>

    <UiBottomSheet v-model="showBottomSheet">
      <UiList :class="{ 'glass-sheet': hasBackgroundImage }" class="rounded-t-xl pb-4">
        <div class="px-4 py-2 text-caption font-semibold text-medium-emphasis">分类</div>
        <UiListItem
          v-for="option in groupByOptions"
          :key="option.value"
          :title="option.title"
          :active="groupBy === option.value"
          @click="selectGroupBy(option.value)"
        />
      </UiList>
    </UiBottomSheet>

    <UiBottomSheet v-model="showMoreActionsBottomSheet">
      <UiList :class="{ 'glass-sheet': hasBackgroundImage }" class="rounded-t-xl pb-4">
        <div class="px-4 py-2 text-caption font-semibold text-medium-emphasis">更多操作</div>
        <UiListItem
          title="储存卡组"
          prepend-icon="i-mdi:content-save-outline"
          :disabled="!deck"
          @click="handleSaveFromBottomSheet"
        />
        <UiListItem
          v-if="userRole !== 0"
          title="起手模拟"
          prepend-icon="i-mdi:dice-multiple"
          :disabled="!deck"
          @click="handleSimulatorFromBottomSheet"
        />
        <UiListItem
          title="复制分享链接"
          prepend-icon="i-mdi:link"
          :disabled="!deck || !deckKey"
          @click="handleShareFromBottomSheet"
        />
        <UiListItem
          title="复制卡组代码"
          prepend-icon="i-mdi:link-variant"
          :disabled="!deck || !deckKey"
          @click="handleCopyDeckKeyFromBottomSheet"
        />
        <UiListItem
          title="汇出卡组"
          prepend-icon="i-mdi:export-variant"
          :disabled="!deck"
          @click="handleExportFromBottomSheet"
        />
      </UiList>
    </UiBottomSheet>

    <DeckExportDialog
      v-model="exportDialog"
      :cards="deckCards"
      :deck-name="effectiveDeckName"
      :generated-image-result="generatedImageResult"
      @generate-image="handleGenerateDeckImage"
      @download-pdf="handleDownloadDeckPDF"
    />

    <DeckSimulatorDialog
      v-model="isSimulatorDialogVisible"
      :cards="deckCards"
      :deck-name="effectiveDeckName"
    />

    <!-- Save Location Choice Dialog -->
    <UiDialog v-model="isSaveLocationDialogOpen" max-width="360" persistent>
      <UiCard class="rounded-2lg p-3">
        <div class="text-subtitle-1 font-bold flex items-center gap-2 px-3 py-2">
          <UiIcon icon="i-mdi:content-save-outline" color="primary" :size="20" />
          选择保存位置
        </div>
        <div class="text-body-2 text-medium-emphasis px-3 pt-1 pb-3">
          请选择将此卡组保存至云端还是本地设备：
          <div v-if="!canSaveToCloud" class="text-caption text-warning flex items-center mt-2">
            <UiIcon icon="i-mdi:alert-circle-outline" :size="14" class="mr-1" />
            <span>{{
              !authStore.isOnline ? '离线模式下仅支持保存到本地' : '未登录状态下仅支持保存到本地'
            }}</span>
          </div>
        </div>
        <div class="flex flex-col gap-2 px-3 pb-2">
          <UiBtn
            block
            color="primary"
            variant="flat"
            prepend-icon="i-mdi:cloud-outline"
            :disabled="!canSaveToCloud"
            @click="confirmSaveWithTarget('cloud')"
          >
            保存至云端
          </UiBtn>
          <UiBtn
            block
            variant="tonal"
            prepend-icon="i-mdi:folder-outline"
            @click="confirmSaveWithTarget('local')"
          >
            保存至本地
          </UiBtn>
          <UiBtn
            block
            variant="text"
            size="small"
            class="text-medium-emphasis"
            @click="isSaveLocationDialogOpen = false"
          >
            取消
          </UiBtn>
        </div>
      </UiCard>
    </UiDialog>
  </div>
</template>

<script setup>
import { computed, ref, onUnmounted, onMounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from '@/composables/useDisplay'
import { storeToRefs } from 'pinia'
import { useDeckGrouping } from '@/composables/useDeckGrouping'
import { getCardSeriesId } from '@/utils/card'
import { useAuthStore } from '@/stores/auth'
import { useUIStore } from '@/stores/ui'
import { usePriceStore } from '@/stores/price'
import { useDeckExport } from '@/composables/useDeckExport'
import { useDevice } from '@/composables/useDevice'
import { useSnackbar } from '@/composables/useSnackbar'
import { useCardNavigation } from '@/composables/useCardNavigation.js'
import { useDeckStore } from '@/stores/deck'
import { isTauri } from '@/utils/isTauri'

const props = defineProps({
  deck: {
    type: Object,
    default: null,
  },
  cards: {
    type: Object,
    default: () => ({}),
  },
  deckTitle: {
    type: String,
    default: '',
  },
  embedded: {
    type: Boolean,
    default: false,
  },
  deckKey: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['save', 'close'])

const route = useRoute()
const { smAndUp } = useDisplay()
const authStore = useAuthStore()
const { userRole } = storeToRefs(authStore)
const uiStore = useUIStore()
const priceStore = usePriceStore()
const { isTouch } = useDevice()
const { triggerSnackbar } = useSnackbar()

const {
  exportDialog,
  generatedImageResult,
  handleShareCard: baseHandleShareCard,
  handleCopyDeckKey: baseHandleCopyDeckKey,
  openExportDialog: baseOpenExportDialog,
  handleGenerateDeckImage: baseHandleGenerateDeckImage,
  handleDownloadDeckPDF: baseHandleDownloadDeckPDF,
  copyArticleLink,
} = useDeckExport()

const isGallery = computed(() => route.name === 'DecksGallery' || route.path.startsWith('/gallery'))
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)

// Auth Alert Dialog State
const isAuthAlertOpen = ref(false)

// Save Deck Dialog State
const deckStore = useDeckStore()
const isSaveDialogOpen = ref(false)
const isSaveLocationDialogOpen = ref(false)
const isSimulatorDialogVisible = ref(false)
const showMoreActionsBottomSheet = ref(false)

const deckName = ref('')
const deckTags = ref([])
const selectedCoverCardId = ref(null)
const canSaveToCloud = computed(() => authStore.isAuthenticated && authStore.isOnline)

const allExistingTags = computed(() => deckStore.meta.allTags || [])

const effectiveDeckName = computed(
  () => props.deck?.deck_name || props.deck?.name || props.deck?.title || props.deckTitle || '卡组'
)

const openSaveDialog = () => {
  if (props.deck) {
    if (
      (!deckStore.meta.allTags || deckStore.meta.allTags.length === 0) &&
      authStore.isAuthenticated
    ) {
      deckStore.fetchDecksMeta().catch((e) => console.error('背景加载卡组元数据失败:', e))
    }
    // 預設名稱與封面
    deckName.value = props.deckTitle.slice(0, 20) || ''
    deckTags.value = props.deck.tags ? [...props.deck.tags] : []
    const coverCard = Object.values(props.cards)[0]
    selectedCoverCardId.value = props.deck.cover_cards_id || {
      id: coverCard?.id,
      cardIdPrefix: coverCard?.cardIdPrefix,
    }
    isSaveDialogOpen.value = true
  }
}

const closeSaveDialog = () => {
  isSaveDialogOpen.value = false
  isSaveLocationDialogOpen.value = false
}

const handleSaveClick = () => {
  isSaveLocationDialogOpen.value = true
}

const confirmSaveWithTarget = (target) => {
  emit('save', {
    name: deckName.value,
    coverCardId: selectedCoverCardId.value,
    tags: [...deckTags.value],
    saveTarget: target,
    closeDialog: () => {
      isSaveLocationDialogOpen.value = false
      isSaveDialogOpen.value = false
    },
  })
}

// Group By Logic
const groupBy = ref('level')
const groupByOptions = [
  { title: '等级', value: 'level' },
  { title: '颜色', value: 'color' },
  { title: '种类', value: 'type' },
  { title: '产品', value: 'product_name' },
  { title: '费用', value: 'cost' },
]

const deckCards = computed(() =>
  Object.values(props.cards).map((card) => ({
    ...card,
    baseId: card.baseId || (card.id ? card.id.replace(/\D+$/, '') : ''),
  }))
)
const { groupedCards } = useDeckGrouping(deckCards, groupBy)

const flattenedDisplayCards = computed(() => {
  const cardGroups = Array.from(groupedCards.value.values())
  return cardGroups.flat()
})

const selectGroupBy = (value) => {
  groupBy.value = value
  showBottomSheet.value = false
}

const handleShareCard = () => baseHandleShareCard(props.deckKey, false)
const handleCopyDeckKey = () => baseHandleCopyDeckKey(props.deckKey, false)

const openExportDialog = () => baseOpenExportDialog(props.deck)

const handleGenerateDeckImage = (options) => {
  const mode = typeof options === 'string' ? options : options?.mode || 'u_climax'
  const includeQrCode = typeof options === 'object' ? (options?.includeQrCode ?? true) : true
  const isLocal =
    isGallery.value ||
    !props.deckKey ||
    props.deckKey === 'local' ||
    !!deckStore.localDecks[props.deckKey]

  baseHandleGenerateDeckImage({
    cards: deckCards.value,
    deckName: effectiveDeckName.value,
    deckKey: props.deckKey,
    isLocal,
    mode,
    includeQrCode,
  })
}

const handleDownloadDeckPDF = (language) =>
  baseHandleDownloadDeckPDF(deckCards.value, effectiveDeckName.value, language)

const handleSaveFromBottomSheet = () => {
  showMoreActionsBottomSheet.value = false
  openSaveDialog()
}

const handleSimulatorFromBottomSheet = () => {
  showMoreActionsBottomSheet.value = false
  isSimulatorDialogVisible.value = true
}

const handleExportFromBottomSheet = () => {
  showMoreActionsBottomSheet.value = false
  openExportDialog()
}

const handleShareFromBottomSheet = () => {
  showMoreActionsBottomSheet.value = false
  handleShareCard()
}

const handleCopyDeckKeyFromBottomSheet = () => {
  showMoreActionsBottomSheet.value = false
  handleCopyDeckKey()
}

// Header Height Calculation
const headerRef = ref(null)
const headerOffsetHeight = ref(0)
let observer = null

const initializePrices = async () => {
  if (route.name === 'DecksGallery') return
  const seriesIds = new Set()
  const cardsToProcess = Object.values(props.cards)

  if (cardsToProcess.length > 0) {
    cardsToProcess.forEach((c) => {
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
  if (headerRef.value) {
    observer = new ResizeObserver(([entry]) => {
      if (entry?.target) {
        headerOffsetHeight.value = entry.target.offsetHeight + 18
      }
    })
    observer.observe(headerRef.value)
  }
})

// 監聽卡片數量變化，確保異步加載後能初始化價格
watch(
  () => Object.keys(props.cards).length,
  (newLength) => {
    if (newLength > 0) {
      initializePrices()
    }
  }
)

onUnmounted(() => {
  if (observer) {
    observer.disconnect()
  }
  if (generatedImageResult.value?.src) {
    URL.revokeObjectURL(generatedImageResult.value.src)
  }
})

// Card Navigation & Details Modal
const isModalVisible = defineModel('isModalVisible', { default: false })
const selectedCardData = ref(null)
const selectedCardPrice = ref(null)
const selectedCardPriceUpdateTimes = ref(null)

const { selectedCardIndex, getPrevCard, getNextCard } = useCardNavigation(
  flattenedDisplayCards,
  selectedCardData
)

const onPrevCard = () => {
  const prevCard = getPrevCard()
  if (prevCard) {
    handleShowNewCard({ card: prevCard })
  }
}

const onNextCard = () => {
  const nextCard = getNextCard()
  if (nextCard) {
    handleShowNewCard({ card: nextCard })
  }
}

const getPriceUpdateTimes = (card) => {
  const infos = getCardSeriesId(card.cardIdPrefix)
  if (!infos || infos.length === 0) return null

  for (const info of infos) {
    const price = priceStore.getPrice(info.id, card.id)
    if (price) {
      const times = priceStore.getPriceUpdateTime(info.id)
      return times
    }
  }
  return null
}

/**
 * 响应卡组内卡牌点击或弹窗内卡片跳转，同步设置当前卡牌与价格并唤起详情弹窗。
 * 关联卡与平行卡数据由 CardDetailDialog 在进场动效结束后自主异步获取。
 *
 * @param {object|{card: object, price?: number|string}} cardPayload - 包含卡牌数据或包装对象的载荷
 */
const handleShowNewCard = (cardPayload) => {
  try {
    const card = cardPayload.card || cardPayload
    if (!card) return

    // Set price for the main card
    if (cardPayload.price !== undefined) {
      selectedCardPrice.value = cardPayload.price
    } else {
      const infos = getCardSeriesId(card.cardIdPrefix)
      let p = null
      for (const info of infos) {
        const foundPrice = priceStore.getPrice(info.id, card.id)
        if (foundPrice) {
          p = foundPrice
          break
        }
      }
      selectedCardPrice.value = p ? p.toLocaleString() : null
    }

    selectedCardPriceUpdateTimes.value = getPriceUpdateTimes(card)
    selectedCardData.value = card

    if (isModalVisible.value) return

    nextTick(() => {
      isModalVisible.value = true
    })
  } catch (error) {
    console.error('Error handling show new card:', error)
  }
}

/**
 * 响应卡牌列表中单个卡牌项的点击事件。
 *
 * @param {object} item - 被点击的卡牌对象
 */
const handleCardClick = (item) => {
  handleShowNewCard({ card: item })
}

const showBottomSheet = ref(false)
</script>

<style scoped>
.header-progressive-blur {
  position: absolute !important;
}

.cover-card-container .clickable {
  cursor: pointer;
  border: 2px solid transparent;
  transition:
    border-color 0.2s ease-in-out,
    box-shadow 0.2s ease-in-out;
}

.cover-card-container .selected-cover {
  border-color: rgb(216, 102, 102);
  box-shadow: 0 0 10px 3px rgba(223, 137, 137, 0.6);
}
</style>
