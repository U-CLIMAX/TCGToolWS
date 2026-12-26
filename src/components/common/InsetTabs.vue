<template>
  <div
    v-bind="$attrs"
    role="tablist"
    class="inset-tabs-shell relative inline-grid auto-cols-fr grid-flow-col items-center rounded-pill overflow-hidden text-medium-emphasis"
    :class="[themeClass, { 'w-full': shouldGrow }]"
  >
    <!-- Sliding active pill indicator (GPU transform, flush with shell) -->
    <span
      v-if="activeIndex >= 0 && options.length > 0"
      class="inset-tabs-slider pointer-events-none absolute top-0 bottom-0 left-0 rounded-pill"
      :style="sliderStyle"
      aria-hidden="true"
    />

    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === opt.value"
      class="inset-tab relative z-1 inline-flex items-center justify-center rounded-pill border-0 bg-transparent font-medium transition-colors duration-200 cursor-pointer select-none whitespace-nowrap ui-focus-ring"
      :class="[
        density === 'compact' ? 'h-9 px-5 text-sm' : 'h-11 px-6 text-sm',
        !shouldGrow ? 'min-w-[84px]' : '',
        modelValue === opt.value ? '' : 'text-medium-emphasis hover:text-high-emphasis',
      ]"
      :style="modelValue === opt.value ? activeTextStyle : undefined"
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

const themeClass = computed(() => (uiStore.theme === 'dark' ? 'theme-dark' : 'theme-light'))

const activeIndex = computed(() => props.options.findIndex((o) => o.value === props.modelValue))

const sliderStyle = computed(() => ({
  width: `${100 / Math.max(1, props.options.length)}%`,
  transform: `translateX(${activeIndex.value * 100}%)`,
  backgroundColor: uiStore.theme === 'dark' ? '#212121' : '#f5f5f5',
}))

const activeTextStyle = computed(() => ({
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

.inset-tabs-slider {
  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  will-change: transform;
}
</style>
