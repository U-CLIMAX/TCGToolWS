<template>
  <component
    :is="clickable ? 'button' : 'span'"
    :type="clickable ? 'button' : undefined"
    class="ui-chip inline-flex items-center justify-center gap-1 select-none border-solid transition-all duration-150 shrink-0 align-middle"
    :class="[
      sizeClass,
      roundedClass,
      {
        'cursor-pointer active:scale-[0.96]': clickable && !disabled,
        'opacity-40 pointer-events-none': disabled,
      },
    ]"
    :style="chipStyle"
    @click="onClick"
  >
    <UiIcon v-if="prependIcon" :icon="prependIcon" :size="iconSize" />
    <slot name="prepend" />
    <span class="truncate"
      ><slot>{{ text }}</slot></span
    >
    <slot name="append" />
    <button
      v-if="closable"
      type="button"
      class="inline-flex items-center justify-center ml-0.5 -mr-1 rounded-circle border-0 bg-transparent text-current opacity-70 hover:opacity-100 cursor-pointer p-0.5"
      aria-label="关闭"
      @click.stop="emit('click:close')"
    >
      <span class="i-mdi:close-circle text-[14px]" />
    </button>
  </component>
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor, resolveOnColor } from '@/utils/colorPalette'
import { getRoundedClass } from '@/utils/uiClasses'

const props = defineProps({
  color: {
    type: String,
    default: '',
  },
  variant: {
    type: String,
    default: 'tonal', // tonal | flat | outlined | elevated | text
  },
  size: {
    type: String,
    default: 'default', // x-small | small | default | large
  },
  rounded: {
    type: String,
    default: '',
  },
  prependIcon: {
    type: [String, Object, Function],
    default: '',
  },
  text: {
    type: String,
    default: '',
  },
  closable: {
    type: Boolean,
    default: false,
  },
  clickable: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  label: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['click', 'click:close'])

const sizeClass = computed(() => {
  const map = {
    'x-small': 'h-5 px-1.5 text-[11px]',
    'small': 'h-6 px-2.5 text-xs',
    'default': 'h-7.5 px-3 text-[13px]',
    'large': 'h-9 px-3.5 text-sm',
  }
  return map[props.size] || map.default
})

const iconSize = computed(() => {
  if (props.size === 'x-small') return 12
  if (props.size === 'small') return 14
  return 16
})

const roundedClass = computed(() =>
  props.label ? 'rounded-md' : getRoundedClass(props.rounded, '')
)

const chipStyle = computed(() => {
  const c = props.color
  const resolved = resolveColor(c)
  if (props.variant === 'outlined') {
    return {
      borderWidth: '1px',
      borderColor: resolved || 'rgba(var(--ui-on-surface), 0.24)',
      backgroundColor: 'transparent',
      color: resolved || 'rgb(var(--ui-on-surface))',
    }
  }
  if (props.variant === 'flat' || props.variant === 'elevated') {
    return {
      borderWidth: '0',
      backgroundColor: resolved || 'rgba(var(--ui-on-surface), 0.14)',
      color: c ? resolveOnColor(c) : 'rgb(var(--ui-on-surface))',
    }
  }
  if (props.variant === 'text') {
    return {
      borderWidth: '0',
      backgroundColor: 'transparent',
      color: resolved || 'rgb(var(--ui-on-surface))',
    }
  }
  // tonal
  if (!c) return { borderWidth: '0' }
  return {
    borderWidth: '0',
    backgroundColor: resolveColor(c, 0.16),
    color: resolved,
  }
})

const onClick = (e) => {
  if (!props.disabled) emit('click', e)
}
</script>

<style>
:where(.ui-chip) {
  font-weight: 500;
  border-radius: 9999px;
  background-color: rgba(var(--ui-on-surface), 0.1);
  color: rgb(var(--ui-on-surface));
}
</style>

<style scoped>
.ui-chip {
  contain: layout paint style;
  font-family: inherit;
  line-height: 1;
}
</style>
