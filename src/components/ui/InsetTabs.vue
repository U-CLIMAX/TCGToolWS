<template>
  <div
    v-bind="$attrs"
    role="tablist"
    class="inset-tabs-shell inline-flex items-center p-1 rounded-pill text-medium-emphasis"
    :class="[themeClass, { 'w-full': shouldGrow }]"
  >
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === opt.value"
      class="relative inline-flex items-center justify-center rounded-pill border-0 font-medium transition-all duration-200 cursor-pointer select-none ui-focus-ring"
      :class="[
        density === 'compact' ? 'h-8 px-4 text-sm' : 'h-9 px-5 text-sm',
        shouldGrow ? 'flex-1' : '',
        modelValue === opt.value
          ? 'inset-tab--active shadow-sm'
          : 'bg-transparent text-medium-emphasis hover:text-high-emphasis',
      ]"
      :style="modelValue === opt.value ? activeStyle : undefined"
      @click="$emit('update:modelValue', opt.value)"
    >
      <slot name="tab-item" :option="opt">
        {{ opt.title }}
      </slot>
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useUIStore } from '@/stores/ui'
import { useDisplay } from '@/composables/useDisplay'
import { resolveColor } from '@/utils/colorPalette'

const { smAndDown } = useDisplay()

const props = defineProps({
  modelValue: {
    type: [String, Number],
    required: true,
  },
  options: {
    type: Array,
    required: true,
  },
  color: {
    type: String,
    default: 'primary',
  },
  density: {
    type: String,
    default: 'compact',
  },
  grow: {
    type: Boolean,
    default: undefined,
  },
})

defineEmits(['update:modelValue'])

const uiStore = useUIStore()

const shouldGrow = computed(() => props.grow ?? smAndDown.value)

const themeClass = computed(() => {
  return uiStore.theme === 'dark' ? 'theme-dark' : 'theme-light'
})

const activeStyle = computed(() => ({
  backgroundColor: uiStore.theme === 'dark' ? '#212121' : '#f5f5f5',
  color: resolveColor(props.color) || 'rgb(var(--ui-primary))',
}))
</script>

<style scoped>
.inset-tabs-shell {
  background: rgba(var(--ui-surface), 0.5);
  filter: drop-shadow(0px 0px 2px rgba(0, 0, 0, 0.2));
}

.inset-tabs-shell.theme-dark {
  filter: drop-shadow(0px 0px 2px rgba(255, 255, 255, 0.2));
}
</style>
