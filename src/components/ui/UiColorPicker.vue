<template>
  <div class="flex flex-col gap-3 p-3 rounded-lg ui-border bg-[rgba(var(--ui-surface),0.5)]">
    <!-- Native color picker + Hex input -->
    <div class="flex items-center gap-2.5">
      <label
        class="relative w-10 h-10 rounded-lg overflow-hidden ui-border cursor-pointer shrink-0 ui-checkerboard"
      >
        <span class="absolute inset-0" :style="{ backgroundColor: previewColor }" />
        <input
          type="color"
          :value="rgbHex"
          class="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
          @input="onNativeColorInput"
        />
      </label>

      <input
        type="text"
        :value="hexInput"
        maxlength="9"
        placeholder="#RRGGBBAA"
        class="flex-1 min-w-0 h-9 px-2.5 rounded-md ui-border bg-transparent text-sm text-high-emphasis font-mono outline-none focus:border-primary"
        @change="onHexChange"
      />
    </div>

    <!-- Opacity / Alpha slider (preserves #RRGGBBAA for translucent PNG exports) -->
    <div v-if="showAlpha" class="flex flex-col gap-1">
      <div class="flex items-center justify-between text-caption text-medium-emphasis">
        <span>不透明度</span>
        <span class="font-mono">{{ alphaPercent }}%</span>
      </div>
      <UiSlider
        :model-value="alphaPercent"
        :min="0"
        :max="100"
        :step="1"
        color="primary"
        @update:model-value="onAlphaChange"
      />
    </div>

    <!-- Preset swatches -->
    <div class="flex flex-wrap gap-1.5">
      <button
        v-for="swatch in swatches"
        :key="swatch"
        type="button"
        class="w-6 h-6 rounded-md border border-solid border-white/25 cursor-pointer transition-transform hover:scale-110 ui-checkerboard relative overflow-hidden p-0"
        :title="swatch"
        @click="applySwatch(swatch)"
      >
        <span class="absolute inset-0" :style="{ backgroundColor: swatch }" />
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  modelValue: {
    type: String,
    default: '#000000FF',
  },
  showAlpha: {
    type: Boolean,
    default: true,
  },
  swatches: {
    type: Array,
    default: () => [
      '#000000',
      '#1C1D25',
      '#212121',
      '#424242',
      '#FFFFFF',
      '#F5F5F5',
      '#E85A6A',
      '#2196F3',
      '#4CAF50',
      '#FFC107',
      '#9C27B0',
      '#000000CC',
      '#FFFFFFCC',
      '#00000000',
    ],
  },
})

const emit = defineEmits(['update:modelValue'])

const parseHex = (input) => {
  const raw = String(input || '')
    .trim()
    .replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    const rgb = `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`.toUpperCase()
    return { rgb, alpha: 255 }
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return { rgb: `#${raw}`.toUpperCase(), alpha: 255 }
  }
  if (/^[0-9a-fA-F]{8}$/.test(raw)) {
    return {
      rgb: `#${raw.slice(0, 6)}`.toUpperCase(),
      alpha: parseInt(raw.slice(6, 8), 16),
    }
  }
  return { rgb: '#000000', alpha: 255 }
}

const formatHex = (rgb, alpha, includeAlpha) => {
  const cleanRgb = rgb.toUpperCase()
  if (!includeAlpha) return cleanRgb
  const aHex = Math.round(Math.min(255, Math.max(0, alpha)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase()
  return `${cleanRgb}${aHex}`
}

const rgbHex = ref('#000000')
const alphaByte = ref(255)
const hexInput = ref('#000000FF')

// Sync internal RGB + alpha state when modelValue changes externally
watch(
  () => props.modelValue,
  (val) => {
    const parsed = parseHex(val)
    rgbHex.value = parsed.rgb
    alphaByte.value = parsed.alpha
    hexInput.value = formatHex(parsed.rgb, parsed.alpha, props.showAlpha)
  },
  { immediate: true }
)

const alphaPercent = computed(() => Math.round((alphaByte.value / 255) * 100))

const previewColor = computed(() => {
  const r = parseInt(rgbHex.value.slice(1, 3), 16)
  const g = parseInt(rgbHex.value.slice(3, 5), 16)
  const b = parseInt(rgbHex.value.slice(5, 7), 16)
  const a = +(alphaByte.value / 255).toFixed(3)
  return `rgba(${r}, ${g}, ${b}, ${a})`
})

const emitCurrent = () => {
  const formatted = formatHex(rgbHex.value, alphaByte.value, props.showAlpha)
  hexInput.value = formatted
  emit('update:modelValue', formatted)
}

const onNativeColorInput = (event) => {
  rgbHex.value = event.target.value.toUpperCase()
  emitCurrent()
}

const onAlphaChange = (pct) => {
  alphaByte.value = Math.round((pct / 100) * 255)
  emitCurrent()
}

const onHexChange = (event) => {
  const parsed = parseHex(event.target.value)
  rgbHex.value = parsed.rgb
  alphaByte.value = props.showAlpha ? parsed.alpha : 255
  emitCurrent()
}

const applySwatch = (swatch) => {
  const parsed = parseHex(swatch)
  rgbHex.value = parsed.rgb
  alphaByte.value = props.showAlpha ? parsed.alpha : 255
  emitCurrent()
}
</script>

<style scoped>
.ui-checkerboard {
  background-image:
    linear-gradient(45deg, rgba(128, 128, 128, 0.3) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(128, 128, 128, 0.3) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(128, 128, 128, 0.3) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(128, 128, 128, 0.3) 75%);
  background-size: 10px 10px;
  background-position:
    0 0,
    0 5px,
    5px -5px,
    -5px 0;
}
</style>
