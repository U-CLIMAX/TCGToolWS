<template>
  <div class="h-100" style="position: relative">
    <!-- Progressive Header Blur -->
    <transition name="fade">
      <div
        v-if="embedded"
        class="header-progressive-blur rounded-3md"
        :style="{
          '--header-height': `${headerOffsetHeight}px`,
        }"
      ></div>
    </transition>

    <v-container fluid class="h-100 pa-0">
      <div
        class="d-flex flex-column h-100 overflow-hidden"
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
                <v-btn
                  icon
                  color="primary"
                  :variant="smAndUp || isGallery ? 'text' : 'elevated'"
                  :density="smAndUp ? 'compact' : 'default'"
                  @click="openSaveDialog"
                  :disabled="!deck"
                >
                  <v-icon size="24" icon="i-mdi:content-save-outline" />
                </v-btn>
                <v-btn
                  icon
                  :variant="smAndUp || isGallery ? 'text' : 'elevated'"
                  :density="smAndUp ? 'compact' : 'default'"
                  :disabled="!deck || !deckKey"
                  @click="handleCopyDeckKey"
                  v-tooltip:bottom="{ text: '复制卡组代码', disabled: isTouch }"
                >
                  <v-icon size="24" icon="i-mdi:link-variant" />
                </v-btn>
              </template>
              <template v-else-if="smAndUp">
                <v-btn
                  icon="i-mdi:content-save-outline"
                  variant="text"
                  density="compact"
                  :disabled="!deck"
                  @click="openSaveDialog"
                  v-tooltip:bottom="{ text: '储存卡组', disabled: isTouch }"
                ></v-btn>
                <v-btn
                  icon="i-mdi:export-variant"
                  variant="text"
                  density="compact"
                  :disabled="!deck"
                  @click="openExportDialog"
                  v-tooltip:bottom="{ text: '汇出卡组', disabled: isTouch }"
                ></v-btn>
                <v-btn
                  icon="i-mdi:link"
                  variant="text"
                  density="compact"
                  :disabled="!deck || !deckKey"
                  @click="handleShareCard"
                  v-tooltip:bottom="{ text: '复制分享链接', disabled: isTouch }"
                ></v-btn>
                <v-btn
                  icon="i-mdi:link-variant"
                  variant="text"
                  density="compact"
                  :disabled="!deck || !deckKey"
                  @click="handleCopyDeckKey"
                  v-tooltip:bottom="{ text: '复制卡组代码', disabled: isTouch }"
                ></v-btn>
                <v-btn
                  v-if="userRole !== 0"
                  icon="i-mdi:dice-multiple"
                  variant="text"
                  density="compact"
                  :disabled="!deck"
                  @click="isSimulatorDialogVisible = true"
                  v-tooltip:bottom="{ text: '起手模拟', disabled: isTouch }"
                ></v-btn>
              </template>
              <template v-else>
                <v-btn icon elevation="1" @click="showMoreActionsBottomSheet = true">
                  <v-icon size="24" icon="i-mdi:dots-vertical" />
                </v-btn>
              </template>
            </div>

            <!-- 中間 -->
            <div class="header-center d-flex align-center">
              <h1 v-if="deck" class="text-h6 text-sm-h5 text-truncate">
                {{ deckTitle }}
                <v-tooltip activator="parent" location="bottom" open-on-click>
                  {{ deckTitle }}
                </v-tooltip>
              </h1>
              <h1 v-else class="text-h6 text-sm-h5 text-truncate">N/A</h1>

              <v-fade-transition>
                <div v-if="priceStore.isLoading" class="ml-2 d-flex align-center flex-shrink-0">
                  <v-progress-circular
                    indeterminate
                    :size="smAndUp ? 18 : 14"
                    :width="2"
                    color="primary"
                  ></v-progress-circular>
                  <span v-if="smAndUp" class="text-caption ml-1 text-medium-emphasis">
                    价格加载中
                  </span>
                </div>
              </v-fade-transition>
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
                <v-btn
                  icon
                  variant="text"
                  density="compact"
                  :to="deckKey ? { name: 'ShareDeckDetail', params: { key: deckKey } } : undefined"
                  :disabled="!deckKey"
                  v-tooltip:bottom="{ text: '前往分享页面', disabled: isTouch }"
                >
                  <v-icon size="24" icon="i-mdi:open-in-new" />
                </v-btn>
              </template>
              <template v-else-if="smAndUp">
                <div style="width: 120px" class="header-select">
                  <v-select
                    v-model="groupBy"
                    :items="groupByOptions"
                    label="分类"
                    density="compact"
                    variant="outlined"
                    rounded="pill"
                    hide-details
                    :disabled="!deck"
                    :menu-props="uiStore.menuProps"
                  ></v-select>
                </div>
              </template>
              <template v-else>
                <v-btn
                  icon
                  :variant="smAndUp ? 'text' : 'elevated'"
                  :density="smAndUp ? 'compact' : 'default'"
                  @click="showBottomSheet = true"
                >
                  <v-icon size="24" icon="i-mdi:format-list-bulleted-type" />
                </v-btn>
              </template>
            </div>
          </div>
        </div>

        <div
          class="h-100 overflow-y-auto themed-scrollbar"
          :class="{ 'gallery-content--hidden': isTauri && !smAndUp && isModalVisible }"
          :style="{
            'paddingTop': `${headerOffsetHeight}px`,
            '--sb-margin-top': `${headerOffsetHeight - 18}px`,
          }"
          style="position: relative"
        >
          <div v-if="deck?.article_link && embedded" class="d-flex justify-center px-4 pt-1 pb-2">
            <v-btn
              color="primary"
              variant="tonal"
              rounded="pill"
              size="small"
              class="font-weight-medium text-none"
              prepend-icon="i-mdi:newspaper-variant-outline"
              @click="copyArticleLink(deck.article_link)"
            >
              复制文章 / 视频链接
            </v-btn>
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
    </v-container>

    <!-- Auth Alert Dialog -->
    <AuthAlertDialog v-model="isAuthAlertOpen" />

    <!-- Save Deck Dialog -->
    <v-dialog
      v-model="isSaveDialogOpen"
      :fullscreen="!smAndUp"
      max-width="500px"
      @update:model-value="closeSaveDialog"
    >
      <v-card class="d-flex flex-column pa-2" :class="{ 'rounded-2lg': smAndUp }" max-height="85vh">
        <v-card-title>储存卡组</v-card-title>

        <v-card-text class="d-flex flex-column flex-grow-1 overflow-hidden">
          <v-text-field
            v-model="deckName"
            label="卡组名称"
            :counter="10"
            maxlength="20"
            variant="outlined"
            density="compact"
            hide-details="auto"
            class="mb-2 flex-grow-0"
          ></v-text-field>

          <v-combobox
            v-model="deckTags"
            :items="allExistingTags"
            label="卡组标签"
            multiple
            chips
            closable-chips
            variant="outlined"
            density="compact"
            :rules="[
              (v) => !v || v.length <= 2 || '最多只能选择 2 个标签',
              (v) => !v || v.every((tag) => tag.length <= 5) || '每个标签最多 5 个字',
            ]"
            hide-details="auto"
            class="mb-4 flex-grow-0"
            placeholder="添加标签 (按回车新建)"
            :menu-props="{ contentClass: 'themed-scrollbar scrollbar-gutter-auto' }"
          ></v-combobox>

          <p class="text-subtitle-1 mb-2 flex-grow-0">选择封面</p>

          <v-sheet
            class="overflow-y-auto pa-2 rounded themed-scrollbar flex-grow-1"
            color="default"
            style="min-height: 0"
          >
            <v-row dense>
              <v-col v-for="card in Object.values(cards)" :key="card.id" cols="4" lg="3">
                <div
                  class="cover-card-container"
                  @click="selectedCoverCardId = { id: card.id, cardIdPrefix: card.cardIdPrefix }"
                >
                  <CardImage
                    :card="card"
                    rounded="lg"
                    class="preload-img"
                    :class="{
                      'selected-cover': selectedCoverCardId.id === card.id,
                      'clickable': true,
                    }"
                  />
                </div>
              </v-col>
            </v-row>
          </v-sheet>
        </v-card-text>

        <v-card-actions class="flex-grow-0 mx-4">
          <v-btn text="取消" @click="isSaveDialogOpen = false"></v-btn>
          <v-btn
            color="primary"
            variant="tonal"
            text="确定"
            @click="handleSaveClick"
            :disabled="
              !deckName.trim() ||
              !selectedCoverCardId ||
              (deckTags && (deckTags.length > 2 || deckTags.some((tag) => tag.length > 5)))
            "
          >
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-bottom-sheet v-model="showBottomSheet">
      <v-list :class="{ 'glass-sheet': hasBackgroundImage }" rounded="t-xl">
        <v-list-subheader>分类</v-list-subheader>
        <v-list-item
          v-for="option in groupByOptions"
          :key="option.value"
          :value="option.value"
          :active="groupBy === option.value"
          @click="selectGroupBy(option.value)"
        >
          <v-list-item-title>{{ option.title }}</v-list-item-title>
        </v-list-item>
      </v-list>
    </v-bottom-sheet>

    <v-bottom-sheet v-model="showMoreActionsBottomSheet">
      <v-list :class="{ 'glass-sheet': hasBackgroundImage }" rounded="t-xl">
        <v-list-subheader>更多操作</v-list-subheader>
        <v-list-item :disabled="!deck" @click="handleSaveFromBottomSheet">
          <template #prepend>
            <v-icon icon="i-mdi:content-save-outline" />
          </template>
          <v-list-item-title>储存卡组</v-list-item-title>
        </v-list-item>
        <v-list-item
          v-if="userRole !== 0"
          :disabled="!deck"
          @click="handleSimulatorFromBottomSheet"
        >
          <template #prepend>
            <v-icon icon="i-mdi:dice-multiple" />
          </template>
          <v-list-item-title>起手模拟</v-list-item-title>
        </v-list-item>
        <v-list-item :disabled="!deck || !deckKey" @click="handleShareFromBottomSheet">
          <template #prepend>
            <v-icon icon="i-mdi:link" />
          </template>
          <v-list-item-title>复制分享链接</v-list-item-title>
        </v-list-item>
        <v-list-item :disabled="!deck || !deckKey" @click="handleCopyDeckKeyFromBottomSheet">
          <template #prepend>
            <v-icon icon="i-mdi:link-variant" />
          </template>
          <v-list-item-title>复制卡组代码</v-list-item-title>
        </v-list-item>
        <v-list-item :disabled="!deck" @click="handleExportFromBottomSheet">
          <template #prepend>
            <v-icon icon="i-mdi:export-variant" />
          </template>
          <v-list-item-title>汇出卡组</v-list-item-title>
        </v-list-item>
      </v-list>
    </v-bottom-sheet>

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
    <v-dialog v-model="isSaveLocationDialogOpen" max-width="360" persistent>
      <v-card class="rounded-2lg pa-3">
        <v-card-title class="text-subtitle-1 font-weight-bold d-flex align-center ga-2">
          <v-icon icon="i-mdi:content-save-outline" color="primary" />
          选择保存位置
        </v-card-title>
        <v-card-text class="text-body-2 text-medium-emphasis pt-1 pb-3">
          请选择将此卡组保存至云端还是本地设备：
          <div v-if="!canSaveToCloud" class="text-caption text-warning d-flex align-center mt-2">
            <v-icon icon="i-mdi:alert-circle-outline" size="14" class="mr-1" />
            <span>{{
              !authStore.isOnline ? '离线模式下仅支持保存到本地' : '未登录状态下仅支持保存到本地'
            }}</span>
          </div>
        </v-card-text>
        <v-card-actions class="d-flex flex-column ga-2 px-3 pb-2">
          <v-btn
            block
            color="primary"
            variant="flat"
            prepend-icon="i-mdi:cloud-outline"
            :disabled="!canSaveToCloud"
            @click="confirmSaveWithTarget('cloud')"
          >
            保存至云端
          </v-btn>
          <v-btn
            block
            variant="tonal"
            prepend-icon="i-mdi:folder-outline"
            @click="confirmSaveWithTarget('local')"
          >
            保存至本地
          </v-btn>
          <v-btn
            block
            variant="text"
            density="compact"
            class="text-medium-emphasis"
            @click="isSaveLocationDialogOpen = false"
          >
            取消
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup>
import { computed, ref, onUnmounted, onMounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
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
 * 关联卡与平行卡数据由 CardDetailModal 在进场动效结束后自主异步获取。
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

.header-select :deep(.v-field__input) {
  min-height: 32px !important;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
  font-size: 0.8125rem;
  display: flex;
  align-items: center;
}

.header-select :deep(.v-field__append-inner) {
  padding-top: 0 !important;
  padding-bottom: 0 !important;
  height: 32px;
  align-items: center;
}
</style>
