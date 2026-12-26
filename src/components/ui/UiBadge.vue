<template>
  <span class="relative inline-flex shrink-0 align-middle">
    <slot />
    <span
      v-if="modelValue"
      class="absolute z-1 inline-flex items-center justify-center rounded-pill pointer-events-none font-bold leading-none"
      :class="dot ? 'w-2 h-2' : 'min-w-5 h-5 px-1 text-[11px]'"
      :style="badgeStyle"
    >
      <template v-if="!dot">{{ content }}</template>
    </span>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor, resolveOnColor } from '@/utils/colorPalette'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: true,
  },
  content: {
    type: [String, Number],
    default: '',
  },
  dot: {
    type: Boolean,
    default: false,
  },
  color: {
    type: String,
    default: 'primary',
  },
  offsetX: {
    type: [Number, String],
    default: 0,
  },
  offsetY: {
    type: [Number, String],
    default: 0,
  },
})

const badgeStyle = computed(() => {
  const inset = props.dot ? 3 : 9
  return {
    top: `${Number(props.offsetY) - inset}px`,
    right: `${Number(props.offsetX) - inset}px`,
    backgroundColor: resolveColor(props.color),
    color: resolveOnColor(props.color),
  }
})
</script>
