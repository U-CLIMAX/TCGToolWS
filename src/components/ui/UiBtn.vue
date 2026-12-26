<template>
  <component
    :is="rootTag"
    v-bind="linkAttrs"
    class="ui-btn relative inline-flex items-center justify-center select-none font-medium border-solid transition-all duration-150 ui-focus-ring active:scale-[0.97] disabled:pointer-events-none"
    :class="[
      sizeClass,
      shapeClass,
      {
        'w-full': block,
        'opacity-40 pointer-events-none': isDisabled,
        'cursor-pointer': !isDisabled,
      },
    ]"
    :style="btnStyle"
    :disabled="rootTag === 'button' ? isDisabled : undefined"
    :aria-disabled="rootTag !== 'button' && isDisabled ? 'true' : undefined"
    :aria-busy="loading ? 'true' : undefined"
    @click="onClick"
  >
    <span
      v-if="loading"
      class="inline-flex items-center justify-center absolute inset-0"
      aria-hidden="true"
    >
      <span class="ui-btn-spinner" />
    </span>
    <span
      class="inline-flex items-center justify-center gap-1.5 min-w-0"
      :class="{ 'opacity-0': loading }"
    >
      <slot name="prepend">
        <UiIcon v-if="prependIcon" :icon="prependIcon" :size="iconSize" />
      </slot>
      <UiIcon v-if="icon && typeof icon !== 'boolean'" :icon="icon" :size="iconSize" />
      <slot>{{ text }}</slot>
      <slot name="append">
        <UiIcon v-if="appendIcon" :icon="appendIcon" :size="iconSize" />
      </slot>
    </span>
  </component>
</template>

<script setup>
import { computed, inject } from 'vue'
import { RouterLink } from 'vue-router'
import { resolveColor, resolveOnColor } from '@/utils/colorPalette'

const BTN_TOGGLE_KEY = Symbol.for('ui-btn-toggle')

const props = defineProps({
  variant: {
    type: String,
    default: 'elevated', // elevated | flat | tonal | outlined | text | plain
  },
  color: {
    type: String,
    default: '',
  },
  activeColor: {
    type: String,
    default: '',
  },
  size: {
    type: String,
    default: 'default', // x-small | small | default | large | x-large
  },
  icon: {
    type: [Boolean, String, Object, Function],
    default: false,
  },
  prependIcon: {
    type: [String, Object, Function],
    default: '',
  },
  appendIcon: {
    type: [String, Object, Function],
    default: '',
  },
  text: {
    type: String,
    default: '',
  },
  rounded: {
    type: [String, Boolean],
    default: '',
  },
  block: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  active: {
    type: Boolean,
    default: false,
  },
  value: {
    type: [String, Number, Boolean, Object],
    default: undefined,
  },
  to: {
    type: [String, Object],
    default: undefined,
  },
  href: {
    type: String,
    default: undefined,
  },
  target: {
    type: String,
    default: undefined,
  },
  type: {
    type: String,
    default: 'button',
  },
})

const emit = defineEmits(['click'])

const toggleGroup = inject(BTN_TOGGLE_KEY, null)

const isToggleSelected = computed(() => {
  if (!toggleGroup || props.value === undefined) return false
  return toggleGroup.isSelected(props.value)
})

const isActive = computed(() => props.active || isToggleSelected.value)
const isIconOnly = computed(() => Boolean(props.icon))
const isDisabled = computed(() => props.disabled || props.loading)

const rootTag = computed(() => {
  if (props.to) return RouterLink
  if (props.href) return 'a'
  return 'button'
})

const linkAttrs = computed(() => {
  if (props.to) return { to: props.to }
  if (props.href) {
    return {
      href: props.href,
      target: props.target,
      rel: props.target === '_blank' ? 'noopener noreferrer' : undefined,
    }
  }
  return { type: props.type }
})

const iconSize = computed(() => {
  if (props.size === 'x-small') return 16
  if (props.size === 'small') return 18
  if (props.size === 'large') return 22
  if (props.size === 'x-large') return 26
  return 20
})

const sizeClass = computed(() => {
  if (isIconOnly.value) {
    const map = {
      'x-small': 'w-7 h-7 p-0 text-xs',
      'small': 'w-8 h-8 p-0 text-sm',
      'default': 'w-10 h-10 p-0 text-sm',
      'large': 'w-11 h-11 p-0 text-base',
      'x-large': 'w-13 h-13 p-0 text-lg',
    }
    return map[props.size] || map.default
  }
  const map = {
    'x-small': 'h-6 px-2 text-xs',
    'small': 'h-7.5 px-3 text-[13px]',
    'default': 'h-9 px-4 text-sm',
    'large': 'h-11 px-5 text-base',
    'x-large': 'h-13 px-6 text-base',
  }
  return map[props.size] || map.default
})

const shapeClass = computed(() => {
  if (props.rounded === 'pill') return 'rounded-pill'
  if (props.rounded === 'circle') return 'rounded-circle'
  if (props.rounded === 'lg') return 'rounded-lg'
  if (props.rounded === 'xl') return 'rounded-xl'
  if (props.rounded === '3md') return 'rounded-3md'
  if (props.rounded === '0') return 'rounded-none'
  if (isIconOnly.value) return 'rounded-circle'
  return 'rounded-md'
})

const effectiveColor = computed(() => {
  if (isActive.value) {
    return props.activeColor || toggleGroup?.color?.value || props.color || ''
  }
  return props.color || ''
})

const btnStyle = computed(() => {
  const v = props.variant
  const c = effectiveColor.value
  const resolved = resolveColor(c)
  const style = {}

  if (v === 'text' || v === 'plain') {
    style.borderWidth = '0'
    if (isActive.value) {
      style.backgroundColor = c
        ? resolveColor(c, 0.14)
        : 'rgba(var(--ui-on-surface), var(--ui-activated-opacity))'
    } else {
      style.backgroundColor = 'transparent'
    }
    style.color = resolved || 'rgb(var(--ui-on-surface))'
  } else if (v === 'outlined') {
    style.borderWidth = '1px'
    style.backgroundColor = isActive.value ? resolveColor(c || 'primary', 0.12) : 'transparent'
    style.borderColor = resolved || 'rgba(var(--ui-border-color), 0.28)'
    style.color = resolved || 'rgb(var(--ui-on-surface))'
  } else if (v === 'tonal') {
    style.borderWidth = '0'
    style.backgroundColor = c
      ? resolveColor(c, isActive.value ? 0.24 : 0.14)
      : 'rgba(var(--ui-on-surface), 0.1)'
    if (resolved) style.color = resolved
  } else {
    // flat | elevated
    style.borderWidth = '0'
    if (c) {
      style.backgroundColor = resolved
      style.color = resolveOnColor(c)
    } else if (isActive.value) {
      style.backgroundColor = 'rgba(var(--ui-primary), 0.18)'
      style.color = 'rgb(var(--ui-primary))'
    } else {
      style.backgroundColor = 'rgb(var(--ui-surface))'
      style.color = 'rgb(var(--ui-on-surface))'
    }
    if (v === 'elevated' && !isIconOnly.value) {
      style.boxShadow = '0 2px 4px -1px rgba(0,0,0,0.2), 0 1px 5px 0 rgba(0,0,0,0.12)'
    }
  }

  return style
})

const onClick = (event) => {
  if (isDisabled.value) return
  if (toggleGroup && props.value !== undefined) {
    toggleGroup.toggle(props.value)
  }
  emit('click', event)
}
</script>

<style scoped>
.ui-btn {
  text-decoration: none;
  font-family: inherit;
  white-space: nowrap;
}

.ui-btn:not(:disabled):hover {
  filter: brightness(1.06);
}

.ui-btn-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: ui-btn-spin 0.7s linear infinite;
}

@keyframes ui-btn-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
