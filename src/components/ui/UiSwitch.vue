<template>
  <label
    class="inline-flex items-center gap-2.5 select-none"
    :class="disabled ? 'opacity-45 pointer-events-none' : 'cursor-pointer'"
  >
    <button
      type="button"
      role="switch"
      :aria-checked="Boolean(modelValue)"
      :disabled="disabled"
      class="relative inline-flex items-center w-11 h-6 rounded-pill border-0 p-0.5 transition-colors duration-200 cursor-pointer shrink-0 ui-focus-ring"
      :style="trackStyle"
      @click="toggle"
    >
      <span
        class="inline-block w-5 h-5 rounded-circle bg-white shadow transition-transform duration-200"
        :style="{ transform: modelValue ? 'translateX(20px)' : 'translateX(0)' }"
      />
    </button>
    <span v-if="label || $slots.label" class="text-sm text-high-emphasis">
      <slot name="label">{{ label }}</slot>
    </span>
  </label>
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  label: {
    type: String,
    default: '',
  },
  color: {
    type: String,
    default: 'primary',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue'])

const trackStyle = computed(() => ({
  backgroundColor: props.modelValue
    ? resolveColor(props.color) || 'rgb(var(--ui-primary))'
    : 'rgba(var(--ui-on-surface), 0.25)',
}))

const toggle = () => {
  if (!props.disabled) emit('update:modelValue', !props.modelValue)
}
</script>
