<template>
  <component
    :is="tag"
    class="ui-card relative flex flex-col overflow-hidden text-high-emphasis transition-shadow duration-150"
    :class="[surfaceClass, roundedClass, elevationClass]"
    :style="cardStyle"
  >
    <div
      v-if="title || $slots.title || $slots.prepend || $slots.append"
      class="flex items-center gap-2 px-4 pt-4 pb-2"
    >
      <slot name="prepend" />
      <div class="min-w-0 flex-1">
        <div v-if="title || $slots.title" class="text-h6 font-semibold truncate">
          <slot name="title">{{ title }}</slot>
        </div>
        <div v-if="subtitle || $slots.subtitle" class="text-body-2 text-medium-emphasis">
          <slot name="subtitle">{{ subtitle }}</slot>
        </div>
      </div>
      <slot name="append" />
    </div>

    <slot />

    <div v-if="$slots.actions" class="flex items-center gap-2 px-4 py-3">
      <slot name="actions" />
    </div>
  </component>
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const props = defineProps({
  tag: {
    type: String,
    default: 'div',
  },
  variant: {
    type: String,
    default: 'elevated', // elevated | flat | tonal | outlined | text
  },
  color: {
    type: String,
    default: '',
  },
  rounded: {
    type: String,
    default: 'lg',
  },
  elevation: {
    type: [Number, String],
    default: undefined,
  },
  title: {
    type: String,
    default: '',
  },
  subtitle: {
    type: String,
    default: '',
  },
})

const surfaceClass = computed(() => {
  if (props.variant === 'outlined') return 'bg-surface ui-border'
  if (props.variant === 'text') return 'bg-transparent'
  return 'bg-surface'
})

const roundedClass = computed(() => {
  if (!props.rounded) return 'rounded-lg'
  if (props.rounded === '0') return 'rounded-none'
  return `rounded-${props.rounded}`
})

const elevationClass = computed(() => {
  if (props.elevation !== undefined) return `elevation-${props.elevation}`
  if (props.variant === 'elevated') return 'elevation-2'
  return ''
})

const cardStyle = computed(() => {
  if (!props.color) return undefined
  if (props.variant === 'tonal') {
    return {
      backgroundColor: resolveColor(props.color, 0.14),
      color: resolveColor(props.color),
    }
  }
  if (props.variant === 'outlined') {
    return { borderColor: resolveColor(props.color) }
  }
  return { backgroundColor: resolveColor(props.color) }
})
</script>
