<template>
  <div
    class="inline-flex items-center justify-center gap-4"
    :class="legendPosition === 'bottom' ? 'flex-col' : 'flex-row flex-wrap'"
  >
    <div
      class="relative inline-flex items-center justify-center shrink-0"
      :style="{ width: `${size}px`, height: `${size}px` }"
    >
      <svg :width="size" :height="size" viewBox="0 0 100 100" class="-rotate-90 overflow-visible">
        <circle
          cx="50"
          cy="50"
          :r="radius"
          fill="none"
          stroke="rgba(var(--ui-on-surface), 0.08)"
          :stroke-width="strokeWidth"
        />
        <circle
          v-for="seg in segments"
          :key="seg.key"
          cx="50"
          cy="50"
          :r="radius"
          fill="none"
          :stroke="seg.color"
          :stroke-width="strokeWidth"
          :stroke-dasharray="`${seg.dashLength} ${circumference}`"
          :stroke-dashoffset="-seg.dashOffset"
          :stroke-linecap="rounded ? 'round' : 'butt'"
          class="transition-all duration-500 ease-out"
        />
      </svg>

      <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
        <slot name="center" />
      </div>
    </div>

    <slot name="legend" :items="legendItems" :toggle="toggleItem" :is-active="isItemActive" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const props = defineProps({
  items: {
    type: Array,
    default: () => [],
  },
  itemKey: {
    type: String,
    default: 'id',
  },
  size: {
    type: Number,
    default: 200,
  },
  innerCut: {
    type: [Number, String],
    default: 70,
  },
  gap: {
    type: [Number, String],
    default: 2,
  },
  rounded: {
    type: [Boolean, Number, String],
    default: false,
  },
  legendPosition: {
    type: String,
    default: 'right', // right | bottom
  },
  reveal: {
    type: Boolean,
    default: true,
  },
})

const hiddenKeys = ref(new Set())
const revealed = ref(!props.reveal)

onMounted(() => {
  if (props.reveal) {
    requestAnimationFrame(() => {
      revealed.value = true
    })
  }
})

const innerCutRatio = computed(() => Math.min(90, Math.max(10, Number(props.innerCut) || 70)) / 100)
const strokeWidth = computed(() => (1 - innerCutRatio.value) * 46)
const radius = computed(() => 46 - strokeWidth.value / 2)
const circumference = computed(() => 2 * Math.PI * radius.value)

const legendItems = computed(() =>
  props.items.map((raw, idx) => ({
    ...raw,
    key: raw[props.itemKey] ?? idx,
  }))
)

const isItemActive = (item) => !hiddenKeys.value.has(item.key)

const toggleItem = (item) => {
  const next = new Set(hiddenKeys.value)
  if (next.has(item.key)) next.delete(item.key)
  else next.add(item.key)
  hiddenKeys.value = next
}

const segments = computed(() => {
  const active = legendItems.value.filter(
    (i) => !hiddenKeys.value.has(i.key) && Number(i.value) > 0
  )
  const total = active.reduce((sum, i) => sum + Number(i.value), 0)
  if (total <= 0) return []

  const gapLen = active.length > 1 ? Number(props.gap) || 0 : 0
  const usable = Math.max(0, circumference.value - gapLen * active.length)
  let offset = 0

  return active.map((item) => {
    const len = revealed.value ? (Number(item.value) / total) * usable : 0
    const seg = {
      key: item.key,
      color: resolveColor(item.color) || item.color || 'rgb(var(--ui-primary))',
      dashLength: Math.max(0, len),
      dashOffset: offset,
    }
    offset += len + gapLen
    return seg
  })
})
</script>
