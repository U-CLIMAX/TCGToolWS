<template>
  <component
    :is="rootTag"
    v-bind="linkAttrs"
    class="ui-btn inline-flex items-center justify-center select-none border-solid overflow-hidden ui-focus-ring active:scale-[0.97] disabled:pointer-events-none"
    :class="[
      sizeClass,
      shapeClass,
      `ui-btn--${variant}`,
      {
        'ui-btn--active': isActive,
        'ui-btn--icon': isIconOnly,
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
    <span class="ui-btn__overlay" aria-hidden="true" />
    <span
      v-if="loading"
      class="inline-flex items-center justify-center absolute inset-0 z-1"
      aria-hidden="true"
    >
      <span class="ui-btn-spinner" />
    </span>
    <span
      class="relative z-1 inline-flex items-center justify-center min-w-0"
      :class="{ 'opacity-0': loading }"
    >
      <span v-if="$slots.prepend || prependIcon" class="inline-flex items-center mr-1.5">
        <slot name="prepend">
          <UiIcon :icon="prependIcon" :size="iconSize" />
        </slot>
      </span>
      <UiIcon v-if="icon && typeof icon !== 'boolean'" :icon="icon" :size="iconSize" />
      <slot>{{ text }}</slot>
      <span v-if="$slots.append || appendIcon" class="inline-flex items-center ml-1.5">
        <slot name="append">
          <UiIcon :icon="appendIcon" :size="iconSize" />
        </slot>
      </span>
    </span>
  </component>
</template>

<script setup>
import { computed, inject } from 'vue'
import { RouterLink } from 'vue-router'
import { resolveColor, resolveOnColor } from '@/utils/colorPalette'
import { getRoundedClass } from '@/utils/uiClasses'

const BTN_TOGGLE_KEY = Symbol.for('ui-btn-toggle')
const VALID_SIZES = new Set(['x-small', 'small', 'default', 'large', 'x-large'])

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
  density: {
    type: String,
    default: 'default', // default | comfortable | compact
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
  if (isIconOnly.value) {
    if (props.size === 'x-small') return 18
    if (props.size === 'small') return 20
    if (props.size === 'large') return 24
    if (props.size === 'x-large') return 28
    // Default & density="compact" icon buttons match Vuetify's 24px icon size
    return 24
  }
  if (props.size === 'x-small') return 16
  if (props.size === 'small') return 18
  if (props.size === 'large') return 22
  if (props.size === 'x-large') return 24
  return 20
})

const sizeClass = computed(() => {
  const size = VALID_SIZES.has(props.size) ? props.size : 'default'
  const prefix = props.density === 'compact' ? 'ui-btn--compact-' : 'ui-btn--'
  return isIconOnly.value ? `${prefix}icon-${size}` : `${prefix}${size}`
})

const shapeClass = computed(() => getRoundedClass(props.rounded, ''))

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
    style.backgroundColor = 'transparent'
    // Only set inline color when an explicit color prop is given so utility classes
    // like `text-primary`, `text-error`, `text-blue-grey-lighten-2` are never overridden.
    if (resolved) style.color = resolved
  } else if (v === 'outlined') {
    style.borderWidth = '1px'
    style.backgroundColor = 'transparent'
    style.borderColor = resolved || 'rgba(var(--ui-border-color), 0.28)'
    if (resolved) style.color = resolved
  } else if (v === 'tonal') {
    style.backgroundColor = c
      ? resolveColor(c, isActive.value ? 0.22 : 0.14)
      : 'rgba(var(--ui-on-surface), 0.08)'
    if (resolved) style.color = resolved
  } else {
    // flat | elevated
    if (c && c !== 'surface') {
      style.backgroundColor = resolved
      style.color = resolveOnColor(c)
    } else if (isActive.value) {
      style.backgroundColor = 'rgba(var(--ui-primary), 0.18)'
      style.color = 'rgb(var(--ui-primary))'
    } else {
      style.backgroundColor = 'rgb(var(--ui-surface))'
      // Do not force inline color for `surface` so caller `text-primary`/`text-error` works
    }
    if (v === 'elevated') {
      style.boxShadow =
        '0 3px 1px -2px rgba(0,0,0,0.2), 0 2px 2px 0 rgba(0,0,0,0.14), 0 1px 5px 0 rgba(0,0,0,0.12)'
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

<style>
/* True zero-specificity defaults so caller UnoCSS utilities (w-*, h-*, px-*, text-*, rounded-*) always win */
:where(.ui-btn) {
  position: relative;
  border-width: 0;
  padding: 0;
  font-weight: 500;
  border-radius: 4px;
  color: rgba(var(--ui-on-surface), var(--ui-high-emphasis-opacity));
  transition:
    color 0.22s cubic-bezier(0.4, 0, 0.2, 1),
    background-color 0.22s cubic-bezier(0.4, 0, 0.2, 1),
    border-color 0.22s cubic-bezier(0.4, 0, 0.2, 1),
    box-shadow 0.28s cubic-bezier(0.4, 0, 0.2, 1),
    transform 0.15s cubic-bezier(0.4, 0, 0.2, 1);
}

:where(.ui-btn--icon) {
  border-radius: 50%;
}

:where(.ui-btn--x-small) {
  height: 1.5rem;
  padding-inline: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
}
:where(.ui-btn--small) {
  height: 1.875rem;
  padding-inline: 0.75rem;
  font-size: 13px;
}
:where(.ui-btn--default) {
  height: 2.25rem;
  padding-inline: 1rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
}
:where(.ui-btn--large) {
  height: 2.75rem;
  padding-inline: 1.25rem;
  font-size: 1rem;
  line-height: 1.5rem;
}
:where(.ui-btn--x-large) {
  height: 3.25rem;
  padding-inline: 1.5rem;
  font-size: 1rem;
  line-height: 1.5rem;
}

:where(.ui-btn--compact-x-small) {
  height: 1.375rem;
  padding-inline: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
}
:where(.ui-btn--compact-small) {
  height: 1.75rem;
  padding-inline: 0.75rem;
  font-size: 13px;
}
:where(.ui-btn--compact-default) {
  height: 1.875rem;
  padding-inline: 0.875rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
}
:where(.ui-btn--compact-large) {
  height: 2.25rem;
  padding-inline: 1rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
}
:where(.ui-btn--compact-x-large) {
  height: 2.75rem;
  padding-inline: 1.25rem;
  font-size: 1rem;
  line-height: 1.5rem;
}

:where(.ui-btn--icon-x-small) {
  width: 2rem;
  height: 2rem;
}
:where(.ui-btn--icon-small) {
  width: 2.25rem;
  height: 2.25rem;
}
:where(.ui-btn--icon-default) {
  width: 2.5rem;
  height: 2.5rem;
}
:where(.ui-btn--icon-large) {
  width: 2.75rem;
  height: 2.75rem;
}
:where(.ui-btn--icon-x-large) {
  width: 3.25rem;
  height: 3.25rem;
}

:where(.ui-btn--compact-icon-x-small) {
  width: 1.5rem;
  height: 1.5rem;
}
:where(.ui-btn--compact-icon-small),
:where(.ui-btn--compact-icon-default) {
  width: 1.75rem;
  height: 1.75rem;
}
:where(.ui-btn--compact-icon-large) {
  width: 2.25rem;
  height: 2.25rem;
}
:where(.ui-btn--compact-icon-x-large) {
  width: 2.75rem;
  height: 2.75rem;
}
</style>

<style scoped>
.ui-btn {
  text-decoration: none;
  font-family: inherit;
  white-space: nowrap;
  letter-spacing: 0.04em;
}

.ui-btn--icon {
  letter-spacing: 0;
}

.ui-btn__overlay {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background-color: currentColor;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

@media (hover: hover) {
  .ui-btn:not(:disabled):hover > .ui-btn__overlay {
    opacity: var(--ui-hover-opacity, 0.06);
  }
}

.ui-btn:not(:disabled):focus-visible > .ui-btn__overlay {
  opacity: 0.12;
}

.ui-btn--text.ui-btn--active > .ui-btn__overlay,
.ui-btn--outlined.ui-btn--active > .ui-btn__overlay,
.ui-btn--text.ui-btn--icon.router-link-active > .ui-btn__overlay {
  opacity: var(--ui-activated-opacity, 0.12);
}

@media (hover: hover) {
  .ui-btn--text.ui-btn--active:not(:disabled):hover > .ui-btn__overlay,
  .ui-btn--outlined.ui-btn--active:not(:disabled):hover > .ui-btn__overlay,
  .ui-btn--text.ui-btn--icon.router-link-active:not(:disabled):hover > .ui-btn__overlay {
    opacity: max(var(--ui-hover-opacity, 0.06), calc(var(--ui-activated-opacity, 0.12) + 0.04));
  }
}

.ui-btn--plain > .ui-btn__overlay {
  display: none;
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
