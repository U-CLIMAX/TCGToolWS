<template>
  <div
    class="inline-flex items-center justify-center overflow-hidden shrink-0 select-none align-middle"
    :class="roundedClass"
    :style="avatarStyle"
  >
    <img v-if="image" :src="image" class="w-full h-full object-cover" alt="" />
    <UiIcon v-else-if="icon" :icon="icon" :size="Math.round(numericSize * 0.56)" />
    <slot v-else />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor, resolveOnColor } from '@/utils/colorPalette'
import { getRoundedClass } from '@/utils/uiClasses'

const SIZE_MAP = {
  'x-small': 24,
  'small': 32,
  'default': 40,
  'large': 48,
  'x-large': 56,
}

const props = defineProps({
  size: {
    type: [Number, String],
    default: 40,
  },
  color: {
    type: String,
    default: '',
  },
  variant: {
    type: String,
    default: 'flat', // flat | tonal | outlined
  },
  rounded: {
    type: String,
    default: 'circle',
  },
  image: {
    type: String,
    default: '',
  },
  icon: {
    type: [String, Object, Function],
    default: '',
  },
})

const numericSize = computed(() => {
  if (typeof props.size === 'number') return props.size
  if (SIZE_MAP[props.size]) return SIZE_MAP[props.size]
  const n = parseInt(props.size, 10)
  return Number.isNaN(n) ? 40 : n
})

const roundedClass = computed(() => getRoundedClass(props.rounded, 'rounded-circle'))

const avatarStyle = computed(() => {
  const px = `${numericSize.value}px`
  const style = { width: px, height: px }
  if (!props.color) return style
  if (props.variant === 'tonal') {
    style.backgroundColor = resolveColor(props.color, 0.16)
    style.color = resolveColor(props.color)
  } else if (props.variant === 'outlined') {
    style.border = `1px solid ${resolveColor(props.color)}`
    style.color = resolveColor(props.color)
  } else {
    style.backgroundColor = resolveColor(props.color)
    style.color = resolveOnColor(props.color)
  }
  return style
})
</script>
