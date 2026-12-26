<template>
  <button
    type="button"
    role="tab"
    :aria-selected="isSelected"
    :disabled="disabled"
    class="relative inline-flex items-center justify-center gap-1.5 px-4 h-10 text-sm font-medium bg-transparent border-0 cursor-pointer shrink-0 transition-colors duration-150 ui-focus-ring"
    :class="[
      tabsCtx?.grow?.value ? 'flex-1' : '',
      isSelected ? 'text-high-emphasis' : 'text-medium-emphasis hover:text-high-emphasis',
      disabled ? 'opacity-40 pointer-events-none' : '',
    ]"
    :style="isSelected ? { color: activeColor } : undefined"
    @click="onClick"
  >
    <slot />
    <span
      v-if="isSelected"
      class="absolute bottom-0 left-2 right-2 h-0.5 rounded-pill"
      :style="{ backgroundColor: activeColor }"
    />
  </button>
</template>

<script setup>
import { computed, inject } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const TABS_KEY = Symbol.for('ui-tabs')

const props = defineProps({
  value: {
    type: [String, Number],
    required: true,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
})

const tabsCtx = inject(TABS_KEY, null)

const isSelected = computed(() => tabsCtx?.activeValue?.value === props.value)
const activeColor = computed(
  () => resolveColor(tabsCtx?.color?.value || 'primary') || 'rgb(var(--ui-primary))'
)

const onClick = () => {
  if (!props.disabled) tabsCtx?.select(props.value)
}
</script>
