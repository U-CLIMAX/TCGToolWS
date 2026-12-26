<template>
  <div
    role="list"
    class="ui-list flex flex-col bg-surface text-high-emphasis"
    :class="[nav ? 'p-1.5 gap-0.5' : 'py-1', density === 'compact' ? 'text-sm' : 'text-base']"
  >
    <slot />
  </div>
</template>

<script setup>
import { computed, provide } from 'vue'

const LIST_KEY = Symbol.for('ui-list')

const props = defineProps({
  density: {
    type: String,
    default: 'default', // default | comfortable | compact
  },
  nav: {
    type: Boolean,
    default: false,
  },
  opened: {
    type: Array,
    default: undefined,
  },
})

const emit = defineEmits(['update:opened'])

const isGroupOpen = (val) => {
  return Array.isArray(props.opened) && props.opened.includes(val)
}

const toggleGroup = (val) => {
  const current = Array.isArray(props.opened) ? [...props.opened] : []
  const idx = current.indexOf(val)
  if (idx !== -1) current.splice(idx, 1)
  else current.push(val)
  emit('update:opened', current)
}

provide(LIST_KEY, {
  density: computed(() => props.density),
  nav: computed(() => props.nav),
  isGroupOpen,
  toggleGroup,
  hasControlledOpened: computed(() => props.opened !== undefined),
})
</script>
