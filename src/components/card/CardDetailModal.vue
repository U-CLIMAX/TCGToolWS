<template>
  <div
    id="card-detail"
    ref="cardModalRef"
    class="ui-card flex flex-col w-full cursor-default relative"
    :class="{
      'overflow-y-auto themed-scrollbar h-full': !mdAndUp,
      'overflow-visible': mdAndUp,
      'rounded-2lg': smAndUp,
      'show-nav': showNav,
    }"
    @click="flashNav"
    @touchstart.passive="onTouchStart"
    @touchend.passive="onTouchEnd"
  >
    <UiBtn
      icon="i-mdi:close"
      variant="tonal"
      size="small"
      class="close-button"
      @click="emit('close')"
    />

    <div class="p-0 flex flex-col md:flex-row">
      <div class="image-container shrink-0 flex flex-col justify-center">
        <div class="image-wrapper" :class="{ 'light-mode-glowing-border': isLightMode }">
          <CardImage
            :key="card?.id"
            :card="card"
            rounded="5md"
            class="card-image preload-img w-full"
          />
          <UiBtn
            icon="i-mdi:file-document-arrow-right"
            variant="tonal"
            size="small"
            class="download-text-button"
            @click="handleDownloadText"
          />
          <UiBtn
            icon="i-mdi:content-copy"
            variant="tonal"
            size="small"
            class="copy-card-button"
            @click="handleOpenCopyCardDialog"
          />
          <UiBtn
            icon="i-mdi:download"
            variant="tonal"
            size="small"
            class="download-card-button"
            @click="isDownloadCardDialogOpen = true"
          />
        </div>
        <div>
          <div v-if="showActions" class="flex justify-center items-center p-0 pt-4">
            <UiBtn
              icon
              size="small"
              variant="flat"
              color="grey-darken-2"
              :disabled="cardCount === 0"
              @click="card?.id && deckStore.removeCard(card.id)"
            >
              <UiIcon icon="i-mdi:minus" color="white" />
            </UiBtn>
            <div class="mx-4 text-h6 font-bold min-w-5 text-center">
              {{ cardCount }}
            </div>
            <UiBtn
              icon="i-mdi:plus"
              size="small"
              variant="flat"
              color="primary"
              :disabled="deckStore.totalCardCount >= 50 && userRole === 0"
              @click="card?.id && deckStore.addCard(card)"
            />
          </div>
        </div>
      </div>

      <div class="flex-1 min-w-0" :class="mdAndUp ? 'relative' : 'static'">
        <div
          ref="detailsContainerRef"
          class="themed-scrollbar flex-1 w-full"
          :class="{
            'absolute inset-0 overflow-y-auto h-full': mdAndUp,
          }"
        >
          <div class="p-4 md:pl-0">
            <div class="pb-1 text-body-2 text-medium-emphasis pr-8 flex items-center">
              <UiIcon :size="18" class="mr-1" icon="i-mdi:cube-outline" />
              {{ card?.product_name || '' }}
            </div>

            <div class="text-h5 font-semibold whitespace-normal leading-snug">
              {{ card?.name || '' }}
            </div>

            <div class="text-body-2 text-medium-emphasis mb-4">
              {{ card?.id || '' }}
            </div>

            <div v-if="price != null && route.meta.showCardPrice" class="mb-4 flex items-center">
              <span class="flex items-center text-currency">
                <UiIcon :size="16" class="mr-1" icon="i-mdi:currency-jpy" />
                <span class="font-DINCond text-h6 font-bold">{{ price }}</span>
              </span>

              <span class="text-caption text-grey flex items-center ml-2">
                数据来源 : 遊々亭
                <UiTooltip location="top" open-on-click>
                  <template #activator="{ props: tooltipProps }">
                    <UiIcon
                      v-bind="tooltipProps"
                      icon="i-mdi:sync"
                      size="small"
                      class="ml-1 cursor-pointer"
                      color="teal-lighten-1"
                    />
                  </template>
                  <div class="text-caption">
                    <div v-if="formattedLastUpdate">最近更新: {{ formattedLastUpdate }}</div>
                    <div v-if="formattedNextUpdate">下次更新: {{ formattedNextUpdate }}</div>
                  </div>
                </UiTooltip>
                <UiTooltip
                  text="若卡片编号存在带下划线的平行版本，价格可能未精确细分，请自行确认"
                  location="top"
                  open-on-click
                >
                  <template #activator="{ props: tooltipProps }">
                    <UiIcon
                      v-bind="tooltipProps"
                      icon="i-mdi:help-circle-outline"
                      size="small"
                      class="ml-1 cursor-pointer"
                      color="warning"
                    />
                  </template>
                </UiTooltip>
              </span>
            </div>

            <div class="stat-grid my-4 text-center">
              <div>
                <div class="text-body-2 text-grey">等级</div>
                <div class="font-wenkai font-bold text-body-1">{{ card?.level ?? '' }}</div>
              </div>
              <div>
                <div class="text-body-2 text-grey">费用</div>
                <div class="font-wenkai font-bold text-body-1">{{ card?.cost ?? '' }}</div>
              </div>
              <div>
                <div class="text-body-2 text-grey">战斗力</div>
                <div class="font-wenkai font-bold text-body-1">{{ card?.power ?? '' }}</div>
              </div>
              <div>
                <div class="text-body-2 text-grey">灵魂值</div>
                <div class="font-wenkai font-bold text-body-1">{{ card?.soul ?? '' }}</div>
              </div>
            </div>
            <UiDivider class="mb-4" />
            <div>
              <div class="text-body-2 mb-2 text-grey flex items-center">
                <UiIcon :size="18" class="mr-1" icon="i-mdi:information-outline" />
                效果
                <UiBtn
                  v-if="authStore.isOnline"
                  variant="tonal"
                  color="blue-grey-lighten-4"
                  size="small"
                  rounded="pill"
                  class="font-light ml-auto"
                  @click="openReportDialog"
                >
                  <UiIcon icon="i-mdi:flag-outline" :size="16" class="mr-1 text-amber-darken-1" />
                  <span class="text-amber-darken-1">回报错误</span>
                </UiBtn>
              </div>
              <div class="font-wenkai text-body-1" v-html="formattedEffect" />
            </div>
            <div v-if="card?.trait && card.trait.length > 0 && card.trait[0] !== '-'" class="mt-4">
              <div class="text-body-2 mb-2 text-grey flex items-center">
                <UiIcon :size="18" class="mr-1" icon="i-mdi:feather" />
                特征
              </div>
              <div class="native-chip-group">
                <component
                  :is="isFilterable ? 'button' : 'span'"
                  v-for="r in card.trait"
                  :key="r"
                  :type="isFilterable ? 'button' : undefined"
                  class="native-chip font-wenkai"
                  :class="{
                    'native-chip--static': !isFilterable,
                    'native-chip--selected':
                      isFilterable && activeFilterStore.selectedTraits.includes(r),
                    [isLightMode ? 'text-indigo-darken-1' : 'text-indigo-lighten-2']:
                      isFilterable && activeFilterStore.selectedTraits.includes(r),
                  }"
                  :aria-pressed="
                    isFilterable ? activeFilterStore.selectedTraits.includes(r) : undefined
                  "
                  v-ui-tooltip:top="{
                    text: activeFilterStore.selectedTraits.includes(r)
                      ? '移除此特征筛选'
                      : '添加此特征筛选',
                    disabled: !isFilterable || isTouch,
                  }"
                  @click="isFilterable ? handleTraitClick(r) : undefined"
                >
                  {{ r }}
                </component>
              </div>
            </div>
            <div v-if="linkedCards.length > 0" class="mt-4">
              <div class="text-body-2 mb-2 text-grey flex items-center">
                <UiIcon :size="18" class="mr-1" icon="i-mdi:link-variant" />
                关联卡片
              </div>
              <div class="linked-cards-grid">
                <LinkedCard
                  v-for="linkedCard in linkedCards"
                  :key="linkedCard.id"
                  :card="linkedCard"
                  @show-details="handleShowNewCard"
                />
              </div>
            </div>

            <div v-if="parallelCards.length > 0" class="mt-4">
              <div class="text-body-2 mb-2 text-grey flex items-center">
                <UiIcon :size="18" class="mr-1" icon="i-mdi:star-four-points-outline" />
                {{ card?.isLowestRarity ? '高罕卡片' : '低罕卡片' }}
              </div>
              <div class="linked-cards-grid">
                <LinkedCard
                  v-for="parallelCard in parallelCards"
                  :key="parallelCard.id"
                  :card="parallelCard"
                  @show-details="handleShowNewCard"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <UiBtn
      icon="i-mdi:chevron-left"
      variant="tonal"
      class="nav-button-left"
      :disabled="cardIndex === 0"
      @click="emit('prev-card')"
    />
    <UiBtn
      icon="i-mdi:chevron-right"
      variant="tonal"
      class="nav-button-right"
      :disabled="cardIndex === totalCards - 1"
      @click="handleNextCard"
    />

    <DownloadTextDialog
      v-if="isDownloadTextDialogOpen"
      v-model="isDownloadTextDialogOpen"
      @confirm="executeDownloadText"
    />

    <!-- Copy Card Option Dialog -->
    <UiDialog v-if="isCopyCardDialogOpen" v-model="isCopyCardDialogOpen" :max-width="300">
      <UiCard rounded="2lg" class="p-2">
        <div class="px-3 pt-2 pb-1 text-subtitle-1 font-bold">选择复制版本</div>
        <UiList nav density="compact">
          <UiListItem
            v-if="card?.type !== '高潮卡'"
            link
            prepend-icon="i-mdi:card-text-outline"
            title="包含效果文字"
            @click="handleCopyCard(true)"
          />
          <UiListItem
            link
            prepend-icon="i-mdi:image-outline"
            title="原图"
            @click="handleCopyCard(false)"
          />
        </UiList>
      </UiCard>
    </UiDialog>

    <!-- Download Card Option Dialog -->
    <UiDialog v-if="isDownloadCardDialogOpen" v-model="isDownloadCardDialogOpen" :max-width="300">
      <UiCard rounded="2lg" class="p-2">
        <div class="px-3 pt-2 pb-1 text-subtitle-1 font-bold">选择下载版本</div>
        <UiList nav density="compact">
          <UiListItem
            v-if="card?.type !== '高潮卡'"
            link
            prepend-icon="i-mdi:card-text-outline"
            title="包含效果文字"
            @click="handleDownloadCard(true)"
          />
          <UiListItem
            link
            prepend-icon="i-mdi:image-outline"
            title="原图"
            @click="handleDownloadCard(false)"
          />
        </UiList>
      </UiCard>
    </UiDialog>

    <!-- Translation Report Dialog -->
    <UiDialog v-if="isReportDialogOpen" v-model="isReportDialogOpen" :max-width="500">
      <UiCard rounded="2lg" class="p-4">
        <div class="text-subtitle-1 font-bold flex items-center mb-2">
          <UiIcon icon="i-mdi:flag-outline" class="mr-2" color="warning" :size="20" />
          回报错误
        </div>
        <div class="py-2">
          <div class="text-body-2 text-grey mb-3">
            如果您发现此卡片的效果、特征等信息有误，请在下方填写错误说明。
          </div>
          <UiTextarea
            v-model="reportReason"
            label="回报原因 (限 100 字)"
            placeholder="例如：原效果是'送入休息室'，翻译成了'送入回忆区'..."
            variant="outlined"
            :rows="3"
            :counter="100"
            :maxlength="100"
            :rules="[(v) => (v || '').length <= 100 || '字数不能超过 100 字']"
          />
        </div>
        <div class="flex justify-end gap-2 pt-3">
          <UiBtn variant="text" @click="isReportDialogOpen = false">取消</UiBtn>
          <UiBtn
            color="primary"
            variant="tonal"
            :loading="isSubmittingReport"
            :disabled="!reportReason.trim()"
            @click="submitReport"
          >
            提交
          </UiBtn>
        </div>
      </UiCard>
    </UiDialog>
  </div>
</template>

<script setup>
import { computed, ref, onUnmounted, onMounted, watch } from 'vue'
import { useDisplay } from '@/composables/useDisplay'
import { storeToRefs } from 'pinia'
import LinkedCard from './LinkedCard.vue'
import DownloadTextDialog from './DownloadTextDialog.vue'
import { useAuthStore } from '@/stores/auth'
import { useDeckStore } from '@/stores/deck'
import { useDownloadStore } from '@/stores/download'
import {
  renderCardWithTextToBlob,
  renderCardOriginalToBlob,
  renderTextToBlob,
  triggerDownloadBlob,
} from '@/utils/domToImage.js'
import { apiFetch } from '@/utils/api.js'
import { useSnackbar } from '@/composables/useSnackbar'
import { writeImage } from '@/utils/clipboard'
import { useRoute } from 'vue-router'
import { useUIStore } from '@/stores/ui'
import { useFilterStore } from '@/stores/filter'
import { useGlobalSearchStore } from '@/stores/globalSearch'
import { usePriceStore } from '@/stores/price'
import { useDevice } from '@/composables/useDevice'
import { formatEffectToHtml } from '@/utils/cardEffectFormatter'
import { fetchCardByIdAndPrefix, getCardSeriesId } from '@/utils/card'
import { sortCards } from '@/utils/cardsSort'
import { getCardUrls } from '@/utils/getCardImage'
import { ensureWenkaiFontLoaded } from '@/utils/fontEmbedding'
import { isWeChatMiniProgram, relayImageToWeChatMiniProgram } from '@/utils/wechatMiniProgram'

const { triggerSnackbar } = useSnackbar()
const { smAndUp, mdAndUp } = useDisplay()
const route = useRoute()
const uiStore = useUIStore()
const filterStore = useFilterStore()
const globalSearchStore = useGlobalSearchStore()
const downloadStore = useDownloadStore()
const priceStore = usePriceStore()

const cardModalRef = ref(null)
const detailsContainerRef = ref(null)

const emit = defineEmits(['close', 'show-new-card', 'prev-card', 'next-card', 'load-more'])

const props = defineProps({
  open: { type: Boolean, default: true },
  card: { type: Object, default: () => ({}) },
  price: { type: [String, Number], default: null },
  priceUpdateTimes: { type: Object, default: null },
  showActions: { type: Boolean, default: false },
  cardIndex: { type: Number, default: 0 },
  totalCards: { type: Number, default: 1 },
})

const authStore = useAuthStore()
const { userRole } = storeToRefs(authStore)
const deckStore = useDeckStore()
const { isTouch } = useDevice()
const isLightMode = computed(() => uiStore.theme === 'light')

const isFilterable = computed(() => ['SeriesDetail', 'GlobalSearch'].includes(route.name))
const activeFilterStore = computed(() =>
  route.name === 'GlobalSearch' ? globalSearchStore : filterStore
)

const isDownloadTextDialogOpen = ref(false)
const isDownloadCardDialogOpen = ref(false)
const isCopyCardDialogOpen = ref(false)
const isReportDialogOpen = ref(false)
const reportReason = ref('')
const isSubmittingReport = ref(false)

const showNav = ref(false)
let hideTimer = null

/**
 * 移动端/触摸端：点击弹窗时短暂唤出左右导航按钮，1 秒后自动淡出
 */
const flashNav = () => {
  showNav.value = true
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => {
    showNav.value = false
  }, 1000)
}

const handleTraitClick = (trait) => {
  if (!isFilterable.value) return

  const traits = activeFilterStore.value.selectedTraits
  const index = activeFilterStore.value.selectedTraits.indexOf(trait)
  if (index === -1) {
    activeFilterStore.value.selectedTraits = [...traits, trait]
    triggerSnackbar(`已添加特征筛选: ${trait}`)
  } else {
    activeFilterStore.value.selectedTraits = traits.filter((t) => t !== trait)
    triggerSnackbar(`已移除特征筛选: ${trait}`)
  }
}

const isModalActive = () => {
  if (!props.open || !props.card?.id) return false
  const el = cardModalRef.value
  if (!el) return false
  return el.offsetWidth > 0 && el.offsetHeight > 0
}

const handleKeydown = (e) => {
  if (isDownloadTextDialogOpen.value) return
  if (!isModalActive()) return

  switch (e.key) {
    case 'ArrowLeft':
      if (props.cardIndex !== 0) {
        emit('prev-card')
      }
      break
    case 'ArrowRight':
      if (props.cardIndex !== props.totalCards - 1) {
        handleNextCard()
      }
      break
    case 'ArrowUp':
      if (props.showActions) {
        e.preventDefault()
        const isDeckFull = deckStore.totalCardCount >= 50 && userRole.value === 0
        if (!isDeckFull) {
          deckStore.addCard(props.card)
        }
      }
      break
    case 'ArrowDown':
      if (props.showActions) {
        e.preventDefault()
        if (cardCount.value > 0) {
          deckStore.removeCard(props.card.id)
        }
      }
      break
  }
}

// ─── 关联卡与平行卡延后加载状态 ─────────────
// 弹窗自主管理关联卡与平行卡数据，等待进场动画完成后异步加载以确保 60fps 流畅体验

const linkedCards = ref([])
const parallelCards = ref([])

/**
 * 获取指定卡牌的当前市场价格。
 * @param {object} targetCard 目标卡牌对象
 * @returns {string|null} 格式化后的价格字符串或 null
 */
const getCardPrice = (targetCard) => {
  const infos = getCardSeriesId(targetCard.cardIdPrefix)
  if (!infos || infos.length === 0) return null

  for (const info of infos) {
    const p = priceStore.getPrice(info.id, targetCard.id)
    if (p) {
      return p.toLocaleString()
    }
  }
  return null
}

/** 当前异步请求批次编号，用于在快速切换卡牌或组件卸载时消除竞态效应 */
let currentCardRequestId = 0

/**
 * 批量获取并格式化卡牌列表（带价格与排序）
 * @param {string[]} ids 卡牌 ID 列表
 * @param {string} cardPrefix 卡牌前缀
 * @returns {Promise<Array>} 格式化并排序后的卡牌列表
 */
const fetchAndFormatCards = async (ids, cardPrefix) => {
  if (!Array.isArray(ids) || ids.length === 0) return []
  const list = await Promise.all(ids.map((id) => fetchCardByIdAndPrefix(id, cardPrefix)))
  const validCards = list.filter(Boolean).map((c) => ({
    ...c,
    price: getCardPrice(c),
  }))
  return sortCards(validCards)
}

/**
 * 异步加载关联卡与平行卡详情数据。
 * @param {object} targetCard 当前展示的卡牌对象
 */
const loadSecondaryCards = async (targetCard) => {
  if (!targetCard?.id) return

  const requestId = ++currentCardRequestId
  const linkIds = targetCard.link || []
  const parallelIds = targetCard.parallelCards || []

  linkedCards.value = []
  parallelCards.value = []

  // 若明确两者均为空数组，无需触发任何后续请求
  if (linkIds.length === 0 && parallelIds.length === 0) {
    return
  }

  try {
    const cardPrefix = targetCard.cardIdPrefix

    // 并行获取关联卡与平行卡
    const [links, parallels] = await Promise.all([
      fetchAndFormatCards(linkIds, cardPrefix),
      fetchAndFormatCards(parallelIds, cardPrefix),
    ])

    if (requestId === currentCardRequestId) {
      linkedCards.value = links
      parallelCards.value = parallels
    }
  } catch (err) {
    console.error('Failed to fetch secondary cards in modal:', err)
  }
}

/**
 * 将卡片详情弹窗的滚动条重置回最顶端。
 */
const scrollToTop = () => {
  if (detailsContainerRef.value && detailsContainerRef.value.scrollTop !== 0) {
    detailsContainerRef.value.scrollTop = 0
  }
  if (cardModalRef.value && cardModalRef.value.scrollTop !== 0) {
    cardModalRef.value.scrollTop = 0
  }
}

// 监听弹窗重新打开（支持关闭后再次打开同卡时重置滚动位置）
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) scrollToTop()
  }
)

// 监听卡牌切换（如下一张/上一张/关联卡跳转），自动重置滚动条并重新加载对应的关联数据
watch(
  () => props.card,
  (newCard, oldCard) => {
    scrollToTop()
    if (
      newCard?.id &&
      (newCard.id !== oldCard?.id || newCard.link?.length || newCard.parallelCards?.length)
    ) {
      loadSecondaryCards(newCard)
    }
  }
)

onMounted(() => {
  ensureWenkaiFontLoaded()
  window.addEventListener('keydown', handleKeydown)
  scrollToTop()
  if (props.card?.id) {
    loadSecondaryCards(props.card)
  }
})

onUnmounted(() => {
  currentCardRequestId++
  window.removeEventListener('keydown', handleKeydown)
  clearTimeout(hideTimer)
})

const cardCount = computed(() => {
  return props.card?.id ? deckStore.getCardCount(props.card.id) : 0
})

const formattedEffect = computed(() => {
  return formatEffectToHtml(props.card?.effect)
})

const handleOpenCopyCardDialog = () => {
  if (isWeChatMiniProgram) {
    triggerSnackbar('小程序不支持该功能', 'info')
    return
  }
  isCopyCardDialogOpen.value = true
}

const handleDownloadText = () => {
  isDownloadTextDialogOpen.value = true
}

const executeDownloadText = async () => {
  isDownloadTextDialogOpen.value = false
  uiStore.setLoading(true)

  try {
    const blob = await renderTextToBlob({
      effectHtml: formattedEffect.value,
      width: downloadStore.textWidth,
      fontSize: downloadStore.textFontSize,
      lineHeight: downloadStore.textLineHeight,
      bgColor: downloadStore.textBgColor,
      textColor: downloadStore.textColor,
      borderRadius: downloadStore.textBorderRadius,
    })
    if (
      isWeChatMiniProgram &&
      (await relayImageToWeChatMiniProgram({ blob, returnPath: route.fullPath }))
    ) {
      return
    }
    triggerDownloadBlob(blob, `${props.card.id || 'card'}-effect`)
    triggerSnackbar('效果文本图片已成功导出', 'success')
  } catch (error) {
    console.error('Failed to export card text image:', error)
    triggerSnackbar(`导出失败: ${error.message || '未知错误'}`, 'error')
  } finally {
    uiStore.setLoading(false)
  }
}

// ─── 卡片图片 URL 计算 ───────────────────────────────────────
const cardImageUrl = computed(() => {
  return getCardUrls(props.card?.cardIdPrefix, props.card?.id)?.base || ''
})

/**
 * 统一生成单卡 PNG Blob 的 Promise 任务
 * @param {boolean} withText - 是否携带效果文字
 * @returns {Promise<Blob>}
 */
const createCardBlobPromise = (withText) => {
  if (withText) {
    return renderCardWithTextToBlob({
      imageUrl: cardImageUrl.value,
      effectHtml: formattedEffect.value,
      cardType: props.card?.type,
      scale: 2,
    })
  }
  return renderCardOriginalToBlob(cardImageUrl.value)
}

// ─── 下载卡片 ──────────────────────────────────────────
const handleDownloadCard = async (withText = true) => {
  isDownloadCardDialogOpen.value = false
  uiStore.setLoading(true)
  try {
    const blob = await createCardBlobPromise(withText)
    if (
      isWeChatMiniProgram &&
      (await relayImageToWeChatMiniProgram({ blob, returnPath: route.fullPath }))
    ) {
      return
    }
    triggerDownloadBlob(blob, props.card.id || 'card')
    triggerSnackbar('图片已成功导出', 'success')
  } catch (error) {
    console.error('下载卡片失败:', error)
    triggerSnackbar(`导出失败: ${error.message || '未知错误'}`, 'error')
  } finally {
    uiStore.setLoading(false)
  }
}

// ─── 复制卡片 (同步传递 Promise 保持 Safari 用户手势有效) ────────
const handleCopyCard = async (withText = true) => {
  isCopyCardDialogOpen.value = false
  uiStore.setLoading(true)
  try {
    const blobPromise = createCardBlobPromise(withText)
    await writeImage(blobPromise)
    triggerSnackbar('图片已复制', 'success')
  } catch (error) {
    console.error('复制卡片失败:', error)
    triggerSnackbar(`复制失败: ${error.message || '未知错误'}`, 'error')
  } finally {
    uiStore.setLoading(false)
  }
}

const handleShowNewCard = (payload) => {
  emit('show-new-card', payload)
}

const formatDateTime = (timestamp) => {
  if (!timestamp) return null
  const date = new Date(timestamp)
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const formattedLastUpdate = computed(() => {
  return props.priceUpdateTimes?.lastUpdate
    ? formatDateTime(props.priceUpdateTimes.lastUpdate)
    : null
})

const formattedNextUpdate = computed(() => {
  return props.priceUpdateTimes?.nextUpdate
    ? formatDateTime(props.priceUpdateTimes.nextUpdate)
    : null
})

const handleNextCard = () => {
  if (props.cardIndex >= props.totalCards - 5) {
    emit('load-more')
  }
  emit('next-card')
}

let touchStartX = 0
let touchStartY = 0

const onTouchStart = (e) => {
  if (e.touches.length !== 1) return
  touchStartX = e.touches[0].clientX
  touchStartY = e.touches[0].clientY
}

const onTouchEnd = (e) => {
  if (e.changedTouches.length !== 1) return
  const dx = e.changedTouches[0].clientX - touchStartX
  const dy = e.changedTouches[0].clientY - touchStartY
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    if (dx < 0) handleSwipeLeft()
    else handleSwipeRight()
  }
}

const handleSwipeLeft = () => {
  const selection = window.getSelection()
  if (selection && selection.toString().length > 0) return

  if (props.cardIndex !== props.totalCards - 1) {
    handleNextCard()
  }
}

const handleSwipeRight = () => {
  const selection = window.getSelection()
  if (selection && selection.toString().length > 0) return

  if (props.cardIndex !== 0) {
    emit('prev-card')
  }
}

const openReportDialog = () => {
  reportReason.value = ''
  isReportDialogOpen.value = true
}

const submitReport = async () => {
  if (!reportReason.value.trim()) return

  isSubmittingReport.value = true
  try {
    const response = await apiFetch('/api/reports/translation', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        cardId: props.card.baseId,
        reason: reportReason.value.trim(),
      }),
    })
    const data = await response.json()
    if (!response.ok) {
      throw new Error(data.error || '提交失败')
    }
    triggerSnackbar('回报提交成功，感谢您的帮助！', 'success')
    isReportDialogOpen.value = false
  } catch (error) {
    triggerSnackbar(`提交失败: ${error.message || '未知错误'}`, 'error')
  } finally {
    isSubmittingReport.value = false
  }
}
</script>

<style scoped>
#card-detail {
  background-color: rgb(var(--ui-surface));
  color: rgba(var(--ui-on-surface), var(--ui-high-emphasis-opacity));
  -webkit-overflow-scrolling: touch;
}

@media (min-width: 960px) {
  #card-detail {
    transform: translateZ(0);
  }
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.v-card-title.text-wrap {
  white-space: normal;
}

.close-button {
  position: fixed;
  top: 12px;
  right: 12px;
  z-index: 15;
  background-color: rgba(0, 0, 0, 0.6) !important;
  color: white !important;
}

.download-text-button {
  position: absolute;
  bottom: 102px;
  right: 8px;
  z-index: 1;
  background-color: rgba(0, 0, 0, 0.6) !important;
  color: white !important;
  transition: opacity 0.2s ease-out;
}

.copy-card-button {
  position: absolute;
  bottom: 55px;
  right: 8px;
  z-index: 1;
  background-color: rgba(0, 0, 0, 0.6) !important;
  color: white !important;
  transition: opacity 0.2s ease-out;
}

.download-card-button {
  position: absolute;
  bottom: 8px;
  right: 8px;
  z-index: 1;
  background-color: rgba(0, 0, 0, 0.6) !important;
  color: white !important;
  transition: opacity 0.2s ease-out;
}

.nav-button-left,
.nav-button-right {
  position: fixed;
  top: 50%;
  transform: translateY(-50%);
  background-color: rgba(0, 0, 0, 0.6) !important;
  color: white !important;
  z-index: 15;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease-out;
}

.show-nav .nav-button-left,
.show-nav .nav-button-right {
  opacity: 1;
  pointer-events: auto;
}

.nav-button-left {
  left: 12px;
}

.nav-button-right {
  right: 12px;
}

.nav-button-left.v-btn--disabled,
.nav-button-right.v-btn--disabled {
  pointer-events: auto;
  cursor: default;
}

@media (max-width: 959px) {
  .nav-button-left,
  .nav-button-right {
    top: min(calc(16px + (min(100vw, 400px) - 32px) * 559 / 400 + 24px), calc(100% - 56px));
    bottom: auto;
  }
}

@media (min-width: 960px) {
  .close-button {
    position: absolute;
    top: 12px;
    right: 12px;
  }

  .nav-button-left,
  .nav-button-right {
    position: absolute;
    top: 50%;
    bottom: auto;
  }
}

@media (min-width: 1280px) {
  .nav-button-left {
    left: -56px;
  }

  .nav-button-right {
    right: -56px;
  }
}

.image-wrapper {
  position: relative;
  overflow: visible;
  border-radius: 20px;
}

@media (hover: hover) and (pointer: fine) {
  .nav-button-left,
  .nav-button-right {
    opacity: 1;
    pointer-events: auto;
  }

  .image-wrapper {
    isolation: isolate;
  }

  .image-wrapper .download-text-button,
  .image-wrapper .copy-card-button,
  .image-wrapper .download-card-button {
    opacity: 0;
  }

  .image-wrapper:hover .download-text-button,
  .image-wrapper:hover .copy-card-button,
  .image-wrapper:hover .download-card-button {
    opacity: 1;
  }

  .image-wrapper::after {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border-radius: 20px;
    opacity: 0;
    z-index: -1;
    box-shadow: 0 0 16px 4px rgba(255, 255, 255, 0.7);
    transform: translateZ(0);
    transition: opacity 0.3s ease-out;
    pointer-events: none;
    -webkit-backface-visibility: hidden;
    backface-visibility: hidden;
  }

  .image-wrapper.light-mode-glowing-border::after {
    box-shadow: 0 0 16px 4px rgba(0, 0, 0, 0.4);
  }

  .image-wrapper:hover::after {
    opacity: 0.8;
  }

  .image-wrapper:hover .card-image {
    transform: scale(1.02);
  }
}

.card-image {
  transition: transform 0.3s ease-out;
  border-radius: 20px;
}

.card-image :deep(img) {
  transform: scale(1.005);
  transform-origin: center;
}

.image-container {
  padding: 16px;
  width: 100%;
  max-width: 400px;
  align-self: center;
  position: relative;
}

@media (min-width: 960px) {
  .image-container {
    width: 38%;
    max-width: 380px;
    padding: 20px;
  }
}

.linked-cards-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  width: 100%;
}

@media (max-width: 959px) {
  .linked-cards-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
}

@media (max-width: 599px) {
  .linked-cards-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
}

.native-chip-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.native-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  height: 28px;
  padding: 0 12px 0 10px;
  border: 1px solid rgba(var(--ui-on-surface), 0.2);
  border-radius: 9999px;
  font-size: 14px;
  line-height: 1;
  user-select: none;
  cursor: pointer;
  background-color: transparent;
  color: rgba(var(--ui-on-surface), 0.7);
  contain: layout paint style;
  transition:
    border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1),
    color 0.2s cubic-bezier(0.4, 0, 0.2, 1),
    transform 0.1s ease;
  vertical-align: middle;
}

.native-chip:not(.native-chip--static):hover {
  border-color: rgba(var(--ui-on-surface), 0.45);
  color: rgba(var(--ui-on-surface), 0.87);
}

.native-chip:not(.native-chip--static):active {
  transform: scale(0.96);
}

.native-chip--selected,
.native-chip--selected:not(.native-chip--static):hover {
  border-color: currentColor;
}

.native-chip::before {
  content: '';
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.4;
  transition:
    opacity 0.2s ease,
    transform 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.native-chip--selected::before {
  opacity: 1;
  transform: scale(1.15);
}

.native-chip--static {
  cursor: default;
}

.native-chip:focus-visible {
  outline: 2px solid rgb(var(--ui-primary));
  outline-offset: 1px;
}
</style>
