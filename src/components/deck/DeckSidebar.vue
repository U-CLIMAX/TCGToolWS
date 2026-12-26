<template>
  <aside
    v-bind="$attrs"
    class="flex flex-col shrink-0"
    :class="{ 'gallery-content--hidden': isTauri && !smAndUp && isModalVisible }"
    :style="{
      paddingTop: `${smAndUp ? headerOffsetHeight + 18 : 0}px`,
      height: containerHeight ? `${containerHeight}px` : 'auto',
    }"
  >
    <div
      class="p-4 gap-4 flex flex-col h-full overflow-hidden"
      :class="[
        smAndUp ? 'rounded-3md' : '',
        transparent ? 'bg-transparent' : hasBackgroundImage ? 'glass-sheet' : 'bg-surface',
      ]"
    >
      <div class="flex justify-between items-center">
        <div class="flex items-center gap-2">
          <UiBtn
            :icon="clearButtonIcon"
            variant="text"
            color="error"
            density="compact"
            :disabled="deckStore.totalCardCount === 0"
            @click="openClearConfirmDialog"
          />
          <h2 class="text-h6">当前卡组</h2>
          <UiChip size="small" :color="deckStore.totalCardCount > 50 ? 'warning' : undefined">
            <UiIcon icon="i-mdi:cards-diamond-outline" :size="14" class="mr-1" />
            {{ deckStore.totalCardCount }} / 50
          </UiChip>
          <UiBtn
            v-if="deckStore.restrictionViolations.length > 0"
            v-tooltip:top-center="{ text: '卡组包含限制卡片', disabled: isTouch }"
            icon="i-mdi:alert-circle"
            variant="text"
            color="error"
            density="compact"
            @click="isRestrictionDialogOpen = true"
          />
          <UiBtn
            v-tooltip:top-center="{ text: '前往卡组页面', disabled: isTouch }"
            :disabled="deckStore.totalCardCount <= 0"
            icon="i-mdi:open-in-new"
            variant="text"
            color="primary"
            density="compact"
            @click="navigateToDeckDetail"
          />
        </div>
        <UiBtn
          icon="i-mdi:content-save-outline"
          variant="text"
          color="primary"
          density="compact"
          :disabled="deckStore.totalCardCount === 0 || deckStore.totalCardCount > 50"
          @click="openSaveDialog"
        />
      </div>

      <div class="flex items-center gap-1.5">
        <div class="flex-1 min-w-0">
          <UiBtnToggle
            v-model="uiStore.cardClickMode"
            color="primary"
            variant="outlined"
            rounded="pill"
            divided
            mandatory
            class="w-full"
          >
            <UiBtn value="remove" variant="text" size="small" class="flex-1 min-w-0 !rounded-none">
              <UiIcon icon="i-mdi:minus" :size="18" />
            </UiBtn>
            <UiBtn value="none" variant="text" size="small" class="flex-1 min-w-0 !rounded-none">
              <UiIcon icon="i-mdi:cursor-default-click-outline" :size="18" />
            </UiBtn>
            <UiBtn
              value="add"
              variant="text"
              size="small"
              class="flex-1 min-w-0 !rounded-none"
              :disabled="deckStore.totalCardCount >= 50 && userRole === 0"
            >
              <UiIcon icon="i-mdi:plus" :size="18" />
            </UiBtn>
          </UiBtnToggle>
        </div>
        <div class="shrink-0">
          <UiBtn
            v-tooltip:top-center="{
              text: priceStore.isLoading ? '价格数据加载中...' : '一键升罕',
              disabled: isTouch,
            }"
            icon="i-mdi:sparkles"
            variant="tonal"
            color="amber-darken-2"
            :loading="isUpgrading"
            :disabled="deckStore.totalCardCount === 0 || priceStore.isLoading || isUpgrading"
            @click="handleUpgradeRarity"
          />
        </div>
        <div class="w-28 sm:w-26 shrink-0">
          <UiSelect
            v-model="groupBy"
            :items="groupByOptions"
            placeholder="分类"
            density="compact"
            variant="outlined"
            rounded="pill"
            hide-details
            :menu-class="uiStore.menuClass"
          />
        </div>
      </div>

      <UiDivider />

      <div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden themed-scrollbar sm:pr-2">
        <div
          v-if="Object.keys(deckStore.cardsInDeck).length === 0"
          class="text-center text-disabled mt-8"
        >
          <UiIcon :size="48" icon="i-mdi:cards-outline" />
          <p class="mt-2">尚未加入卡片</p>
        </div>

        <div v-else>
          <!-- Total Price Display -->
          <div v-if="totalPrice > 0" class="flex items-center justify-center mb-1">
            <span class="text-caption text-grey mr-2">参考总价:</span>
            <span class="font-bold flex items-center text-currency">
              <UiIcon :size="14" class="mr-1" icon="i-mdi:currency-jpy" />
              <span class="font-DINCond text-h6">{{ totalPrice.toLocaleString() }}</span>
            </span>
          </div>

          <div v-for="([groupName, group], index) in groupedCards" :key="groupName">
            <div
              class="flex justify-between items-center text-subtitle-2 text-disabled mb-1"
              :class="{ 'mt-3': index > 0 }"
            >
              <span>{{ getGroupName(groupName) }}</span>
              <UiChip size="small" variant="elevated">
                {{ group.reduce((sum, item) => sum + item.quantity, 0) }}
              </UiChip>
            </div>
            <div class="grid grid-cols-3 lg:grid-cols-4 gap-2">
              <div v-for="item in group" :key="item.id">
                <div class="card-container" @click="handleCardClick(item)">
                  <CardImage :card="item" rounded="3sm" class="preload-img">
                    <div class="quantity-badge">{{ item.quantity }}</div>
                  </CardImage>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </aside>

  <!-- Card Detail Modal -->
  <UiDialog
    v-model="isModalVisible"
    :transition="isTauri && !smAndUp ? '' : 'ui-fade'"
    eager
    :fullscreen="!smAndUp"
    :max-width="!smAndUp ? undefined : smAndDown ? '85%' : '1050px'"
    :max-height="!smAndUp ? undefined : '95%'"
    :close-on-back="!smAndUp"
  >
    <CardDetailDialog
      :card="selectedCardData || {}"
      :price="selectedCardPrice"
      :price-update-times="selectedCardPriceUpdateTimes"
      :show-actions="true"
      :card-index="selectedCardIndex"
      :total-cards="deckCards.length"
      :open="isModalVisible"
      @close="isModalVisible = false"
      @show-new-card="handleShowNewCard"
      @prev-card="onPrevCard"
      @next-card="onNextCard"
    />
  </UiDialog>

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
      <div class="px-4 py-3 text-h6 font-medium">
        {{ deckStore.editingDeckKey ? '更新卡组' : '储存卡组' }}
      </div>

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
            <div v-for="card in deckCards" :key="card.id">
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
          text="建立新卡组"
          variant="tonal"
          :disabled="
            !deckName.trim() ||
            !selectedCoverCardId ||
            (deckTags && (deckTags.length > 2 || deckTags.some((tag) => tag.length > 5)))
          "
          @click="handleCreateDeck"
        />
        <UiBtn
          v-if="deckStore.editingDeckKey"
          color="secondary"
          text="更新卡组"
          variant="tonal"
          :disabled="
            !deckName.trim() ||
            !selectedCoverCardId ||
            (deckTags && (deckTags.length > 2 || deckTags.some((tag) => tag.length > 5)))
          "
          @click="promptForHistoryAndUpdate"
        />
      </div>
    </UiCard>
  </UiDialog>

  <!-- History Note Dialog -->
  <UiDialog v-model="isHistoryDialogOpen" max-width="400px" persistent>
    <UiCard class="rounded-2lg p-2">
      <div class="px-4 py-3 text-h6 font-medium">新增更新纪录</div>
      <div class="px-4 py-2">
        <UiForm ref="historyForm" @submit.prevent="handleUpdateDeckWithHistory">
          <UiInput
            v-model="historyText"
            label="本次更新摘要"
            :counter="20"
            :rules="[
              (v) => !!v || '必须填写摘要',
              (v) => (v && v.length <= 20) || '摘要不能超过20个字',
            ]"
            :maxlength="20"
            variant="outlined"
            density="compact"
            autofocus
          />
        </UiForm>
      </div>
      <div class="flex items-center justify-end gap-2 px-4 py-3">
        <UiBtn variant="text" text="取消" @click="isHistoryDialogOpen = false" />
        <UiBtn
          text="确定更新"
          color="primary"
          variant="tonal"
          @click="handleUpdateDeckWithHistory"
        />
      </div>
    </UiCard>
  </UiDialog>

  <!-- Restriction Dialog -->
  <UiDialog v-model="isRestrictionDialogOpen" max-width="500" scrollable :fullscreen="!smAndUp">
    <UiCard
      class="flex flex-col max-h-[85vh]"
      :class="smAndUp ? 'rounded-3md' : 'h-full rounded-none'"
    >
      <div class="px-5 py-4 text-h6 text-error flex items-center flex-wrap gap-1.5 shrink-0">
        <UiIcon icon="i-mdi:alert-circle" :size="22" />
        <span>卡组限制提醒</span>
        <span class="text-caption text-medium-emphasis ml-1">
          (更新日期: {{ deckRestrictionsLastUpdated }})
        </span>
      </div>
      <UiDivider />
      <div class="px-5 py-3 overflow-y-auto themed-scrollbar flex-1 min-h-0">
        <div v-for="(v, i) in deckStore.restrictionViolations" :key="v.id">
          <UiDivider v-if="i !== 0" class="my-4" />
          <div class="py-1">
            <template v-if="v.type === 'banned'">
              <div class="text-error font-bold text-body-1">禁止使用</div>
              <div class="text-body-2 text-medium-emphasis">{{ v.cardName }}</div>
              <div class="mt-2 w-20">
                <CardImage :card="v.card" rounded="lg" class="preload-img" />
              </div>
              <div
                v-if="v.desc"
                class="mt-2 p-3 rounded-lg ui-border"
                :class="isDark ? 'bg-grey-darken-3' : 'bg-grey-lighten-4'"
                style="line-height: 1.5; font-size: 13px"
                v-html="v.desc"
              ></div>
            </template>

            <template v-else-if="v.type === 'limited'">
              <div class="text-warning font-bold text-body-1">只能使用 {{ v.limit }} 张</div>
              <div class="text-body-2 text-medium-emphasis">
                {{ v.cardName }} (当前: {{ v.card.quantity }})
              </div>
              <div class="mt-2 w-20">
                <CardImage :card="v.card" rounded="lg" class="preload-img" />
              </div>
              <div
                v-if="v.desc"
                class="mt-2 p-3 rounded-lg ui-border"
                :class="isDark ? 'bg-grey-darken-3' : 'bg-grey-lighten-4'"
                style="line-height: 1.5; font-size: 13px"
                v-html="v.desc"
              ></div>
            </template>

            <template v-else-if="v.type === 'choice'">
              <div class="text-primary font-bold text-body-1">以下卡片只能选择一种</div>
              <div class="text-body-2 text-medium-emphasis">{{ v.choices.join(' / ') }}</div>
              <div class="flex flex-wrap gap-2 mt-2">
                <div v-for="c in v.found" :key="c.id" class="w-20">
                  <CardImage :card="c" rounded="lg" class="preload-img" />
                </div>
              </div>
              <div
                v-if="v.desc"
                class="mt-2 p-3 rounded-lg ui-border"
                :class="isDark ? 'bg-grey-darken-3' : 'bg-grey-lighten-4'"
                style="line-height: 1.5; font-size: 13px"
                v-html="v.desc"
              ></div>
            </template>
          </div>
        </div>
      </div>
      <div class="flex items-center justify-end px-4 py-3 shrink-0">
        <UiBtn variant="text" text="关闭" @click="isRestrictionDialogOpen = false" />
      </div>
    </UiCard>
  </UiDialog>

  <!-- Clear Confirm Dialog -->
  <UiDialog v-model="isClearConfirmDialogOpen" max-width="320">
    <UiCard class="rounded-2lg p-2">
      <div class="flex items-center gap-2 px-4 py-3">
        <UiIcon color="warning" icon="i-mdi:alert-outline" :size="22" />
        <div class="text-h6 text-warning">{{ clearDialogTitle }}</div>
      </div>
      <div class="px-4 pb-3 text-body-2 text-medium-emphasis">{{ clearDialogContent }}</div>
      <div class="flex items-center justify-end gap-2 px-4 py-2">
        <UiBtn variant="text" text="取消" @click="isClearConfirmDialogOpen = false" />
        <UiBtn color="primary" variant="tonal" text="确定" @click="confirmClearAction" />
      </div>
    </UiCard>
  </UiDialog>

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
          @click="executeCreateDeck('cloud')"
        >
          保存至云端
        </UiBtn>
        <UiBtn
          block
          variant="tonal"
          prepend-icon="i-mdi:folder-outline"
          @click="executeCreateDeck('local')"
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
</template>

<script setup>
import { ref, computed, toRaw, nextTick } from 'vue'
import { useDeckStore } from '@/stores/deck'
import { fetchCardByIdAndPrefix, getCardSeriesId } from '@/utils/card'
import { useDisplay } from '@/composables/useDisplay'
import { useTheme } from '@/composables/useTheme'
import { storeToRefs } from 'pinia'
import { useDeckGrouping } from '@/composables/useDeckGrouping'
import { useDeckEncoder } from '@/composables/useDeckEncoder'
import { useDevice } from '@/composables/useDevice'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'vue-router'
import { useSnackbar } from '@/composables/useSnackbar'
import { useUIStore } from '@/stores/ui'
import { usePriceStore } from '@/stores/price'
import { useCardNavigation } from '@/composables/useCardNavigation.js'
import { useDeckUpgradeRarity } from '@/composables/useDeckUpgradeRarity'
import { deckRestrictionsLastUpdated } from '@/maps/deck-restrictions'
import { generateDeckKey } from '@/utils/nanoid'
import { seriesMap } from '@/maps/series-map'
import { isTauri } from '@/utils/isTauri'

defineProps({
  headerOffsetHeight: {
    type: Number,
    required: true,
  },
  containerHeight: {
    type: Number,
    default: null,
  },
  transparent: {
    type: Boolean,
    default: false,
  },
})

const router = useRouter()
const { smAndUp, smAndDown } = useDisplay()
const { isDark } = useTheme()
const deckStore = useDeckStore()
const { encodeData } = useDeckEncoder()
const { triggerSnackbar } = useSnackbar()
const uiStore = useUIStore()
const priceStore = usePriceStore()
const { isTouch } = useDevice()
const { isUpgrading, upgradeAllCardsToHighRarity } = useDeckUpgradeRarity()
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)

const handleUpgradeRarity = async () => {
  await upgradeAllCardsToHighRarity()
}

const totalPrice = computed(() => {
  if (!authStore.isOnline) return 0
  return Object.values(deckStore.cardsInDeck).reduce((sum, item) => {
    const infos = getCardSeriesId(item.cardIdPrefix)
    let price = null
    for (const info of infos) {
      const p = priceStore.getPrice(info.id, item.id)
      if (p) {
        price = p
        break
      }
    }
    return sum + (price ? price * item.quantity : 0)
  }, 0)
})

// Loading State
const authStore = useAuthStore()
const { userRole, userStatus } = storeToRefs(authStore)

// Auth Alert Dialog State
const isAuthAlertOpen = ref(false)

const isRestrictionDialogOpen = ref(false)

// Save Deck Dialog State
const isSaveDialogOpen = ref(false)
const isSaveLocationDialogOpen = ref(false)
const deckName = ref('')
const deckTags = ref([])
const selectedCoverCardId = ref(null)
const canSaveToCloud = computed(() => authStore.isAuthenticated && authStore.isOnline)

const allExistingTags = computed(() => deckStore.meta.allTags || [])

// History Dialog State
const isHistoryDialogOpen = ref(false)
const historyText = ref('')
const historyForm = ref(null)

const isClearConfirmDialogOpen = ref(false)
const clearDialogTitle = ref('')
const clearDialogContent = ref('')

const clearButtonIcon = computed(() => {
  return deckStore.editingDeckKey ? 'i-mdi:exit-run' : 'i-mdi:delete-sweep-outline'
})

const flattenedDisplayCards = computed(() => {
  const cardGroups = Array.from(groupedCards.value.values())
  return cardGroups.flat()
})

const openSaveDialog = () => {
  if (deckCards.value.length > 0) {
    if (
      (!deckStore.meta.allTags || deckStore.meta.allTags.length === 0) &&
      authStore.isAuthenticated
    ) {
      deckStore.fetchDecksMeta().catch((e) => console.error('背景加载卡组元数据失败:', e))
    }
    if (deckStore.editingDeckKey) {
      deckName.value = deckStore.deckName
      deckTags.value = [
        ...(deckStore.localDecks[deckStore.editingDeckKey]?.tags ||
          deckStore.savedDecks[deckStore.editingDeckKey]?.tags ||
          []),
      ]
    } else {
      deckTags.value = []
    }
    if (deckStore.coverCardId !== '') {
      selectedCoverCardId.value = deckStore.coverCardId
    } else {
      selectedCoverCardId.value = {
        id: deckCards.value[0].id,
        cardIdPrefix: deckCards.value[0].cardIdPrefix,
      }
    }
    isSaveDialogOpen.value = true
  }
}

const closeSaveDialog = () => {
  isSaveDialogOpen.value = false
  isSaveLocationDialogOpen.value = false
}

const openClearConfirmDialog = () => {
  if (deckStore.editingDeckKey) {
    clearDialogTitle.value = '退出编辑'
    clearDialogContent.value = '确定要退出编辑吗？未储存的内容将丢失。'
  } else {
    clearDialogTitle.value = '清除卡组'
    clearDialogContent.value = '确定要清除卡组内容吗？将会清除目前编辑的所有资讯。'
  }
  isClearConfirmDialogOpen.value = true
}

const confirmClearAction = () => {
  deckStore.clearDeck()
  isClearConfirmDialogOpen.value = false
}

const navigateToDeckDetail = () => {
  if (deckStore.editingDeckKey)
    router.push({ name: 'DeckDetail', params: { key: deckStore.editingDeckKey } })
  else if (deckStore.totalCardCount > 0)
    router.push({ name: 'DeckDetail', params: { key: 'local' } })
}

const handleCreateDeck = () => {
  isSaveLocationDialogOpen.value = true
}

const executeCreateDeck = async (target = 'cloud') => {
  deckStore.updateDominantSeriesId()
  uiStore.setLoading(true)
  try {
    const key = generateDeckKey()
    const compressedDeckData = await encodeData(toRaw(deckStore.cardsInDeck))
    const gameType = seriesMap[deckStore.seriesId]?.game || 'ws'

    const isSaveToCloud = target === 'cloud' && authStore.isAuthenticated && authStore.isOnline

    if (isSaveToCloud) {
      await deckStore.saveEncodedDeck(key, compressedDeckData, {
        name: deckName.value,
        seriesId: deckStore.seriesId,
        game_type: gameType,
        coverCardId: selectedCoverCardId.value,
        tags: toRaw(deckTags.value),
      })
    } else {
      deckStore.saveLocalDeck(key, compressedDeckData, {
        name: deckName.value,
        seriesId: deckStore.seriesId,
        game_type: gameType,
        coverCardId: selectedCoverCardId.value,
        tags: toRaw(deckTags.value),
      })
    }

    isSaveLocationDialogOpen.value = false
    isSaveDialogOpen.value = false
    triggerSnackbar(isSaveToCloud ? '新卡组已成功创建！' : '新卡组已成功保存到本地！', 'success')
    await router.push(`/decks/${key}`)
    deckStore.clearDeck()
  } catch (error) {
    triggerSnackbar(error.message, 'error')
    console.error('❌ 創建失敗:', error)
  } finally {
    uiStore.setLoading(false)
  }
}

const calculateDiff = (originalCards, currentCards) => {
  const diff = []
  const allCardIds = new Set([...Object.keys(originalCards), ...Object.keys(currentCards)])

  allCardIds.forEach((cardId) => {
    const originalCard = originalCards[cardId]
    const currentCard = currentCards[cardId]

    if (!originalCard && currentCard) {
      // Added
      diff.push({ cardId, status: 'added', quantity: currentCard.quantity })
    } else if (originalCard && !currentCard) {
      // Removed
      diff.push({ cardId, status: 'removed', quantity: originalCard.quantity })
    } else if (originalCard && currentCard && originalCard.quantity !== currentCard.quantity) {
      // Modified
      diff.push({
        cardId,
        status: 'modified',
        from: originalCard.quantity,
        to: currentCard.quantity,
      })
    }
  })

  return diff
}

const diffForUpdate = ref(null)

const promptForHistoryAndUpdate = async () => {
  const diff = calculateDiff(deckStore.originalCardsInDeck, deckStore.cardsInDeck)
  diffForUpdate.value = diff

  // Only prompt for history if there are actual card changes and user has the right role
  if (diff.length > 0 && userStatus.value && userStatus.value.role !== 0) {
    const getHistoryLength = () => {
      const h = deckStore.deckHistory
      if (Array.isArray(h)) {
        return h.filter((item) => item && typeof item === 'object' && 'time' in item).length
      }
      return 0
    }
    const editCount = getHistoryLength() + 1
    historyText.value = `${deckName.value} #${editCount}`
    isHistoryDialogOpen.value = true
  } else {
    // If no diff or user is role 0, update directly
    await handleUpdateDeck('', diff)
  }
}

const handleUpdateDeckWithHistory = async () => {
  const { valid } = await historyForm.value.validate()
  if (valid) {
    // Use the stored diff instead of recalculating
    await handleUpdateDeck(historyText.value, toRaw(diffForUpdate.value))
    isHistoryDialogOpen.value = false
  }
}

const handleUpdateDeck = async (historyText = '', diff = []) => {
  if (!deckStore.editingDeckKey) {
    triggerSnackbar('缺少卡组标识，无法更新', 'error')
    return
  }
  deckStore.updateDominantSeriesId()
  uiStore.setLoading(true)

  try {
    let updatedHistory = toRaw(deckStore.deckHistory) || []
    const role = userStatus.value?.role

    // Only users with role !== 0 can add a new history entry
    if (role !== 0 && diff.length > 0) {
      const newHistoryEntry = {
        time: Date.now(),
        text: historyText,
        diff: diff,
      }
      updatedHistory = [newHistoryEntry, ...updatedHistory]
      if (updatedHistory.length > 10) {
        updatedHistory.pop()
      }
    }

    const compressedDeckData = await encodeData(toRaw(deckStore.cardsInDeck))
    const compressedHistoryData = await encodeData(updatedHistory)
    const gameType = seriesMap[deckStore.seriesId]?.game || 'ws'

    const isLocal =
      !!deckStore.localDecks[deckStore.editingDeckKey] ||
      !authStore.isAuthenticated ||
      !authStore.isOnline

    if (isLocal) {
      deckStore.saveLocalDeck(deckStore.editingDeckKey, compressedDeckData, {
        name: deckName.value,
        seriesId: deckStore.seriesId,
        game_type: gameType,
        coverCardId: selectedCoverCardId.value,
        history: compressedHistoryData,
        tags: toRaw(deckTags.value),
      })
    } else {
      await deckStore.updateEncodedDeck(deckStore.editingDeckKey, compressedDeckData, {
        name: deckName.value,
        seriesId: deckStore.seriesId,
        game_type: gameType,
        coverCardId: selectedCoverCardId.value,
        history: compressedHistoryData,
        tags: toRaw(deckTags.value),
      })
    }
    // Sync local decoded history state
    deckStore.deckHistory = updatedHistory
    const key = deckStore.editingDeckKey

    isSaveDialogOpen.value = false
    triggerSnackbar(isLocal ? '本地卡组已成功更新！' : '卡组已成功更新！', 'success')
    await router.push(`/decks/${key}`)
    deckStore.clearDeck()
  } catch (error) {
    triggerSnackbar(error.message, 'error')
  } finally {
    uiStore.setLoading(false)
  }
}

const groupBy = ref('level')
const groupByOptions = [
  { title: '等级', value: 'level' },
  { title: '颜色', value: 'color' },
  { title: '种类', value: 'type' },
  { title: '产品', value: 'product_name' },
  { title: '费用', value: 'cost' },
]

const deckCards = computed(() => Object.values(deckStore.cardsInDeck))
const { groupedCards } = useDeckGrouping(deckCards, groupBy)

const colorMap = {
  red: '红色',
  blue: '蓝色',
  yellow: '黄色',
  green: '绿色',
}

const getGroupName = (groupName) => {
  switch (groupBy.value) {
    case 'level':
      return groupName === 'CX' ? '高潮卡' : `等级 ${groupName}`
    case 'color':
      return colorMap[groupName.toLowerCase()] || groupName
    case 'cost':
      return `费用 ${groupName}`
    default:
      return groupName
  }
}

// UI State
const isModalVisible = defineModel('isModalVisible', { default: false })

// Card Data for Modal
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
 * 处理在 CardDetailDialog 中展示新卡牌。
 * 立即展示已有卡牌基础信息并唤起弹窗（0ms 响应），随后在后台异步补全效果与关联元数据。
 *
 * @param {object|{card: object, imgUrl?: string, price?: number|string}} cardPayload - 包含卡牌数据或包装对象的载荷
 */
const handleShowNewCard = (cardPayload) => {
  try {
    const cardToDisplay = cardPayload.card || cardPayload
    if (!cardToDisplay?.id) return

    // 设置主卡牌价格
    if (cardPayload.price !== undefined) {
      selectedCardPrice.value = cardPayload.price
    } else {
      const infos = getCardSeriesId(cardToDisplay.cardIdPrefix)
      let p = null
      for (const info of infos) {
        const foundPrice = priceStore.getPrice(info.id, cardToDisplay.id)
        if (foundPrice) {
          p = foundPrice
          break
        }
      }
      selectedCardPrice.value = p ? p.toLocaleString() : null
    }

    selectedCardPriceUpdateTimes.value = getPriceUpdateTimes(cardToDisplay)
    selectedCardData.value = cardToDisplay

    if (!isModalVisible.value) {
      nextTick(() => {
        isModalVisible.value = true
      })
    }

    // 若缺少效果文本等完整元数据，后台静默异步拉取并无缝合并
    if (!cardToDisplay.effect) {
      const currentId = cardToDisplay.id
      fetchCardByIdAndPrefix(cardToDisplay.id, cardToDisplay.cardIdPrefix)
        .then((fullCard) => {
          if (fullCard && selectedCardData.value?.id === currentId) {
            selectedCardData.value = { ...selectedCardData.value, ...fullCard }
          }
        })
        .catch((err) => {
          console.error('Failed to fetch full card details for', currentId, err)
        })
    }
  } catch (error) {
    console.error('Error handling show new card:', error)
  }
}

/**
 * Handles the click event on a card in the deck sidebar.
 * Depending on the active mode ('add', 'remove', 'none'), it will add/remove the card from the deck or display its details in the modal.
 * @param {object} item - The card item that was clicked.
 */
const handleCardClick = (item) => {
  switch (uiStore.cardClickMode) {
    case 'add':
      deckStore.addCard(item)

      if (deckStore.totalCardCount >= 50 && userRole.value === 0) {
        uiStore.cardClickMode = 'none'
      }
      break
    case 'remove':
      deckStore.removeCard(item.id)
      break
    default: {
      handleShowNewCard({ card: item })
      break
    }
  }
}
</script>

<style scoped>
.card-container {
  position: relative;
  cursor: pointer;
}

.image-container {
  position: relative;
  border: 2px solid transparent;
  border-radius: 6px;
  transition: border-color 0.2s ease-in-out;
}

.quantity-badge {
  position: absolute;
  bottom: 8px;
  left: 8px;
  background-color: rgb(var(--ui-primary));
  color: white;
  border-radius: 50%;
  padding: 0 6px;
  font-size: 0.8rem;
  font-weight: bold;
  border: 2px solid white;
  width: 24px;
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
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
