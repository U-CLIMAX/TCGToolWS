<template>
  <span
    role="progressbar"
    class="inline-flex items-center justify-center relative shrink-0"
    :style="{ width: `${size}px`, height: `${size}px`, color: resolvedColor }"
  >
    <svg class="w-full h-full" :class="{ 'ui-spinner-rotate': indeterminate }" viewBox="0 0 40 40">
      <circle
        cx="20"
        cy="20"
        :r="radius"
        fill="none"
        stroke="currentColor"
        :stroke-width="strokeWidth"
        opacity="0.2"
      />
      <circle
        cx="20"
        cy="20"
        :r="radius"
        fill="none"
        stroke="currentColor"
        :stroke-width="strokeWidth"
        stroke-linecap="round"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="dashOffset"
        transform="rotate(-90 20 20)"
      />
    </svg>
    <span v-if="$slots.default" class="absolute inset-0 flex items-center justify-center">
      <slot />
    </span>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const props = defineProps({
  size: {
    type: [Number, String],
    default: 32,
  },
  width: {
    type: [Number, String],
    default: 3,
  },
  color: {
    type: String,
    default: 'primary',
  },
  indeterminate: {
    type: Boolean,
    default: false,
  },
  modelValue: {
    type: [Number, String],
    default: 0,
  },
})

const strokeWidth = computed(() => {
  const ratio = 40 / (Number(props.size) || 32)
  return Math.max(2, (Number(props.width) || 3) * ratio)
})

const radius = computed(() => 20 - strokeWidth.value / 2 - 1)
const circumference = computed(() => 2 * Math.PI * radius.value)
const dashOffset = computed(() => {
  if (props.indeterminate) return circumference.value * 0.72
  const pct = Math.min(100, Math.max(0, Number(props.modelValue) || 0))
  return circumference.value * (1 - pct / 100)
})
const resolvedColor = computed(() => resolveColor(props.color) || 'currentColor')
</script>

<style scoped>
.ui-spinner-rotate {
  animation: ui-circ-spin 0.9s linear infinite;
}

@keyframes ui-circ-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
