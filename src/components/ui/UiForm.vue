<template>
  <form novalidate @submit="onSubmit">
    <slot />
  </form>
</template>

<script setup>
import { provideFormValidation } from '@/composables/useFormValidation'

defineProps({
  modelValue: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits(['update:modelValue', 'submit'])

const { isValid, validate, resetValidation } = provideFormValidation((valid) => {
  emit('update:modelValue', valid)
})

const onSubmit = (event) => {
  emit('submit', event)
}

defineExpose({
  validate,
  resetValidation,
  isValid,
})
</script>
