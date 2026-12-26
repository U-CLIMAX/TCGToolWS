<template>
  <label
    class="inline-flex items-center gap-2 select-none"
    :class="disabled ? 'opacity-45 pointer-events-none' : 'cursor-pointer'"
  >
    <span class="relative inline-flex items-center justify-center w-5 h-5 shrink-0">
      <input
        type="checkbox"
        :checked="Boolean(modelValue)"
        :disabled="disabled"
        class="peer sr-only"
        @change="emit('update:modelValue', $event.target.checked)"
      />
      <span
        class="inline-flex items-center justify-center w-4.5 h-4.5 rounded-sm border-2 border-solid transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-primary peer-focus-visible:outline-offset-1"
        :style="boxStyle"
      >
        <span v-if="modelValue" class="i-mdi:check text-[14px] text-white" />
        <span v-else-if="indeterminate" class="i-mdi:minus text-[14px] text-white" />
      </span>
    </span>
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
  indeterminate: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue'])

const isActive = computed(() => props.modelValue || props.indeterminate)

const boxStyle = computed(() => {
  const c = resolveColor(props.color) || 'rgb(var(--ui-primary))'
  if (isActive.value) {
    return { backgroundColor: c, borderColor: c }
  }
  return {
    backgroundColor: 'transparent',
    borderColor: 'rgba(var(--ui-on-surface), 0.45)',
  }
})
</script>
