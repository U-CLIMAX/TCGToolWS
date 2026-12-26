<template>
  <component
    :is="tag"
    class="ui-card flex flex-col overflow-hidden text-high-emphasis"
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
import { getElevationClass, getRoundedClass } from '@/utils/uiClasses'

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
    default: '',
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

const roundedClass = computed(() => getRoundedClass(props.rounded, ''))

const elevationClass = computed(() =>
  getElevationClass(props.elevation, props.variant === 'elevated' ? 'elevation-2' : '')
)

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

<style>
:where(.ui-card) {
  position: relative;
  border-radius: 16px;
  transition: box-shadow 150ms cubic-bezier(0.4, 0, 0.2, 1);
}
</style>
