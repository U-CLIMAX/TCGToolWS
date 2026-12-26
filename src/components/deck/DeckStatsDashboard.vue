<template>
  <div v-if="allCards.length > 0" class="flex pb-4 items-center justify-center">
    <UiCard
      rounded="xxl"
      :elevation="2"
      :class="{ 'glass-sheet': hasBackgroundImage, 'px-10': smAndUp, 'w-full': !smAndUp }"
    >
      <!-- 桌面版：左右佈局 -->
      <div v-if="smAndUp" class="flex items-center justify-center">
        <!-- 左側：圓餅圖和圖例 -->
        <div class="flex-1 flex items-center justify-center p-6">
          <UiDonutChart
            :items="pieChartItems"
            legend-position="right"
            class="p-2"
            :gap="2"
            :inner-cut="70"
            item-key="id"
            rounded
            :size="250"
            reveal
          >
            <template #center>
              <div class="text-center">
                <div class="font-DINCond text-h2 font-black">
                  {{ totalCardCount }}
                </div>
                <div class="text-disabled text-body-2 mt-1">张卡</div>
              </div>
            </template>
            <template #legend="{ items, toggle, isActive }">
              <UiList class="bg-transparent" density="compact">
                <UiListItem
                  v-for="item in items"
                  :key="item.key"
                  link
                  class="px-2 my-0.5 gap-4"
                  :class="{ 'opacity-40': !isActive(item) }"
                  rounded="lg"
                  @click="toggle(item)"
                >
                  <template #prepend>
                    <UiAvatar :color="item.color" :size="20" rounded="circle" />
                  </template>
                  <span>{{ item.title }}</span>
                  <template #append>
                    <div class="font-DINCond font-bold">{{ item.value }}</div>
                  </template>
                </UiListItem>
              </UiList>
            </template>
          </UiDonutChart>
        </div>

        <UiDivider vertical />

        <!-- 右側：統計數據 -->
        <div class="flex flex-col justify-center p-6 min-w-[180px]">
          <div class="text-center px-4 py-4">
            <div class="font-DINCond text-h5 mb-1">{{ eventCardCount }}</div>
            <div class="text-body-2 text-disabled">事件卡</div>
          </div>
          <UiDivider />
          <div class="text-center px-4 py-4">
            <div class="font-DINCond text-h5 mb-1">{{ climaxCardCount }}</div>
            <div class="text-body-2 text-disabled">高潮卡</div>
          </div>
          <UiDivider />
          <div class="text-center px-4 py-4">
            <div class="font-DINCond text-h5 mb-1">{{ totalSoulCount }}</div>
            <div class="text-body-2 text-disabled">触发魂标</div>
          </div>
          <template v-if="totalPrice > 0">
            <UiDivider />
            <div class="text-center px-4 py-4">
              <div class="font-DINCond font-black text-h5 mb-1 text-currency">
                {{ totalPrice.toLocaleString() }}
              </div>
              <div class="text-body-2 text-disabled">参考总价 (JPY)</div>
            </div>
          </template>
        </div>
      </div>

      <!-- 移動端：上下佈局 -->
      <div v-else>
        <div class="flex flex-wrap items-center justify-center p-4">
          <UiDonutChart
            :items="pieChartItems"
            legend-position="bottom"
            class="p-2"
            :gap="2"
            :inner-cut="70"
            item-key="id"
            rounded
            :size="200"
            reveal
          >
            <template #center>
              <div class="text-center">
                <div class="text-h4 font-bold">
                  {{ totalCardCount }}
                </div>
                <div class="text-disabled text-body-2 mt-1">张卡</div>
              </div>
            </template>
            <template #legend="{ items, toggle, isActive }">
              <UiList class="bg-transparent" density="compact">
                <UiListItem
                  v-for="item in items"
                  :key="item.key"
                  :class="['px-2 my-0.5 gap-6', { 'opacity-40': !isActive(item) }]"
                  :title="item.title"
                  rounded="lg"
                  link
                  @click="toggle(item)"
                >
                  <template #prepend>
                    <UiAvatar :color="item.color" :size="20" rounded="circle" />
                  </template>
                  <template #append>
                    <div class="font-bold">{{ item.value }}</div>
                  </template>
                </UiListItem>
              </UiList>
            </template>
          </UiDonutChart>
        </div>
        <UiDivider />
        <div class="flex text-center py-4 px-2">
          <div class="flex-1 px-2">
            <div class="text-h5 font-bold mb-1">{{ eventCardCount }}</div>
            <div class="text-body-2 text-disabled">事件卡</div>
          </div>
          <UiDivider vertical />
          <div class="flex-1 px-2">
            <div class="text-h5 font-bold mb-1">{{ climaxCardCount }}</div>
            <div class="text-body-2 text-disabled">高潮卡</div>
          </div>
          <UiDivider vertical />
          <div class="flex-1 px-2">
            <div class="text-h5 font-bold mb-1">{{ totalSoulCount }}</div>
            <div class="text-body-2 text-disabled">触发魂标</div>
          </div>
        </div>
        <div v-if="totalPrice > 0" class="text-center pb-6 pt-0">
          <div class="text-h5 font-bold mb-1 text-currency font-DINCond">
            {{ totalPrice.toLocaleString() }}
          </div>
          <div class="text-body-2 text-disabled">参考总价 (JPY)</div>
        </div>
      </div>
    </UiCard>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useDisplay } from '@/composables/useDisplay'
import { useUIStore } from '@/stores/ui'
import { usePriceStore } from '@/stores/price'
import { getCardSeriesId } from '@/utils/card'
import { useColorExtractor } from '@/composables/useColorExtractor'

const props = defineProps({
  groupedCards: { type: Map, required: true },
  groupBy: { type: String, required: true },
})

const { smAndUp } = useDisplay()
const uiStore = useUIStore()
const priceStore = usePriceStore()

const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)
const backgroundImageSrc = computed(() => uiStore.backgroundImage?.src)

const { colors: adaptiveColors } = useColorExtractor(backgroundImageSrc)
const allCards = computed(() => Array.from(props.groupedCards.values()).flat())
const totalCardCount = computed(() => allCards.value.reduce((sum, card) => sum + card.quantity, 0))
const eventCardCount = computed(() =>
  allCards.value.filter((c) => c.type === '事件卡').reduce((s, c) => s + c.quantity, 0)
)
const climaxCardCount = computed(() =>
  allCards.value.filter((c) => c.type === '高潮卡').reduce((s, c) => s + c.quantity, 0)
)
const totalSoulCount = computed(() =>
  allCards.value.reduce((s, c) => s + c.quantity * (c.trigger_soul_count || 0), 0)
)
const totalPrice = computed(() =>
  allCards.value.reduce((sum, c) => {
    const infos = getCardSeriesId(c.cardIdPrefix)
    let p = null
    for (const info of infos) {
      const foundPrice = priceStore.getPrice(info.id, c.id)
      if (foundPrice) {
        p = foundPrice
        break
      }
    }
    return sum + (p ? p * c.quantity : 0)
  }, 0)
)

const addAlpha = (color, alpha) => {
  if (color.startsWith('rgba') || color.startsWith('hsla')) {
    return color
  }
  if (color.startsWith('rgb')) {
    return color.replace('rgb', 'rgba').replace(')', `, ${alpha})`)
  }
  if (color.startsWith('hsl')) {
    return color.replace('hsl', 'hsla').replace(')', `, ${alpha})`)
  }
  if (color.startsWith('#')) {
    const alphaHex = Math.round(alpha * 255)
      .toString(16)
      .padStart(2, '0')
    return `${color}${alphaHex}`
  }
  return color
}

const getPaletteForGroup = (groupName, count) => {
  const baseHSL = {
    blueGreen: { hStart: 170, hEnd: 190, sStart: 100, sEnd: 70, lStart: 25, lEnd: 75 },
    tealOrange: { hStart: 15, hEnd: 35, sStart: 100, sEnd: 80, lStart: 30, lEnd: 70 },
    purplePink: { hStart: 280, hEnd: 320, sStart: 50, sEnd: 65, lStart: 35, lEnd: 75 },
    brownYellow: { hStart: 30, hEnd: 50, sStart: 65, sEnd: 95, lStart: 20, lEnd: 80 },
  }

  const getPaletteKey = (groupName) => {
    switch (groupName) {
      case 'level':
        return 'blueGreen'
      case 'cost':
        return 'tealOrange'
      case 'type':
        return 'purplePink'
      default:
        return 'brownYellow'
    }
  }

  const config = baseHSL[getPaletteKey(groupName)]
  const colors = []

  for (let i = 0; i < count; i++) {
    const progress = count > 1 ? i / (count - 1) : 0
    const h = config.hStart + (config.hEnd - config.hStart) * progress
    const s = config.sStart + (config.sEnd - config.sStart) * progress
    const l = config.lStart + (config.lEnd - config.lStart) * progress
    colors.push(`hsl(${Math.round(h)}, ${s}%, ${l}%)`)
  }

  return colors
}
const pieChartItems = computed(() => {
  const groupCount = props.groupedCards.size
  const activePalette = getPaletteForGroup(props.groupBy, groupCount)

  const items = []
  let index = 0
  const colorMapping = {
    红色: '#E85D75',
    绿色: '#52B788',
    蓝色: '#4EA8DE',
    黄色: '#FFB703',
  }

  for (const [groupKey, groupCards] of props.groupedCards.entries()) {
    const totalQuantity = groupCards.reduce((sum, card) => sum + card.quantity, 0)
    let title = groupKey

    switch (props.groupBy) {
      case 'level':
        title = groupKey === 'CX' ? '高潮卡' : `等级 ${groupKey}`
        break
      case 'color':
        break
      case 'cost':
        title = `费用 ${groupKey}`
        break
    }

    let sliceColor
    if (hasBackgroundImage.value && uiStore.useAdaptiveColor && adaptiveColors.value.length === 0) {
      sliceColor = 'transparent'
    } else if (
      hasBackgroundImage.value &&
      uiStore.useAdaptiveColor &&
      adaptiveColors.value.length > 0
    ) {
      sliceColor = adaptiveColors.value[index % adaptiveColors.value.length]
    } else if (props.groupBy === 'color') {
      sliceColor = colorMapping[groupKey] || '#BDBDBD'
    } else {
      sliceColor = activePalette[index]
    }

    if (hasBackgroundImage.value) {
      sliceColor = addAlpha(sliceColor, 0.85)
    }
    items.push({ id: index, title, value: totalQuantity, color: sliceColor })
    index++
  }

  return items
})
</script>
