<template>
  <component
    :is="rootTag"
    v-bind="linkAttrs"
    role="listitem"
    class="ui-list-item flex items-center w-full shrink-0 text-left border-0 bg-transparent transition-colors duration-150 select-none no-underline"
    :class="[
      densityClass,
      roundedClass,
      {
        'ui-list-item--nav': isNav,
        'ui-list-item--active': active && !plainActive,
        'ui-list-item--active-plain': active && plainActive,
        'cursor-pointer hover:bg-[rgba(var(--ui-on-surface),var(--ui-hover-opacity))]':
          isInteractive && !disabled,
        'opacity-40 pointer-events-none': disabled,
      },
    ]"
    :style="itemStyle"
  >
    <slot name="prepend">
      <UiIcon v-if="prependIcon" :icon="prependIcon" :size="iconSize" class="shrink-0" />
    </slot>

    <div class="min-w-0 flex-1">
      <div v-if="title || $slots.title" class="truncate leading-snug">
        <slot name="title">{{ title }}</slot>
      </div>
      <div v-if="subtitle || $slots.subtitle" class="text-caption text-medium-emphasis truncate">
        <slot name="subtitle">{{ subtitle }}</slot>
      </div>
      <slot />
    </div>

    <slot name="append">
      <UiIcon v-if="appendIcon" :icon="appendIcon" :size="18" class="shrink-0" />
    </slot>
  </component>
</template>

<script setup>
import { computed, inject, useAttrs } from 'vue'
import { RouterLink } from 'vue-router'
import { resolveColor } from '@/utils/colorPalette'
import { getRoundedClass } from '@/utils/uiClasses'

const LIST_KEY = Symbol.for('ui-list')

const props = defineProps({
  title: {
    type: String,
    default: '',
  },
  subtitle: {
    type: String,
    default: '',
  },
  prependIcon: {
    type: [String, Object, Function],
    default: '',
  },
  appendIcon: {
    type: [String, Object, Function],
    default: '',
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
  active: {
    type: Boolean,
    default: false,
  },
  color: {
    type: String,
    default: '',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  link: {
    type: Boolean,
    default: false,
  },
  rounded: {
    type: String,
    default: '',
  },
  slim: {
    type: Boolean,
    default: false,
  },
  plainActive: {
    type: Boolean,
    default: false,
  },
})

const attrs = useAttrs()
const listCtx = inject(LIST_KEY, null)

const isClickable = computed(() => Boolean(props.link || attrs.onClick))
const isInteractive = computed(() => Boolean(props.to || props.href || isClickable.value))

const rootTag = computed(() => {
  if (props.to) return RouterLink
  if (props.href) return 'a'
  if (isClickable.value) return 'button'
  return 'div'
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
  if (isClickable.value) return { type: 'button', disabled: props.disabled || undefined }
  return {}
})

const isNav = computed(() => Boolean(listCtx?.nav?.value))

const iconSize = computed(() => (isNav.value || props.slim ? 20 : 22))

const densityClass = computed(() => {
  const d = listCtx?.density?.value || 'default'
  if (isNav.value && (d === 'compact' || props.slim)) {
    return 'ui-list-item--nav-compact min-h-8 px-2.5 py-1 text-[0.8125rem]'
  }
  if (d === 'compact' || props.slim) return 'min-h-9 px-3 py-1.5 text-sm'
  return 'min-h-11 px-4 py-2 text-base'
})

const roundedClass = computed(() => getRoundedClass(props.rounded, ''))

const itemStyle = computed(() => {
  const c = props.color
  if (props.active) {
    const resolved = c ? resolveColor(c) : undefined
    if (props.plainActive) {
      return resolved ? { color: resolved } : undefined
    }
    return {
      ...(resolved ? { color: resolved } : {}),
      backgroundColor: c
        ? resolveColor(c, 0.12)
        : 'rgba(var(--ui-on-surface), var(--ui-activated-opacity))',
    }
  }
  // For RouterLink items, expose active color tokens applied only when `.router-link-active` matches
  if (props.to) {
    return {
      '--ui-list-active-color': c ? resolveColor(c) : 'inherit',
      '--ui-list-active-bg': c
        ? resolveColor(c, 0.12)
        : 'rgba(var(--ui-on-surface), var(--ui-activated-opacity))',
    }
  }
  return undefined
})
</script>

<style>
:where(.ui-list-item) {
  gap: 0.625rem;
}

:where(.ui-list-item--nav) {
  border-radius: 8px;
}

:where(.ui-list-item--nav-compact) {
  font-weight: 500;
}

.ui-list-item.router-link-active {
  color: var(--ui-list-active-color, rgb(var(--ui-primary)));
  background-color: var(--ui-list-active-bg, rgba(var(--ui-primary), 0.12));
}
</style>
