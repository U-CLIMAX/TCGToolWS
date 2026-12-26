<template>
  <div class="w-full">
    <label
      v-if="label"
      :for="inputId"
      class="block text-caption text-medium-emphasis mb-1 select-none"
    >
      {{ label }}
    </label>
    <div
      class="relative flex-1 flex flex-col border border-solid transition-colors duration-150"
      :class="[
        roundedClass,
        variant === 'solo' || variant === 'solo-filled'
          ? 'bg-[rgba(var(--ui-on-surface),0.05)] border-transparent'
          : 'bg-transparent',
        { 'opacity-50 pointer-events-none': disabled },
      ]"
      :style="borderStyle"
    >
      <textarea
        :id="inputId"
        ref="textareaEl"
        :value="modelValue ?? ''"
        :placeholder="placeholder"
        :rows="rows"
        :disabled="disabled"
        :readonly="readonly"
        :maxlength="maxlength"
        class="block w-full bg-transparent border-0 outline-none text-high-emphasis text-sm placeholder:text-disabled px-3 py-2 leading-relaxed themed-scrollbar"
        :class="noResize ? 'flex-1 resize-none' : 'resize-y'"
        @input="onInput"
        @focus="isFocused = true"
        @blur="onBlur"
      />
    </div>

    <div
      v-if="!hideDetails && (errorMessage || hint || counter)"
      class="flex items-center justify-between gap-2 mt-1 px-1 min-h-4 text-caption"
    >
      <span :class="hasError ? 'text-error' : 'text-medium-emphasis'" class="truncate">
        {{ errorMessage || hint }}
      </span>
      <span v-if="counter" class="text-disabled shrink-0">
        {{ String(modelValue ?? '').length
        }}<template v-if="typeof counter === 'number'"> / {{ counter }}</template>
      </span>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useFieldValidation } from '@/composables/useFormValidation'
import { resolveColor } from '@/utils/colorPalette'
import { getRoundedClass } from '@/utils/uiClasses'

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  label: {
    type: String,
    default: '',
  },
  placeholder: {
    type: String,
    default: '',
  },
  rows: {
    type: [Number, String],
    default: 3,
  },
  autoGrow: {
    type: Boolean,
    default: false,
  },
  noResize: {
    type: Boolean,
    default: false,
  },
  variant: {
    type: String,
    default: 'outlined',
  },
  rounded: {
    type: String,
    default: 'lg',
  },
  color: {
    type: String,
    default: 'primary',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  readonly: {
    type: Boolean,
    default: false,
  },
  maxlength: {
    type: [Number, String],
    default: undefined,
  },
  counter: {
    type: [Boolean, Number],
    default: false,
  },
  hint: {
    type: String,
    default: '',
  },
  hideDetails: {
    type: Boolean,
    default: false,
  },
  rules: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits(['update:modelValue', 'blur'])

const inputId = useId()
const textareaEl = ref(null)
const isFocused = ref(false)

const { errorMessage, hasError, validate, resetValidation } = useFieldValidation(
  () => props.modelValue,
  () => props.rules,
  inputId
)

const roundedClass = computed(() => getRoundedClass(props.rounded, 'rounded-lg'))

const borderStyle = computed(() => {
  if (hasError.value) return { borderColor: 'rgb(var(--ui-error))' }
  if (isFocused.value) return { borderColor: resolveColor(props.color) || 'rgb(var(--ui-primary))' }
  return { borderColor: 'rgba(var(--ui-border-color), 0.22)' }
})

const resizeHeight = () => {
  if (!props.autoGrow || !textareaEl.value) return
  textareaEl.value.style.height = 'auto'
  textareaEl.value.style.height = `${textareaEl.value.scrollHeight}px`
}

// Keep autoGrow height synced when modelValue updates externally
watch(
  () => props.modelValue,
  () => {
    if (props.autoGrow) nextTick(resizeHeight)
  },
  { immediate: true }
)

const onInput = (event) => {
  emit('update:modelValue', event.target.value)
  if (props.autoGrow) resizeHeight()
  if (hasError.value) validate()
}

const onBlur = (event) => {
  isFocused.value = false
  if (props.rules.length > 0) validate()
  emit('blur', event)
}

defineExpose({
  focus: () => textareaEl.value?.focus(),
  validate,
  resetValidation,
})
</script>
