<template>
  <div ref="rootRef" class="w-full min-w-0">
    <label v-if="label" class="block text-caption text-medium-emphasis mb-1 select-none">
      {{ label }}
    </label>

    <button
      ref="triggerRef"
      type="button"
      :disabled="disabled"
      class="w-full min-w-0 flex items-center gap-2 text-left transition-all duration-150 ui-focus-ring"
      :class="[
        densityClass,
        roundedClass,
        variantClass,
        disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer',
      ]"
      :style="fieldStyle"
      :aria-expanded="isOpen"
      aria-haspopup="listbox"
      @click="toggle"
      @keydown="onKeyDown"
    >
      <slot name="prepend-inner">
        <UiIcon
          v-if="prependInnerIcon"
          :icon="prependInnerIcon"
          :size="20"
          :class="bgColor ? 'opacity-85 shrink-0' : 'text-medium-emphasis shrink-0'"
        />
      </slot>

      <div class="min-w-0 flex-1 flex flex-wrap items-center gap-1" :class="valueTextClass">
        <template v-if="multiple && selectedItems.length > 0">
          <template v-for="(item, idx) in selectedItems" :key="item.value">
            <slot name="selection" :item="item" :index="idx">
              <UiChip
                v-if="chips"
                size="x-small"
                :closable="closableChips"
                @click:close="removeValue(item.value)"
              >
                {{ item.title }}
              </UiChip>
              <span v-else class="truncate"
                >{{ item.title }}<template v-if="idx < selectedItems.length - 1">, </template></span
              >
            </slot>
          </template>
        </template>
        <template v-else-if="!multiple && selectedSingle">
          <slot name="selection" :item="selectedSingle">
            <span class="truncate" :class="bgColor ? 'text-current' : 'text-high-emphasis'">{{
              selectedSingle.title
            }}</span>
          </slot>
        </template>
        <span
          v-else
          class="truncate"
          :class="bgColor ? 'text-current opacity-80' : 'text-medium-emphasis'"
          >{{ placeholder || label }}</span
        >
      </div>

      <span
        v-if="clearable && hasSelection && !disabled"
        role="button"
        tabindex="-1"
        class="inline-flex items-center justify-center rounded-circle p-0.5 shrink-0"
        :class="
          bgColor
            ? 'text-current opacity-80 hover:opacity-100'
            : 'text-medium-emphasis hover:text-high-emphasis'
        "
        aria-label="清除"
        @click.stop="onClear"
      >
        <span class="i-mdi:close-circle text-[16px]" />
      </span>

      <span
        class="i-mdi:menu-down text-[20px] shrink-0 transition-transform duration-150"
        :class="[
          bgColor ? 'text-current opacity-85' : 'text-medium-emphasis',
          { 'rotate-180': isOpen },
        ]"
      />
    </button>

    <div v-if="!hideDetails && errorMessage" class="mt-1 px-1 text-caption text-error">
      {{ errorMessage }}
    </div>

    <Teleport to="body">
      <Transition name="ui-fade">
        <div
          v-if="isOpen"
          ref="menuRef"
          role="listbox"
          data-ui-overlay="select"
          class="z-2450 rounded-xl bg-surface text-high-emphasis elevation-4 overflow-y-auto py-2 themed-scrollbar"
          :class="menuClass"
        >
          <div
            v-if="normalizedItems.length === 0"
            class="px-3 py-2 text-sm text-medium-emphasis text-center"
          >
            {{ noDataText }}
          </div>
          <button
            v-for="(item, idx) in normalizedItems"
            :key="String(item.value)"
            type="button"
            role="option"
            :aria-selected="isSelected(item.value)"
            :disabled="item.disabled"
            class="w-full flex items-center gap-2.5 min-h-12 px-4 py-1 text-left text-base border-0 transition-colors duration-100 cursor-pointer"
            :class="[
              isSelected(item.value)
                ? 'bg-primary/12 text-primary font-medium'
                : highlightedIndex === idx
                  ? 'bg-[rgba(var(--ui-on-surface),var(--ui-selected-opacity))] text-high-emphasis'
                  : 'bg-transparent text-high-emphasis hover:bg-[rgba(var(--ui-on-surface),var(--ui-hover-opacity))]',
              item.disabled ? 'opacity-40 pointer-events-none' : '',
            ]"
            @click="selectItem(item)"
            @mouseenter="highlightedIndex = idx"
          >
            <slot name="item" :item="item" :selected="isSelected(item.value)">
              <span
                v-if="multiple"
                class="text-[18px] shrink-0"
                :class="
                  isSelected(item.value)
                    ? 'i-mdi:checkbox-marked text-primary'
                    : 'i-mdi:checkbox-blank-outline text-medium-emphasis'
                "
              />
              <span class="truncate flex-1">{{ item.title }}</span>
              <span
                v-if="!multiple && isSelected(item.value)"
                class="i-mdi:check text-[18px] text-primary shrink-0"
              />
            </slot>
          </button>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, nextTick, onUnmounted, ref, useId, watch } from 'vue'
import { attachFloating } from '@/utils/floating'
import { useFieldValidation } from '@/composables/useFormValidation'
import { resolveColor, resolveOnColor } from '@/utils/colorPalette'
import { getRoundedClass } from '@/utils/uiClasses'

const props = defineProps({
  modelValue: {
    type: [String, Number, Boolean, Array, Object],
    default: null,
  },
  items: {
    type: Array,
    default: () => [],
  },
  itemTitle: {
    type: [String, Function],
    default: 'title',
  },
  itemValue: {
    type: [String, Function],
    default: 'value',
  },
  returnObject: {
    type: Boolean,
    default: false,
  },
  multiple: {
    type: Boolean,
    default: false,
  },
  chips: {
    type: Boolean,
    default: false,
  },
  closableChips: {
    type: Boolean,
    default: false,
  },
  clearable: {
    type: Boolean,
    default: false,
  },
  label: {
    type: String,
    default: '',
  },
  placeholder: {
    type: String,
    default: '',
  },
  variant: {
    type: String,
    default: 'outlined',
  },
  density: {
    type: String,
    default: 'default',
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
  menuClass: {
    type: [String, Array, Object],
    default: '',
  },
  noDataText: {
    type: String,
    default: '无可用选项',
  },
  disabled: {
    type: Boolean,
    default: false,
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

const emit = defineEmits(['update:modelValue', 'click:clear'])

const id = useId()
const rootRef = ref(null)
const triggerRef = ref(null)
const menuRef = ref(null)
const isOpen = ref(false)
const highlightedIndex = ref(-1)
let stopFloating = null

const { errorMessage, hasError, validate } = useFieldValidation(
  () => props.modelValue,
  () => props.rules,
  id
)

const getTitle = (raw) => {
  if (raw == null || typeof raw !== 'object') return String(raw ?? '')
  if (typeof props.itemTitle === 'function') return props.itemTitle(raw)
  return String(raw[props.itemTitle] ?? raw.label ?? raw.name ?? raw.value ?? '')
}

const getValue = (raw) => {
  if (props.returnObject) return raw
  if (raw == null || typeof raw !== 'object') return raw
  if (typeof props.itemValue === 'function') return props.itemValue(raw)
  return raw[props.itemValue] ?? raw.id ?? raw.title
}

const normalizedItems = computed(() =>
  props.items.map((raw) => ({
    raw,
    title: getTitle(raw),
    value: getValue(raw),
    disabled: Boolean(raw && typeof raw === 'object' && raw.disabled),
  }))
)

const itemByValue = computed(() => {
  const map = new Map()
  for (const item of normalizedItems.value) {
    if (!map.has(item.value)) map.set(item.value, item)
  }
  return map
})

const selectedValueSet = computed(() =>
  props.multiple && Array.isArray(props.modelValue) ? new Set(props.modelValue) : null
)

const isSelected = (val) => {
  if (props.multiple) {
    return selectedValueSet.value?.has(val) ?? false
  }
  return props.modelValue === val
}

const selectedItems = computed(() => {
  if (!props.multiple || !Array.isArray(props.modelValue)) return []
  const map = itemByValue.value
  return props.modelValue.map((v) => map.get(v) || { value: v, title: String(v), raw: v })
})

const selectedSingle = computed(() => {
  if (
    props.multiple ||
    props.modelValue === null ||
    props.modelValue === undefined ||
    props.modelValue === ''
  ) {
    return null
  }
  return (
    itemByValue.value.get(props.modelValue) || {
      value: props.modelValue,
      title: getTitle(props.modelValue),
      raw: props.modelValue,
    }
  )
})

const hasSelection = computed(() =>
  props.multiple
    ? Array.isArray(props.modelValue) && props.modelValue.length > 0
    : props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== ''
)

const isUnderlined = computed(() => props.variant === 'underlined')
const isBorderlessFill = computed(
  () => props.variant === 'solo' || props.variant === 'solo-filled' || props.variant === 'filled'
)

const densityClass = computed(() => {
  if (isUnderlined.value) {
    return props.density === 'compact' ? 'min-h-9 px-0 py-1' : 'min-h-11 px-0 py-1.5'
  }
  if (props.density === 'compact') return 'min-h-9.5 px-3 py-1'
  if (props.density === 'comfortable') return 'min-h-12 px-4 py-1.5'
  return 'min-h-13 px-4 py-2'
})

const valueTextClass = computed(() => (props.density === 'compact' ? 'text-[14px]' : 'text-base'))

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
  if (props.variant === 'plain') return 'border-0 bg-transparent'
  return 'border border-solid bg-transparent hover:border-[rgba(var(--ui-on-surface),0.55)]'
})

const fieldStyle = computed(() => {
  const style = {}
  if (props.bgColor) {
    style.backgroundColor = resolveColor(props.bgColor)
    style.color = resolveOnColor(props.bgColor)
  }
  const activeColor = resolveColor(props.color) || 'rgb(var(--ui-primary))'
  if (props.variant === 'plain') return style
  if (isUnderlined.value) {
    if (hasError.value) {
      style.borderBottomColor = 'rgb(var(--ui-error))'
      style.boxShadow = '0 1px 0 0 rgb(var(--ui-error))'
    } else if (isOpen.value) {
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
    } else if (isOpen.value) {
      style.borderColor = 'transparent'
      style.boxShadow = `inset 0 0 0 1.5px ${activeColor}`
    }
    return style
  }
  if (hasError.value) {
    style.borderColor = 'rgb(var(--ui-error))'
  } else if (isOpen.value) {
    style.borderColor = activeColor
    style.boxShadow = `inset 0 0 0 1px ${activeColor}`
  } else {
    style.borderColor = 'rgba(var(--ui-on-surface), 0.28)'
  }
  return style
})

const selectItem = (item) => {
  if (item.disabled) return
  if (props.multiple) {
    const arr = Array.isArray(props.modelValue) ? [...props.modelValue] : []
    const idx = arr.indexOf(item.value)
    if (idx !== -1) arr.splice(idx, 1)
    else arr.push(item.value)
    emit('update:modelValue', arr)
  } else {
    emit('update:modelValue', item.value)
    isOpen.value = false
  }
  if (hasError.value) validate()
}

const removeValue = (val) => {
  if (!Array.isArray(props.modelValue)) return
  emit(
    'update:modelValue',
    props.modelValue.filter((v) => v !== val)
  )
}

const onClear = () => {
  emit('update:modelValue', props.multiple ? [] : null)
  emit('click:clear')
}

const toggle = () => {
  if (!props.disabled) isOpen.value = !isOpen.value
}

const onKeyDown = (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (!isOpen.value) {
      isOpen.value = true
      highlightedIndex.value = 0
    } else if (normalizedItems.value.length > 0) {
      highlightedIndex.value = (highlightedIndex.value + 1) % normalizedItems.value.length
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (isOpen.value && normalizedItems.value.length > 0) {
      highlightedIndex.value =
        (highlightedIndex.value - 1 + normalizedItems.value.length) % normalizedItems.value.length
    }
  } else if (e.key === 'Enter' && isOpen.value && highlightedIndex.value >= 0) {
    e.preventDefault()
    const item = normalizedItems.value[highlightedIndex.value]
    if (item) selectItem(item)
  } else if (e.key === 'Escape' && isOpen.value) {
    e.preventDefault()
    isOpen.value = false
  }
}

const onPointerDownOutside = (e) => {
  if (rootRef.value?.contains(e.target) || menuRef.value?.contains(e.target)) return
  isOpen.value = false
}

const teardown = () => {
  if (stopFloating) {
    stopFloating()
    stopFloating = null
  }
  document.removeEventListener('pointerdown', onPointerDownOutside, true)
}

// Position dropdown menu via Floating UI while open
watch(isOpen, async (open) => {
  if (open) {
    highlightedIndex.value = normalizedItems.value.findIndex((i) => isSelected(i.value))
    await nextTick()
    if (triggerRef.value && menuRef.value) {
      stopFloating = attachFloating(triggerRef.value, menuRef.value, {
        placement: 'bottom-start',
        offsetPx: 4,
        matchWidth: true,
      })
    }
    document.addEventListener('pointerdown', onPointerDownOutside, true)
  } else {
    teardown()
  }
})

onUnmounted(teardown)
</script>
