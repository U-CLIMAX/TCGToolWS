<template>
  <div
    role="alert"
    class="flex items-start gap-2.5 rounded-lg border-solid text-sm leading-relaxed"
    :class="density === 'compact' ? 'px-3 py-2' : 'px-4 py-3'"
    :style="alertStyle"
  >
    <UiIcon v-if="resolvedIcon" :icon="resolvedIcon" :size="20" class="mt-0.5 shrink-0" />
    <div class="min-w-0 flex-1">
      <div v-if="title" class="font-semibold mb-0.5">{{ title }}</div>
      <slot>{{ text }}</slot>
    </div>
    <button
      v-if="closable"
      type="button"
      class="inline-flex items-center justify-center rounded-circle border-0 bg-transparent text-current opacity-70 hover:opacity-100 cursor-pointer p-0.5 shrink-0"
      aria-label="关闭"
      @click="emit('click:close')"
    >
      <span class="i-mdi:close text-[18px]" />
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor, resolveOnColor } from '@/utils/colorPalette'

const TYPE_ICONS = {
  info: 'i-mdi:information',
  success: 'i-mdi:check-circle',
  warning: 'i-mdi:alert',
  error: 'i-mdi:alert-circle',
}

const props = defineProps({
  type: {
    type: String,
    default: 'info',
  },
  color: {
    type: String,
    default: '',
  },
  variant: {
    type: String,
    default: 'tonal', // tonal | flat | outlined
  },
  density: {
    type: String,
    default: 'default',
  },
  title: {
    type: String,
    default: '',
  },
  text: {
    type: String,
    default: '',
  },
  icon: {
    type: [String, Boolean],
    default: undefined,
  },
  closable: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['click:close'])

const activeColor = computed(() => props.color || props.type || 'info')

const resolvedIcon = computed(() => {
  if (props.icon === false) return ''
  if (typeof props.icon === 'string' && props.icon) return props.icon
  return TYPE_ICONS[props.type] || ''
})

const alertStyle = computed(() => {
  const c = activeColor.value
  if (props.variant === 'outlined') {
    return {
      borderWidth: '1px',
      borderColor: resolveColor(c),
      backgroundColor: 'transparent',
      color: resolveColor(c),
    }
  }
  if (props.variant === 'flat') {
    return {
      borderWidth: '0',
      backgroundColor: resolveColor(c),
      color: resolveOnColor(c),
    }
  }
  return {
    borderWidth: '1px',
    borderColor: resolveColor(c, 0.25),
    backgroundColor: resolveColor(c, 0.14),
    color: resolveColor(c),
  }
})
</script>
