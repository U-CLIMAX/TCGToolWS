<template>
  <div ref="rootRef" class="w-full">
    <label
      v-if="label"
      :for="inputId"
      class="block text-caption text-medium-emphasis mb-1 select-none"
    >
      {{ label }}
    </label>

    <div
      ref="triggerRef"
      class="flex flex-wrap items-center gap-1 border border-solid transition-colors duration-150"
      :class="[
        densityClass,
        roundedClass,
        variantClass,
        disabled ? 'opacity-50 pointer-events-none' : 'cursor-text',
      ]"
      :style="borderStyle"
      @click="focusInput"
    >
      <slot name="prepend-inner">
        <UiIcon
          v-if="prependInnerIcon"
          :icon="prependInnerIcon"
          :size="18"
          class="text-medium-emphasis shrink-0 mr-0.5"
        />
      </slot>

      <template v-if="multiple && selectedList.length > 0">
        <template v-for="(item, idx) in selectedList" :key="String(item.value)">
          <slot name="selection" :item="item" :index="idx">
            <UiChip size="small" :closable="closableChips" @click:close="removeValue(item.value)">
              {{ item.title }}
            </UiChip>
          </slot>
        </template>
      </template>

      <input
        :id="inputId"
        ref="inputEl"
        v-model="searchText"
        type="text"
        :placeholder="inputPlaceholder"
        :disabled="disabled"
        autocomplete="off"
        class="min-w-20 flex-1 bg-transparent border-0 outline-none text-sm text-high-emphasis placeholder:text-disabled py-0.5"
        @focus="onFocus"
        @blur="onBlur"
        @input="onSearchInput"
        @keydown="onKeyDown"
      />

      <button
        v-if="clearable && hasSelection && !disabled"
        type="button"
        class="inline-flex items-center justify-center rounded-circle border-0 bg-transparent text-medium-emphasis hover:text-high-emphasis cursor-pointer p-0.5 shrink-0"
        aria-label="清除"
        @click.stop="onClear"
      >
        <span class="i-mdi:close-circle text-[16px]" />
      </button>

      <button
        type="button"
        tabindex="-1"
        class="inline-flex items-center justify-center border-0 bg-transparent text-medium-emphasis cursor-pointer p-0 shrink-0"
        aria-label="展开选项"
        @click.stop="toggleOpen"
      >
        <span
          class="i-mdi:menu-down text-[20px] transition-transform duration-150"
          :class="{ 'rotate-180': isOpen }"
        />
      </button>
    </div>

    <div
      v-if="!hideDetails && (errorMessage || hint)"
      class="mt-1 px-1 text-caption"
      :class="hasError ? 'text-error' : 'text-medium-emphasis'"
    >
      {{ errorMessage || hint }}
    </div>

    <Teleport to="body">
      <Transition name="ui-fade">
        <div
          v-if="isOpen"
          ref="menuRef"
          role="listbox"
          data-ui-overlay="combobox"
          class="z-2450 rounded-xl bg-surface text-high-emphasis elevation-6 overflow-y-auto py-1 themed-scrollbar"
          :class="menuClass"
        >
          <slot name="prepend-item" />

          <div
            v-if="filteredItems.length === 0"
            class="px-3 py-2 text-sm text-medium-emphasis text-center"
          >
            <template v-if="creatable && searchText.trim()">
              按 Enter 添加「{{ searchText.trim() }}」
            </template>
            <template v-else>{{ noDataText }}</template>
          </div>

          <button
            v-for="(item, idx) in visibleItems"
            :key="String(item.value)"
            type="button"
            role="option"
            :aria-selected="isSelected(item.value)"
            :disabled="item.disabled"
            class="w-full flex items-center gap-2 px-3 py-2 text-left text-sm border-0 bg-transparent transition-colors duration-100 cursor-pointer"
            :class="[
              isSelected(item.value)
                ? 'bg-primary/15 text-primary font-medium'
                : 'text-high-emphasis hover:bg-[rgba(var(--ui-on-surface),var(--ui-hover-opacity))]',
              highlightedIndex === idx
                ? 'bg-[rgba(var(--ui-on-surface),var(--ui-selected-opacity))]'
                : '',
              item.disabled ? 'opacity-40 pointer-events-none' : '',
            ]"
            @mousedown.prevent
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

          <div
            v-if="filteredItems.length > maxRenderItems"
            class="px-3 py-1.5 text-caption text-medium-emphasis text-center"
          >
            仅显示前 {{ maxRenderItems }} 项，请输入关键字缩小范围
          </div>

          <slot name="append-item" />
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, nextTick, onUnmounted, ref, useId, watch } from 'vue'
import { attachFloating } from '@/utils/floating'
import { useFieldValidation } from '@/composables/useFormValidation'
import { resolveColor } from '@/utils/colorPalette'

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
  /**
   * creatable=false mimics v-autocomplete (pick from items only)
   * creatable=true mimics v-combobox (allows creating custom entries via Enter)
   */
  creatable: {
    type: Boolean,
    default: false,
  },
  multiple: {
    type: Boolean,
    default: false,
  },
  chips: {
    type: Boolean,
    default: true,
  },
  closableChips: {
    type: Boolean,
    default: true,
  },
  clearable: {
    type: Boolean,
    default: false,
  },
  customFilter: {
    type: Function,
    default: null,
  },
  delimiters: {
    type: Array,
    default: () => [],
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
    default: '无匹配结果',
  },
  hint: {
    type: String,
    default: '',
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
  maxRenderItems: {
    type: Number,
    default: 100,
  },
})

const emit = defineEmits(['update:modelValue', 'update:search', 'click:clear'])

const inputId = useId()
const rootRef = ref(null)
const triggerRef = ref(null)
const inputEl = ref(null)
const menuRef = ref(null)
const isOpen = ref(false)
const isFocused = ref(false)
const searchText = ref('')
const highlightedIndex = ref(-1)
let stopFloating = null

const { errorMessage, hasError, validate } = useFieldValidation(
  () => props.modelValue,
  () => props.rules,
  inputId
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

const isSelected = (val) => {
  if (props.multiple) {
    return Array.isArray(props.modelValue) && props.modelValue.includes(val)
  }
  return props.modelValue === val
}

const selectedList = computed(() => {
  if (!props.multiple || !Array.isArray(props.modelValue)) return []
  return props.modelValue.map(
    (v) =>
      normalizedItems.value.find((i) => i.value === v) || { value: v, title: getTitle(v), raw: v }
  )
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
    normalizedItems.value.find((i) => i.value === props.modelValue) || {
      value: props.modelValue,
      title: getTitle(props.modelValue),
      raw: props.modelValue,
    }
  )
})

// Keep input text synced with single-select modelValue when not actively editing
watch(
  selectedSingle,
  (item) => {
    if (!props.multiple && !isFocused.value) {
      searchText.value = item ? item.title : ''
    }
  },
  { immediate: true }
)

const hasSelection = computed(() =>
  props.multiple
    ? Array.isArray(props.modelValue) && props.modelValue.length > 0
    : props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== ''
)

const inputPlaceholder = computed(() => {
  if (props.multiple && selectedList.value.length > 0) return ''
  return props.placeholder || (!props.label ? '' : '')
})

const filteredItems = computed(() => {
  const q = searchText.value.trim().toLowerCase()
  if (!q) return normalizedItems.value
  // If single mode and input text matches current selection verbatim, show full list so user can re-pick
  if (!props.multiple && selectedSingle.value && q === selectedSingle.value.title.toLowerCase()) {
    return normalizedItems.value
  }
  return normalizedItems.value.filter((item) => {
    if (props.customFilter) {
      return Boolean(props.customFilter(item.title, q, item))
    }
    return item.title.toLowerCase().includes(q)
  })
})

const visibleItems = computed(() => filteredItems.value.slice(0, props.maxRenderItems))

const densityClass = computed(() => {
  if (props.density === 'compact') return 'min-h-9 px-2.5 py-1'
  if (props.density === 'comfortable') return 'min-h-10.5 px-3 py-1.5'
  return 'min-h-11.5 px-3 py-1.5'
})

const roundedClass = computed(() => `rounded-${props.rounded || 'lg'}`)

const variantClass = computed(() => {
  if (props.variant === 'solo' || props.variant === 'solo-filled') {
    return 'bg-[rgba(var(--ui-surface-light),0.75)]'
  }
  return 'bg-[rgba(var(--ui-surface),0.45)]'
})

const borderStyle = computed(() => {
  if (hasError.value) return { borderColor: 'rgb(var(--ui-error))' }
  if (isFocused.value || isOpen.value) {
    return { borderColor: resolveColor(props.color) || 'rgb(var(--ui-primary))' }
  }
  return { borderColor: 'rgba(var(--ui-border-color), 0.22)' }
})

const focusInput = () => {
  inputEl.value?.focus()
}

const toggleOpen = () => {
  if (props.disabled) return
  isOpen.value = !isOpen.value
  if (isOpen.value) focusInput()
}

const onFocus = () => {
  isFocused.value = true
  isOpen.value = true
}

const commitCustomValue = (rawText) => {
  const text = rawText.trim()
  if (!text) return
  if (props.multiple) {
    const arr = Array.isArray(props.modelValue) ? [...props.modelValue] : []
    if (!arr.includes(text)) {
      arr.push(text)
      emit('update:modelValue', arr)
    }
    searchText.value = ''
    emit('update:search', '')
  } else {
    emit('update:modelValue', text)
    searchText.value = text
    isOpen.value = false
  }
  if (hasError.value) validate()
}

const onBlur = () => {
  isFocused.value = false
  if (props.creatable && searchText.value.trim()) {
    commitCustomValue(searchText.value)
  } else if (!props.multiple) {
    searchText.value = selectedSingle.value ? selectedSingle.value.title : ''
  }
  if (props.rules.length > 0) validate()
}

const onSearchInput = () => {
  isOpen.value = true
  highlightedIndex.value = 0
  emit('update:search', searchText.value)

  if (props.creatable && props.delimiters.length > 0) {
    for (const d of props.delimiters) {
      if (searchText.value.includes(d)) {
        const parts = searchText.value.split(d)
        const remainder = parts.pop() || ''
        for (const p of parts) commitCustomValue(p)
        searchText.value = remainder
        break
      }
    }
  }
}

const selectItem = (item) => {
  if (item.disabled) return
  if (props.multiple) {
    const arr = Array.isArray(props.modelValue) ? [...props.modelValue] : []
    const idx = arr.indexOf(item.value)
    if (idx !== -1) arr.splice(idx, 1)
    else arr.push(item.value)
    emit('update:modelValue', arr)
    searchText.value = ''
    emit('update:search', '')
    focusInput()
  } else {
    emit('update:modelValue', item.value)
    searchText.value = item.title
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
  searchText.value = ''
  emit('update:search', '')
  emit('click:clear')
}

const onKeyDown = (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (!isOpen.value) isOpen.value = true
    if (visibleItems.value.length > 0) {
      highlightedIndex.value = (highlightedIndex.value + 1) % visibleItems.value.length
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (visibleItems.value.length > 0) {
      highlightedIndex.value =
        (highlightedIndex.value - 1 + visibleItems.value.length) % visibleItems.value.length
    }
  } else if (e.key === 'Enter') {
    if (isOpen.value && highlightedIndex.value >= 0 && visibleItems.value[highlightedIndex.value]) {
      e.preventDefault()
      selectItem(visibleItems.value[highlightedIndex.value])
    } else if (props.creatable && searchText.value.trim()) {
      e.preventDefault()
      commitCustomValue(searchText.value)
    }
  } else if (
    e.key === 'Backspace' &&
    props.multiple &&
    !searchText.value &&
    Array.isArray(props.modelValue) &&
    props.modelValue.length > 0
  ) {
    emit('update:modelValue', props.modelValue.slice(0, -1))
  } else if (e.key === 'Escape') {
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

// Position floating dropdown list while open
watch(isOpen, async (open) => {
  if (open) {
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
