<template>
  <hr
    v-if="!vertical"
    class="w-full border-0 m-0 shrink-0"
    :style="{ height: '1px', backgroundColor: dividerColor }"
  />
  <span
    v-else
    class="inline-block self-stretch shrink-0"
    :style="{ width: '1px', backgroundColor: dividerColor }"
    aria-hidden="true"
  />
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const props = defineProps({
  vertical: {
    type: Boolean,
    default: false,
  },
  color: {
    type: String,
    default: '',
  },
  opacity: {
    type: [Number, String],
    default: undefined,
  },
})

const dividerColor = computed(() => {
  if (props.color) {
    return props.opacity !== undefined
      ? resolveColor(props.color, Number(props.opacity))
      : resolveColor(props.color)
  }
  const op = props.opacity !== undefined ? props.opacity : 'var(--ui-border-opacity)'
  return `rgba(var(--ui-border-color), ${op})`
})
</script>
