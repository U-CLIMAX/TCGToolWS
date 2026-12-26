<template>
  <div
    class="flex items-center gap-2.5 p-2.5 rounded-lg ui-border bg-[rgba(var(--ui-surface),0.5)]"
  >
    <label class="relative w-9 h-9 rounded-lg overflow-hidden ui-border cursor-pointer shrink-0">
      <span class="absolute inset-0" :style="{ backgroundColor: rgbHex }" />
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
      maxlength="7"
      placeholder="#RRGGBB"
      class="flex-1 min-w-0 h-9 px-2.5 rounded-md ui-border bg-transparent text-sm text-high-emphasis font-mono outline-none focus:border-primary"
      @change="onHexChange"
    />
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  modelValue: {
    type: String,
    default: '#000000',
  },
})

const emit = defineEmits(['update:modelValue'])

const normalizeHex = (input) => {
  const raw = String(input || '')
    .trim()
    .replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`.toUpperCase()
  }
  if (/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(raw)) {
    return `#${raw.slice(0, 6)}`.toUpperCase()
  }
  return '#000000'
}

const rgbHex = ref('#000000')
const hexInput = ref('#000000')

// Sync internal hex state when modelValue changes externally
watch(
  () => props.modelValue,
  (val) => {
    const normalized = normalizeHex(val)
    rgbHex.value = normalized
    hexInput.value = normalized
  },
  { immediate: true }
)

const updateColor = (val) => {
  const normalized = normalizeHex(val)
  rgbHex.value = normalized
  hexInput.value = normalized
  emit('update:modelValue', normalized)
}

const onNativeColorInput = (event) => updateColor(event.target.value)
const onHexChange = (event) => updateColor(event.target.value)
</script>
