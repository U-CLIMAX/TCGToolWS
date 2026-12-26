<template>
  <div
    role="progressbar"
    :aria-valuenow="indeterminate ? undefined : clampedValue"
    aria-valuemin="0"
    aria-valuemax="100"
    class="relative w-full overflow-hidden"
    :class="rounded ? 'rounded-pill' : ''"
    :style="{ height: `${height}px`, backgroundColor: trackColor }"
  >
    <div
      class="h-full transition-[width] duration-200 ease-out"
      :class="[rounded ? 'rounded-pill' : '', { 'ui-progress-indeterminate': indeterminate }]"
      :style="barStyle"
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const props = defineProps({
  modelValue: {
    type: [Number, String],
    default: 0,
  },
  color: {
    type: String,
    default: 'primary',
  },
  bgColor: {
    type: String,
    default: '',
  },
  height: {
    type: [Number, String],
    default: 4,
  },
  indeterminate: {
    type: Boolean,
    default: false,
  },
  rounded: {
    type: Boolean,
    default: false,
  },
})

const clampedValue = computed(() => Math.min(100, Math.max(0, Number(props.modelValue) || 0)))
const trackColor = computed(() =>
  props.bgColor ? resolveColor(props.bgColor) : resolveColor(props.color, 0.2)
)

const barStyle = computed(() => ({
  width: props.indeterminate ? '40%' : `${clampedValue.value}%`,
  backgroundColor: resolveColor(props.color),
}))
</script>

<style scoped>
.ui-progress-indeterminate {
  position: absolute;
  left: 0;
  top: 0;
  animation: ui-progress-slide 1.4s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

@keyframes ui-progress-slide {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(350%);
  }
}
</style>
