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
      class="relative flex items-center gap-1.5 border border-solid transition-colors duration-150"
      :class="[
        containerDensityClass,
        roundedClass,
        variantClass,
        {
          'opacity-50 pointer-events-none': disabled,
        },
      ]"
      :style="borderStyle"
    >
      <slot name="prepend-inner">
        <UiIcon
          v-if="prependInnerIcon"
          :icon="prependInnerIcon"
          :size="18"
          class="text-medium-emphasis shrink-0"
        />
      </slot>

      <input
        :id="inputId"
        ref="inputEl"
        :type="type"
        :value="modelValue ?? ''"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :autocomplete="autocomplete"
        :autofocus="autofocus"
        :maxlength="maxlength"
        :inputmode="inputmode"
        class="w-full min-w-0 flex-1 bg-transparent border-0 outline-none text-high-emphasis text-sm placeholder:text-disabled"
        @input="onInput"
        @focus="onFocus"
        @blur="onBlur"
        @keydown="emit('keydown', $event)"
      />

      <button
        v-if="clearable && hasValue && !disabled && !readonly"
        type="button"
        class="inline-flex items-center justify-center rounded-circle border-0 bg-transparent text-medium-emphasis hover:text-high-emphasis cursor-pointer p-0.5 shrink-0"
        aria-label="清除"
        @click="onClear"
      >
        <span class="i-mdi:close-circle text-[16px]" />
      </button>

      <slot name="append-inner">
        <button
          v-if="appendInnerIcon"
          type="button"
          class="inline-flex items-center justify-center rounded-circle border-0 bg-transparent text-medium-emphasis hover:text-high-emphasis cursor-pointer p-0.5 shrink-0"
          @click="emit('click:append-inner')"
        >
          <UiIcon :icon="appendInnerIcon" :size="18" />
        </button>
      </slot>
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
import { computed, ref, useId } from 'vue'
import { useFieldValidation } from '@/composables/useFormValidation'
import { resolveColor } from '@/utils/colorPalette'

const props = defineProps({
  modelValue: {
    type: [String, Number],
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
  type: {
    type: String,
    default: 'text',
  },
  variant: {
    type: String,
    default: 'outlined', // outlined | solo | solo-filled | filled | plain
  },
  density: {
    type: String,
    default: 'default', // default | comfortable | compact
  },
  rounded: {
    type: String,
    default: 'lg',
  },
  color: {
    type: String,
    default: 'primary',
  },
  prependInnerIcon: {
    type: [String, Object, Function],
    default: '',
  },
  appendInnerIcon: {
    type: [String, Object, Function],
    default: '',
  },
  clearable: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  readonly: {
    type: Boolean,
    default: false,
  },
  autofocus: {
    type: Boolean,
    default: false,
  },
  autocomplete: {
    type: String,
    default: undefined,
  },
  inputmode: {
    type: String,
    default: undefined,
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

const emit = defineEmits([
  'update:modelValue',
  'focus',
  'blur',
  'keydown',
  'click:clear',
  'click:append-inner',
])

const inputId = useId()
const inputEl = ref(null)
const isFocused = ref(false)

const { errorMessage, hasError, validate, resetValidation } = useFieldValidation(
  () => props.modelValue,
  () => props.rules,
  inputId
)

const hasValue = computed(() => props.modelValue !== '' && props.modelValue != null)

const containerDensityClass = computed(() => {
  if (props.density === 'compact') return 'h-9 px-2.5'
  if (props.density === 'comfortable') return 'h-10.5 px-3'
  return 'h-11.5 px-3'
})

const roundedClass = computed(() => `rounded-${props.rounded || 'lg'}`)

const variantClass = computed(() => {
  if (props.variant === 'solo' || props.variant === 'solo-filled') {
    return 'bg-[rgba(var(--ui-surface-light),0.75)]'
  }
  if (props.variant === 'filled') {
    return 'bg-[rgba(var(--ui-on-surface),0.06)]'
  }
  if (props.variant === 'plain') {
    return 'bg-transparent border-transparent'
  }
  return 'bg-[rgba(var(--ui-surface),0.45)]'
})

const borderStyle = computed(() => {
  if (props.variant === 'plain') return { borderColor: 'transparent' }
  if (hasError.value) return { borderColor: 'rgb(var(--ui-error))' }
  if (isFocused.value) return { borderColor: resolveColor(props.color) || 'rgb(var(--ui-primary))' }
  return { borderColor: 'rgba(var(--ui-border-color), 0.22)' }
})

const onInput = (event) => {
  const value = event.target.value
  emit('update:modelValue', value)
  if (hasError.value) {
    validate()
  }
}

const onFocus = (event) => {
  isFocused.value = true
  emit('focus', event)
}

const onBlur = (event) => {
  isFocused.value = false
  if (props.rules.length > 0) validate()
  emit('blur', event)
}

const onClear = () => {
  emit('update:modelValue', '')
  emit('click:clear')
  resetValidation()
}

defineExpose({
  focus: () => inputEl.value?.focus(),
  blur: () => inputEl.value?.blur(),
  validate,
  resetValidation,
})
</script>
