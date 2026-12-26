<template>
  <div ref="rootRef" class="w-full">
    <label v-if="label" class="block text-caption text-medium-emphasis mb-1 select-none">
      {{ label }}
    </label>

    <button
      ref="triggerRef"
      type="button"
      :disabled="disabled"
      class="w-full flex items-center gap-1.5 text-left border border-solid transition-colors duration-150 ui-focus-ring"
      :class="[
        densityClass,
        roundedClass,
        variantClass,
        disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer',
      ]"
      :style="borderStyle"
      :aria-expanded="isOpen"
      aria-haspopup="listbox"
      @click="toggle"
      @keydown="onKeyDown"
    >
      <slot name="prepend-inner">
        <UiIcon
          v-if="prependInnerIcon"
          :icon="prependInnerIcon"
          :size="18"
          class="text-medium-emphasis shrink-0"
        />
      </slot>

      <div class="min-w-0 flex-1 flex flex-wrap items-center gap-1 text-sm">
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
            <span class="truncate text-high-emphasis">{{ selectedSingle.title }}</span>
          </slot>
        </template>
        <span v-else class="truncate text-disabled">{{ placeholder || label }}</span>
      </div>

      <span
        v-if="clearable && hasSelection && !disabled"
        role="button"
        tabindex="-1"
        class="inline-flex items-center justify-center rounded-circle text-medium-emphasis hover:text-high-emphasis p-0.5 shrink-0"
        aria-label="清除"
        @click.stop="onClear"
      >
        <span class="i-mdi:close-circle text-[16px]" />
      </span>

      <span
        class="i-mdi:menu-down text-[20px] text-medium-emphasis shrink-0 transition-transform duration-150"
        :class="{ 'rotate-180': isOpen }"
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
          class="z-2450 rounded-xl bg-surface text-high-emphasis elevation-6 overflow-y-auto py-1 themed-scrollbar"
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

const isSelected = (val) => {
  if (props.multiple) {
    return Array.isArray(props.modelValue) && props.modelValue.includes(val)
  }
  return props.modelValue === val
}

const selectedItems = computed(() => {
  if (!props.multiple || !Array.isArray(props.modelValue)) return []
  return props.modelValue.map(
    (v) =>
      normalizedItems.value.find((i) => i.value === v) || { value: v, title: String(v), raw: v }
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

const hasSelection = computed(() =>
  props.multiple
    ? Array.isArray(props.modelValue) && props.modelValue.length > 0
    : props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== ''
)

const densityClass = computed(() => {
  if (props.density === 'compact') return 'min-h-9 px-2.5 py-1'
  if (props.density === 'comfortable') return 'min-h-10.5 px-3 py-1.5'
  return 'min-h-11.5 px-3 py-2'
})

const roundedClass = computed(() => `rounded-${props.rounded || 'lg'}`)

const variantClass = computed(() => {
  if (props.variant === 'solo' || props.variant === 'solo-filled') {
    return 'bg-[rgba(var(--ui-surface-light),0.75)]'
  }
  if (props.variant === 'plain') return 'bg-transparent border-transparent'
  return 'bg-[rgba(var(--ui-surface),0.45)]'
})

const borderStyle = computed(() => {
  if (props.variant === 'plain') return { borderColor: 'transparent' }
  if (hasError.value) return { borderColor: 'rgb(var(--ui-error))' }
  if (isOpen.value) return { borderColor: resolveColor(props.color) || 'rgb(var(--ui-primary))' }
  return { borderColor: 'rgba(var(--ui-border-color), 0.22)' }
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
