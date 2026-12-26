<template>
  <div
    role="tablist"
    class="flex items-center overflow-x-auto no-scrollbar border-0 border-b border-solid border-[rgba(var(--ui-border-color),var(--ui-border-opacity))]"
    :class="grow ? 'w-full' : ''"
  >
    <slot />
  </div>
</template>

<script setup>
import { computed, provide } from 'vue'

const TABS_KEY = Symbol.for('ui-tabs')

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: undefined,
  },
  color: {
    type: String,
    default: 'primary',
  },
  grow: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue'])

provide(TABS_KEY, {
  activeValue: computed(() => props.modelValue),
  color: computed(() => props.color),
  grow: computed(() => props.grow),
  select: (val) => emit('update:modelValue', val),
})
</script>

<style scoped>
.no-scrollbar {
  scrollbar-width: none;
}
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
</style>
