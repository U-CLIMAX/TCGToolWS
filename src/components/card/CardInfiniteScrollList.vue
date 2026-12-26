<template>
  <div
    v-if="cards.length === 0"
    class="flex items-center justify-center text-grey h-full w-full p-4"
    :="$attrs"
  >
    <div class="rwd-text-wapper" :class="{ glass_wapper: hasBackgroundImage }">
      <h1 class="rwd-text">{{ emptyText }}</h1>
    </div>
  </div>

  <VirtualGrid
    v-else
    ref="virtualGridRef"
    :items="cards"
    item-key="id"
    :resolve-grid="resolveGrid"
    :estimate-row-height="estimateRowHeight"
    :top-offset="headerOffsetHeight + 1"
    item-class="flex justify-center"
    class="py-4"
    :class="{
      'gallery-content--hidden': isTauri && !smAndUp && (isModalVisible || isExternalModalVisible),
    }"
    :="$attrs"
  >
    <template #default="{ item: card }">
      <CardTemplate
        :card="card"
        :is-table-mode="isTableMode"
        :card-count="deckStore.cardsInDeck[card.id]?.quantity || 0"
        :card-price="getPrice(card)"
        :is-deck-full="isDeckFull"
        :card-click-mode="uiStore.cardClickMode"
        :has-background-image="hasBackgroundImage"
        :is-touch="isTouch"
        :sm-and-down="smAndDown"
        :is-global-search="isGlobalSearch"
        @show-details="onShowDetails"
        @add-card="deckStore.addCard"
        @remove-card="deckStore.removeCard"
        @deck-full="onDeckFull"
      />
    </template>
  </VirtualGrid>

  <UiDialog
    v-model="isModalVisible"
    :fullscreen="!smAndUp"
    :max-width="!smAndUp ? undefined : smAndDown ? '85%' : '1050px'"
    :close-on-back="!smAndUp"
  >
    <CardDetailDialog
      :open="isModalVisible"
      :card="selectedCardData?.card || {}"
      :price="selectedCardData?.price || null"
      :price-update-times="selectedCardData?.priceUpdateTimes || null"
      :show-actions="!isGlobalSearch"
      :card-index="selectedCardIndex"
      :total-cards="cards.length"
      @close="isModalVisible = false"
      @show-new-card="onShowNewCard"
      @prev-card="onPrevCard"
      @next-card="onNextCard"
    />
  </UiDialog>

  <BackToTopBtn :scroll-container="scrollContainer" />
</template>

<script setup>
import { ref, computed, toRef, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from '@/composables/useDisplay'
import { storeToRefs } from 'pinia'
import { getCardSeriesId } from '@/utils/card'
import { useCardNavigation } from '@/composables/useCardNavigation.js'
import { useUIStore } from '@/stores/ui'
import { usePriceStore } from '@/stores/price'
import { useDeckStore } from '@/stores/deck'
import { useAuthStore } from '@/stores/auth'
import { useDevice } from '@/composables/useDevice'
import { isTauri } from '@/utils/isTauri'

const props = defineProps({
  cards: { type: Array, required: true },
  emptyText: { type: String, default: '~没有更多卡片~' },
  headerOffsetHeight: { type: Number, default: 0 },
  isTableModeActive: { type: Boolean, default: false },
  isExternalModalVisible: { type: Boolean, default: false },
})

const route = useRoute()
const isGlobalSearch = computed(() => route?.name === 'GlobalSearch')
const showCardPrice = computed(() => Boolean(route?.meta?.showCardPrice))
const { smAndUp, smAndDown } = useDisplay()
const uiStore = useUIStore()
const priceStore = usePriceStore()
const deckStore = useDeckStore()
const authStore = useAuthStore()
const { userRole } = storeToRefs(authStore)
const { isTouch } = useDevice()

const virtualGridRef = ref(null)
const scrollContainer = computed(() => virtualGridRef.value?.scrollEl || null)
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)
const isTableMode = computed(() => props.isTableModeActive || !smAndUp.value)
const isDeckFull = computed(() => deckStore.totalCardCount >= 50 && userRole.value === 0)

const resolveGrid = (containerWidth, viewportWidth) => {
  if (viewportWidth <= 740) {
    return { cols: isTableMode.value ? 3 : 2, gap: 8 }
  }
  return {
    cols: Math.max(1, Math.floor((containerWidth + 16) / 196)),
    gap: 16,
  }
}

const estimateRowHeight = (colWidth) => {
  const imgHeight = Math.max(0, colWidth - 8) * (559 / 400)
  if (isTableMode.value && smAndDown.value) return Math.round(imgHeight + 8)
  if (isTableMode.value) return Math.round(imgHeight + 66)
  return Math.round(imgHeight + 162)
}

const isModalVisible = ref(false)
const selectedCardData = ref(null)
const selectedCard = computed(() => selectedCardData.value?.card)

const getPrice = (card) => {
  if (!showCardPrice.value) return null
  const infos = getCardSeriesId(card.cardIdPrefix)
  if (!infos || infos.length === 0) return null
  for (let i = 0; i < infos.length; i++) {
    const price = priceStore.getPrice(infos[i].id, card.id)
    if (price) return price.toLocaleString()
  }
  return null
}

const getPriceUpdateTimes = (card) => {
  if (!showCardPrice.value) return null
  const infos = getCardSeriesId(card.cardIdPrefix)
  if (!infos || infos.length === 0) return null
  for (let i = 0; i < infos.length; i++) {
    if (priceStore.getPrice(infos[i].id, card.id)) {
      return priceStore.getPriceUpdateTime(infos[i].id)
    }
  }
  return null
}

const { selectedCardIndex, getPrevCard, getNextCard } = useCardNavigation(
  toRef(props, 'cards'),
  selectedCard
)

const onDeckFull = () => {
  uiStore.cardClickMode = 'none'
}

const onShowDetails = (payload) => {
  selectedCardData.value = {
    ...payload,
    priceUpdateTimes: getPriceUpdateTimes(payload.card),
  }
  if (isModalVisible.value) return
  nextTick(() => {
    isModalVisible.value = true
  })
}

const onShowNewCard = (payload) => {
  selectedCardData.value = {
    ...payload,
    priceUpdateTimes: getPriceUpdateTimes(payload.card),
  }
}

const showCardByGetter = (getter) => {
  const target = getter()
  if (target) {
    onShowDetails({
      card: target,
      price: getPrice(target),
    })
  }
}

const onPrevCard = () => showCardByGetter(getPrevCard)
const onNextCard = () => showCardByGetter(getNextCard)

const reset = () => virtualGridRef.value?.reset()

defineExpose({ reset })

// 监听桌面端侧边栏展开/收起，冻结列宽后执行批次 FLIP 归位动画
watch([() => uiStore.isFilterOpen, () => uiStore.isCardDeckOpen], () => {
  if (smAndUp.value) {
    virtualGridRef.value?.freezeLayout(430)
  }
})

// 监听紧凑模式切换，锁定可视卡片锚点以在高度过渡期间保持阅读位置稳定
watch(isTableMode, () => {
  virtualGridRef.value?.captureAnchor(450)
})
</script>
