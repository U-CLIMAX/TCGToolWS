<template>
  <div class="w-full min-w-0">
    <label
      v-if="label"
      :for="inputId"
      class="block text-caption text-medium-emphasis mb-1 select-none"
    >
      {{ label }}
    </label>
    <div
      class="ui-field relative flex items-center gap-2 transition-all duration-150"
      :class="[
        containerDensityClass,
        roundedClass,
        variantClass,
        {
          'opacity-50 pointer-events-none': disabled,
        },
      ]"
      :style="fieldStyle"
    >
      <slot name="prepend-inner">
        <UiIcon
          v-if="prependInnerIcon"
          :icon="prependInnerIcon"
          :size="20"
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
        class="w-full min-w-0 flex-1 bg-transparent border-0 outline-none placeholder:text-medium-emphasis"
        :class="inputTextClass"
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
        <span class="i-mdi:close-circle text-[18px]" />
      </button>

      <slot name="append-inner">
        <button
          v-if="appendInnerIcon"
          type="button"
          class="inline-flex items-center justify-center rounded-circle border-0 bg-transparent text-medium-emphasis hover:text-high-emphasis cursor-pointer p-0.5 shrink-0"
          @click="emit('click:append-inner')"
        >
          <UiIcon :icon="appendInnerIcon" :size="20" />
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
import { resolveColor, resolveOnColor } from '@/utils/colorPalette'
import { getRoundedClass } from '@/utils/uiClasses'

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
  bgColor: {
    type: String,
    default: '',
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

const isUnderlined = computed(() => props.variant === 'underlined')
const isBorderlessFill = computed(
  () => props.variant === 'solo' || props.variant === 'solo-filled' || props.variant === 'filled'
)

const containerDensityClass = computed(() => {
  if (isUnderlined.value) {
    return props.density === 'compact' ? 'h-9 px-0' : 'h-11 px-0'
  }
  if (props.density === 'compact') return 'h-10 px-3.5'
  if (props.density === 'comfortable') return 'h-12 px-4'
  return 'h-13 px-4'
})

const inputTextClass = computed(() => {
  const size = props.density === 'compact' ? 'text-[14px]' : 'text-base'
  return props.bgColor ? size : `${size} text-high-emphasis`
})

const roundedClass = computed(() =>
  isUnderlined.value ? 'rounded-none' : getRoundedClass(props.rounded, 'rounded-lg')
)

const variantClass = computed(() => {
  if (isUnderlined.value) {
    return 'border-0 border-b border-solid bg-transparent'
  }
  if (props.variant === 'solo-filled' || props.variant === 'filled') {
    return 'border border-solid border-transparent bg-[rgba(var(--ui-on-surface),0.05)] hover:bg-[rgba(var(--ui-on-surface),0.08)]'
  }
  if (props.variant === 'solo') {
    return 'border border-solid border-transparent bg-surface elevation-1'
  }
  if (props.variant === 'plain') {
    return 'border-0 bg-transparent'
  }
  return 'border border-solid bg-transparent hover:border-[rgba(var(--ui-on-surface),0.55)]'
})

const fieldStyle = computed(() => {
  const style = {}
  if (props.bgColor) {
    style.backgroundColor = resolveColor(props.bgColor)
    style.color = resolveOnColor(props.bgColor)
  }
  const activeColor = resolveColor(props.color) || 'rgb(var(--ui-primary))'
  if (props.variant === 'plain') {
    return style
  }
  if (isUnderlined.value) {
    if (hasError.value) {
      style.borderBottomColor = 'rgb(var(--ui-error))'
      style.boxShadow = '0 1px 0 0 rgb(var(--ui-error))'
    } else if (isFocused.value) {
      style.borderBottomColor = activeColor
      style.boxShadow = `0 1px 0 0 ${activeColor}`
    } else {
      style.borderBottomColor = 'rgba(var(--ui-on-surface), 0.34)'
    }
    return style
  }
  if (isBorderlessFill.value) {
    if (hasError.value) {
      style.borderColor = 'rgb(var(--ui-error))'
    } else if (isFocused.value) {
      style.borderColor = 'transparent'
      style.boxShadow = `inset 0 0 0 1.5px ${activeColor}`
    }
    return style
  }
  if (hasError.value) {
    style.borderColor = 'rgb(var(--ui-error))'
  } else if (isFocused.value) {
    style.borderColor = activeColor
    style.boxShadow = `inset 0 0 0 1px ${activeColor}`
  } else {
    style.borderColor = 'rgba(var(--ui-on-surface), 0.28)'
  }
  return style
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
