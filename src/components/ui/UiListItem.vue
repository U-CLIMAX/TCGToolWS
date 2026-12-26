<template>
  <component
    :is="rootTag"
    v-bind="linkAttrs"
    role="listitem"
    class="ui-list-item flex items-center gap-2.5 w-full text-left border-0 bg-transparent transition-colors duration-150 select-none no-underline"
    :class="[
      densityClass,
      roundedClass,
      {
        'ui-list-item--active': active,
        'cursor-pointer hover:bg-[rgba(var(--ui-on-surface),var(--ui-hover-opacity))]':
          isInteractive && !disabled,
        'opacity-40 pointer-events-none': disabled,
      },
    ]"
    :style="itemStyle"
    @click="onClick"
  >
    <slot name="prepend">
      <UiIcon v-if="prependIcon" :icon="prependIcon" :size="20" class="shrink-0" />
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
import { computed, inject } from 'vue'
import { RouterLink } from 'vue-router'
import { resolveColor } from '@/utils/colorPalette'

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
})

const emit = defineEmits(['click'])
const listCtx = inject(LIST_KEY, null)

const isInteractive = computed(() => Boolean(props.to || props.href || props.link))

const rootTag = computed(() => {
  if (props.to) return RouterLink
  if (props.href) return 'a'
  if (props.link) return 'button'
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
  if (props.link) return { type: 'button' }
  return {}
})

const densityClass = computed(() => {
  const d = listCtx?.density?.value || 'default'
  if (d === 'compact' || props.slim) return 'min-h-9 px-3 py-1.5 text-sm'
  return 'min-h-11 px-4 py-2 text-sm'
})

const roundedClass = computed(() => {
  if (props.rounded) return `rounded-${props.rounded}`
  if (listCtx?.nav?.value) return 'rounded-lg'
  return ''
})

const itemStyle = computed(() => {
  const style = { color: 'inherit' }
  if (props.active) {
    const c = props.color || 'primary'
    style.color = resolveColor(c)
    style.backgroundColor = resolveColor(c, 0.14)
  } else if (props.color) {
    style.color = resolveColor(props.color)
  }
  return style
})

const onClick = (event) => {
  if (!props.disabled) emit('click', event)
}
</script>
