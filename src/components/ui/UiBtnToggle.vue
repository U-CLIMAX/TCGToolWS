<template>
  <div
    role="group"
    class="ui-btn-toggle inline-flex items-stretch overflow-hidden"
    :class="[
      roundedClass,
      divided ? 'divide-x divide-[rgba(var(--ui-border-color),var(--ui-border-opacity))]' : '',
      variant === 'outlined' ? 'ui-border' : '',
    ]"
  >
    <slot />
  </div>
</template>

<script setup>
import { computed, provide } from 'vue'
import { getRoundedClass } from '@/utils/uiClasses'

const BTN_TOGGLE_KEY = Symbol.for('ui-btn-toggle')

const props = defineProps({
  modelValue: {
    type: [String, Number, Boolean, Array, Object],
    default: undefined,
  },
  multiple: {
    type: Boolean,
    default: false,
  },
  mandatory: {
    type: Boolean,
    default: false,
  },
  color: {
    type: String,
    default: 'primary',
  },
  variant: {
    type: String,
    default: 'outlined',
  },
  rounded: {
    type: String,
    default: '',
  },
  divided: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue'])

const roundedClass = computed(() => getRoundedClass(props.rounded, ''))

const isSelected = (val) => {
  if (props.multiple) {
    return Array.isArray(props.modelValue) && props.modelValue.includes(val)
  }
  return props.modelValue === val
}

const toggle = (val) => {
  if (props.multiple) {
    const arr = Array.isArray(props.modelValue) ? [...props.modelValue] : []
    const idx = arr.indexOf(val)
    if (idx !== -1) {
      if (props.mandatory && arr.length <= 1) return
      arr.splice(idx, 1)
    } else {
      arr.push(val)
    }
    emit('update:modelValue', arr)
    return
  }

  if (props.modelValue === val) {
    if (props.mandatory) return
    emit('update:modelValue', undefined)
  } else {
    emit('update:modelValue', val)
  }
}

provide(BTN_TOGGLE_KEY, {
  isSelected,
  toggle,
  color: computed(() => props.color),
})
</script>

<style>
:where(.ui-btn-toggle) {
  border-radius: 8px;
}
</style>
