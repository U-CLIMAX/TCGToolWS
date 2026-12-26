<template>
  <div class="w-full flex items-center py-1.5">
    <input
      type="range"
      class="ui-slider w-full cursor-pointer"
      :value="modelValue"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
      :style="sliderStyle"
      @input="onInput"
      @pointerdown="emit('start', Number(modelValue))"
      @pointerup="emit('end', Number(modelValue))"
      @pointercancel="emit('end', Number(modelValue))"
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const props = defineProps({
  modelValue: {
    type: [Number, String],
    default: 0,
  },
  min: {
    type: [Number, String],
    default: 0,
  },
  max: {
    type: [Number, String],
    default: 100,
  },
  step: {
    type: [Number, String],
    default: 1,
  },
  color: {
    type: String,
    default: 'primary',
  },
  trackSize: {
    type: [Number, String],
    default: 4,
  },
  thumbSize: {
    type: [Number, String],
    default: 16,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue', 'start', 'end'])

const percent = computed(() => {
  const min = Number(props.min)
  const max = Number(props.max)
  const val = Number(props.modelValue)
  if (max <= min) return 0
  return Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100))
})

const sliderStyle = computed(() => ({
  '--ui-slider-color': resolveColor(props.color) || 'rgb(var(--ui-primary))',
  '--ui-slider-pct': `${percent.value}%`,
  '--ui-slider-track': `${props.trackSize}px`,
  '--ui-slider-thumb': `${props.thumbSize}px`,
}))

const onInput = (event) => {
  emit('update:modelValue', Number(event.target.value))
}
</script>

<style scoped>
.ui-slider {
  -webkit-appearance: none;
  appearance: none;
  height: var(--ui-slider-track, 4px);
  border-radius: 9999px;
  background: linear-gradient(
    to right,
    var(--ui-slider-color) 0%,
    var(--ui-slider-color) var(--ui-slider-pct),
    rgba(var(--ui-on-surface), 0.2) var(--ui-slider-pct),
    rgba(var(--ui-on-surface), 0.2) 100%
  );
  outline: none;
}

.ui-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: var(--ui-slider-thumb, 16px);
  height: var(--ui-slider-thumb, 16px);
  border-radius: 50%;
  background: var(--ui-slider-color);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  cursor: pointer;
  transition: transform 0.12s ease;
}

.ui-slider::-webkit-slider-thumb:hover {
  transform: scale(1.12);
}

.ui-slider::-moz-range-thumb {
  width: var(--ui-slider-thumb, 16px);
  height: var(--ui-slider-thumb, 16px);
  border: 0;
  border-radius: 50%;
  background: var(--ui-slider-color);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  cursor: pointer;
}
</style>
