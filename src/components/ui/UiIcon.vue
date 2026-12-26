<template>
  <component
    :is="icon"
    v-if="isComponentIcon"
    class="inline-block shrink-0 align-middle"
    :style="iconStyle"
    aria-hidden="true"
  />
  <span
    v-else-if="icon"
    class="inline-block shrink-0 align-middle leading-none"
    :class="icon"
    :style="iconStyle"
    aria-hidden="true"
  />
  <span
    v-else
    class="inline-flex items-center justify-center shrink-0 leading-none"
    :style="iconStyle"
  >
    <slot />
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const SIZE_MAP = {
  'x-small': 16,
  'small': 20,
  'default': 24,
  'large': 28,
  'x-large': 36,
}

const props = defineProps({
  icon: {
    type: [String, Object, Function],
    default: '',
  },
  size: {
    type: [String, Number],
    default: 'default',
  },
  color: {
    type: String,
    default: '',
  },
})

const isComponentIcon = computed(() => Boolean(props.icon) && typeof props.icon !== 'string')

const resolvedSize = computed(() => {
  if (typeof props.size === 'number') return `${props.size}px`
  if (SIZE_MAP[props.size]) return `${SIZE_MAP[props.size]}px`
  if (/^\d+$/.test(props.size)) return `${props.size}px`
  return props.size || '24px'
})

const iconStyle = computed(() => {
  const s = resolvedSize.value
  const style = {
    width: s,
    height: s,
    fontSize: s,
  }
  const c = resolveColor(props.color)
  if (c) style.color = c
  return style
})
</script>
