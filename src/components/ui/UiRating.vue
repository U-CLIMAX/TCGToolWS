<template>
  <div
    class="inline-flex items-center gap-0.5 select-none"
    role="radiogroup"
    @mouseleave="hoverValue = 0"
  >
    <button
      v-for="star in length"
      :key="star"
      type="button"
      :disabled="readonly"
      class="inline-flex items-center justify-center p-0.5 border-0 bg-transparent transition-transform duration-100"
      :class="readonly ? 'cursor-default' : 'cursor-pointer hover:scale-110'"
      :aria-label="`${star} 星`"
      @mouseenter="!readonly && (hoverValue = star)"
      @click="onSelect(star)"
    >
      <span
        :class="starIcon(star)"
        :style="{
          width: `${pixelSize}px`,
          height: `${pixelSize}px`,
          fontSize: `${pixelSize}px`,
          color:
            star <= activeValue || (halfIncrements && star - 0.5 <= activeValue)
              ? activeColor
              : inactiveColor,
        }"
      />
    </button>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const SIZE_MAP = {
  'x-small': 16,
  'small': 20,
  'default': 24,
  'large': 32,
  'x-large': 36,
}

const props = defineProps({
  modelValue: {
    type: Number,
    default: 0,
  },
  length: {
    type: Number,
    default: 5,
  },
  readonly: {
    type: Boolean,
    default: false,
  },
  clearable: {
    type: Boolean,
    default: false,
  },
  halfIncrements: {
    type: Boolean,
    default: false,
  },
  size: {
    type: [Number, String],
    default: 24,
  },
  color: {
    type: String,
    default: 'amber',
  },
  activeColor: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['update:modelValue'])

const hoverValue = ref(0)

const pixelSize = computed(() => {
  if (typeof props.size === 'number') return props.size
  return SIZE_MAP[props.size] || parseInt(props.size, 10) || 24
})

const activeValue = computed(() =>
  hoverValue.value > 0 ? hoverValue.value : props.modelValue || 0
)
const activeColor = computed(() => resolveColor(props.activeColor || props.color) || '#ffc107')
const inactiveColor = computed(
  () => resolveColor(props.color) || 'rgba(var(--ui-on-surface), 0.38)'
)

const starIcon = (star) => {
  if (activeValue.value >= star) return 'i-mdi:star'
  if (props.halfIncrements && activeValue.value >= star - 0.5) return 'i-mdi:star-half-full'
  return 'i-mdi:star-outline'
}

const onSelect = (star) => {
  if (props.readonly) return
  const next = props.clearable && props.modelValue === star ? 0 : star
  hoverValue.value = 0
  emit('update:modelValue', next)
}
</script>
