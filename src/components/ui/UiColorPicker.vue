<template>
  <div class="ui-color-picker select-none">
    <!-- 2D Saturation / Value Canvas -->
    <div
      ref="canvasRef"
      class="relative w-full h-[150px] rounded-md overflow-hidden cursor-crosshair touch-none"
      :style="{ backgroundColor: pureHueColor }"
      @pointerdown="onCanvasPointerDown"
      @pointermove="onCanvasPointerMove"
      @pointerup="onCanvasPointerUp"
      @pointercancel="onCanvasPointerUp"
      @lostpointercapture="onCanvasPointerUp"
    >
      <div class="ui-cp-sat-overlay absolute inset-0 rounded-md pointer-events-none" />
      <div class="ui-cp-val-overlay absolute inset-0 rounded-md pointer-events-none" />
      <div
        class="absolute inset-0 rounded-md pointer-events-none ring-1 ring-inset ring-on-surface/15"
      />
      <span
        class="absolute w-3.5 h-3.5 rounded-full border-2 border-solid border-white ring-1 ring-black/50 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        :style="{ left: `${hsva.s}%`, top: `${100 - hsva.v}%` }"
      />
    </div>

    <!-- Controls: Eyedropper + Preview Dot + Hue & Alpha Sliders -->
    <div class="flex items-center gap-3 pt-4 pb-3 px-1">
      <button
        v-if="supportsEyeDropper"
        type="button"
        class="inline-flex items-center justify-center w-8 h-8 rounded-full border-0 bg-transparent text-medium-emphasis hover:text-high-emphasis hover:bg-on-surface/8 ui-focus-ring shrink-0 transition-colors"
        aria-label="吸色器"
        @click="openEyeDropper"
      >
        <UiIcon icon="i-mdi:eyedropper" :size="20" />
      </button>

      <div class="relative w-8 h-8 rounded-full overflow-hidden shrink-0 ui-cp-checkerboard">
        <span class="absolute inset-0 rounded-full" :style="{ backgroundColor: previewRgba }" />
        <span
          class="absolute inset-0 rounded-full pointer-events-none ring-1 ring-inset ring-on-surface/22"
        />
      </div>

      <div class="flex-1 min-w-0 flex flex-col gap-2">
        <!-- Hue Slider -->
        <div class="relative flex items-center h-5">
          <div class="ui-cp-hue-track absolute inset-x-0 h-2 rounded-full pointer-events-none" />
          <input
            type="range"
            min="0"
            max="360"
            step="1"
            aria-label="色相"
            class="ui-cp-range relative z-1 w-full h-5 m-0 bg-transparent cursor-pointer"
            :value="Math.round(hsva.h)"
            @input="onHueInput"
          />
        </div>

        <!-- Alpha Slider -->
        <div v-if="showAlpha" class="relative flex items-center h-5">
          <div
            class="absolute inset-x-0 h-2 rounded-full overflow-hidden ui-cp-checkerboard pointer-events-none"
          >
            <span
              class="absolute inset-0 rounded-full"
              :style="{ background: alphaTrackGradient }"
            />
            <span class="absolute inset-0 rounded-full ring-1 ring-inset ring-on-surface/22" />
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            aria-label="不透明度"
            class="ui-cp-range relative z-1 w-full h-5 m-0 bg-transparent cursor-pointer"
            :value="alphaValue"
            @input="onAlphaInput"
          />
        </div>
      </div>
    </div>

    <!-- Numeric / Hex Inputs + Mode Switcher -->
    <div class="flex items-start gap-2 px-1 pt-1">
      <!-- RGBA / HSLA Channel Inputs -->
      <template v-if="mode !== 'hexa'">
        <div
          v-for="field in activeChannelFields"
          :key="field.key"
          class="flex-1 min-w-0 flex flex-col items-center"
        >
          <input
            type="text"
            :inputmode="field.inputmode"
            :aria-label="field.label"
            class="w-full h-8 px-1.5 border-0 rounded-3sm bg-on-surface/12 text-high-emphasis text-sm text-center outline-none transition-shadow duration-150 focus:ring-2 focus:ring-inset focus:ring-primary"
            :value="getFieldValue(field.key, channelValues[field.key])"
            @focus="startEdit(field.key, channelValues[field.key])"
            @input="onChannelInput(field.key, $event)"
            @blur="endEdit"
          />
          <span class="text-xs text-medium-emphasis mt-1">{{ field.label }}</span>
        </div>
      </template>

      <!-- HEX / HEXA Input -->
      <div v-else class="flex-1 min-w-0 flex flex-col items-center">
        <input
          type="text"
          :maxlength="showAlpha ? 9 : 7"
          aria-label="HEX"
          class="w-full h-8 px-1.5 border-0 rounded-3sm bg-on-surface/12 text-high-emphasis text-sm text-center font-mono uppercase outline-none transition-shadow duration-150 focus:ring-2 focus:ring-inset focus:ring-primary"
          :value="getFieldValue('hex', hexDisplay)"
          @focus="startEdit('hex', hexDisplay)"
          @input="onHexTextInput"
          @blur="onHexBlur"
        />
        <span class="text-xs text-medium-emphasis mt-1">
          {{ showAlpha ? 'HEXA' : 'HEX' }}
        </span>
      </div>

      <!-- Mode Cycle Button -->
      <button
        type="button"
        class="inline-flex items-center justify-center w-8 h-8 rounded-full border-0 bg-transparent text-medium-emphasis hover:text-high-emphasis hover:bg-on-surface/8 ui-focus-ring shrink-0 transition-colors"
        aria-label="切换色彩格式"
        @click="cycleMode"
      >
        <UiIcon icon="i-mdi:unfold-more-horizontal" :size="18" />
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'

const props = defineProps({
  modelValue: {
    type: String,
    default: '#000000',
  },
  showAlpha: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits(['update:modelValue'])

const MODES = ['rgba', 'hsla', 'hexa']
const RGB_FIELDS = [
  { key: 'r', label: 'R', inputmode: 'numeric' },
  { key: 'g', label: 'G', inputmode: 'numeric' },
  { key: 'b', label: 'B', inputmode: 'numeric' },
]
const HSL_FIELDS = [
  { key: 'h', label: 'H', inputmode: 'numeric' },
  { key: 's', label: 'S', inputmode: 'decimal' },
  { key: 'l', label: 'L', inputmode: 'decimal' },
]
const ALPHA_FIELD = { key: 'a', label: 'A', inputmode: 'decimal' }
const RGBA_FIELDS = [...RGB_FIELDS, ALPHA_FIELD]
const HSLA_FIELDS = [...HSL_FIELDS, ALPHA_FIELD]

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const RGBA_RE =
  /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i
const supportsEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window

const clamp = (val, min, max) => (val < min ? min : val > max ? max : val)
const roundTo2 = (val) => Math.round(val * 100) / 100
const toHexByte = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase()

const hsvToRgb = (h, s, v) => {
  const sn = s / 100
  const vn = v / 100
  const c = vn * sn
  const hp = (((h % 360) + 360) % 360) / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  const m = vn - c
  let r1 = 0
  let g1 = 0
  let b1 = 0

  if (hp < 1) [r1, g1, b1] = [c, x, 0]
  else if (hp < 2) [r1, g1, b1] = [x, c, 0]
  else if (hp < 3) [r1, g1, b1] = [0, c, x]
  else if (hp < 4) [r1, g1, b1] = [0, x, c]
  else if (hp < 5) [r1, g1, b1] = [x, 0, c]
  else [r1, g1, b1] = [c, 0, x]

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  }
}

const rgbToHsv = (r, g, b) => {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min

  let h = 0
  if (d !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6)
    else if (max === gn) h = 60 * ((bn - rn) / d + 2)
    else h = 60 * ((rn - gn) / d + 4)
    if (h < 0) h += 360
  }

  return {
    h,
    s: max === 0 ? 0 : (d / max) * 100,
    v: max * 100,
  }
}

const hsvToHsl = (h, s, v) => {
  const sn = s / 100
  const vn = v / 100
  const l = vn * (1 - sn / 2)
  const sl = l === 0 || l === 1 ? 0 : (vn - l) / Math.min(l, 1 - l)
  return { h: Math.round(h), s: roundTo2(sl), l: roundTo2(l) }
}

const hslToHsv = (h, s, l) => {
  const v = l + s * Math.min(l, 1 - l)
  const sv = v === 0 ? 0 : 2 * (1 - l / v)
  return { h, s: sv * 100, v: v * 100 }
}

const formatColorOutput = (r, g, b, a, includeAlpha) => {
  const base = `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`
  if (!includeAlpha) return base
  const alphaByte = clamp(Math.round(a * 255), 0, 255)
  return alphaByte < 255 ? `${base}${toHexByte(alphaByte)}` : base
}

const parseColor = (input) => {
  const str = String(input || '').trim()
  if (!str) return null

  const hexMatch = HEX_RE.exec(str)
  if (hexMatch) {
    const hex = hexMatch[1]
    if (hex.length === 3 || hex.length === 4) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
        a: hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1,
      }
    }
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
    }
  }

  const rgbaMatch = RGBA_RE.exec(str)
  if (rgbaMatch) {
    let a = 1
    if (rgbaMatch[4] !== undefined) {
      a = rgbaMatch[4].endsWith('%') ? parseFloat(rgbaMatch[4]) / 100 : parseFloat(rgbaMatch[4])
    }
    return {
      r: clamp(Math.round(parseFloat(rgbaMatch[1])), 0, 255),
      g: clamp(Math.round(parseFloat(rgbaMatch[2])), 0, 255),
      b: clamp(Math.round(parseFloat(rgbaMatch[3])), 0, 255),
      a: clamp(Number.isFinite(a) ? a : 1, 0, 1),
    }
  }

  return null
}

const canvasRef = ref(null)
const mode = ref('rgba')
const hsva = reactive({ h: 0, s: 0, v: 0, a: 1 })
const editingField = ref(null)
const draftValue = ref('')
let dragRect = null

const rgb = computed(() => hsvToRgb(hsva.h, hsva.s, hsva.v))
const hsl = computed(() => hsvToHsl(hsva.h, hsva.s, hsva.v))
const alphaValue = computed(() => (props.showAlpha ? roundTo2(hsva.a) : 1))
const pureHueColor = computed(() => `hsl(${hsva.h}, 100%, 50%)`)
const previewRgba = computed(() => {
  const { r, g, b } = rgb.value
  return `rgba(${r}, ${g}, ${b}, ${alphaValue.value})`
})
const alphaTrackGradient = computed(() => {
  const { r, g, b } = rgb.value
  return `linear-gradient(to right, rgba(${r}, ${g}, ${b}, 0), rgba(${r}, ${g}, ${b}, 1))`
})
const hexDisplay = computed(() => {
  const { r, g, b } = rgb.value
  return formatColorOutput(r, g, b, alphaValue.value, props.showAlpha)
})
const activeChannelFields = computed(() => {
  if (mode.value === 'rgba') return props.showAlpha ? RGBA_FIELDS : RGB_FIELDS
  return props.showAlpha ? HSLA_FIELDS : HSL_FIELDS
})
const channelValues = computed(() => ({
  r: rgb.value.r,
  g: rgb.value.g,
  b: rgb.value.b,
  h: hsl.value.h,
  s: hsl.value.s,
  l: hsl.value.l,
  a: alphaValue.value,
}))

// Sync internal HSVA state when modelValue changes externally
watch(
  () => props.modelValue,
  (val) => {
    const parsed = parseColor(val)
    if (!parsed) return
    const nextAlpha = props.showAlpha ? parsed.a : 1
    const cur = rgb.value
    if (
      parsed.r === cur.r &&
      parsed.g === cur.g &&
      parsed.b === cur.b &&
      Math.round(nextAlpha * 255) === Math.round(hsva.a * 255)
    ) {
      return
    }
    const nextHsv = rgbToHsv(parsed.r, parsed.g, parsed.b)
    if (nextHsv.s !== 0) hsva.h = nextHsv.h
    hsva.s = nextHsv.s
    hsva.v = nextHsv.v
    hsva.a = nextAlpha
  },
  { immediate: true }
)

const emitCurrent = () => {
  const { r, g, b } = rgb.value
  const next = formatColorOutput(r, g, b, hsva.a, props.showAlpha)
  if (next !== props.modelValue) emit('update:modelValue', next)
}

const applyRgb = (r, g, b) => {
  const nextHsv = rgbToHsv(r, g, b)
  if (nextHsv.s !== 0) hsva.h = nextHsv.h
  hsva.s = nextHsv.s
  hsva.v = nextHsv.v
  emitCurrent()
}

const updateSvFromPointer = (event) => {
  if (!dragRect || !dragRect.width || !dragRect.height) return
  const x = clamp((event.clientX - dragRect.left) / dragRect.width, 0, 1)
  const y = clamp((event.clientY - dragRect.top) / dragRect.height, 0, 1)
  hsva.s = x * 100
  hsva.v = (1 - y) * 100
  emitCurrent()
}

const onCanvasPointerDown = (event) => {
  if (event.button !== 0 && event.pointerType === 'mouse') return
  const el = canvasRef.value
  if (!el) return
  dragRect = el.getBoundingClientRect()
  try {
    event.currentTarget.setPointerCapture?.(event.pointerId)
  } catch {
    // Ignore pointer capture errors on synthetic or interrupted WebKit pointers
  }
  updateSvFromPointer(event)
}

const onCanvasPointerMove = (event) => {
  if (!dragRect) return
  updateSvFromPointer(event)
}

const onCanvasPointerUp = (event) => {
  if (!dragRect) return
  dragRect = null
  if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
    event.currentTarget.releasePointerCapture(event.pointerId)
  }
}

const onHueInput = (event) => {
  hsva.h = clamp(Number(event.target.value) || 0, 0, 360)
  emitCurrent()
}

const onAlphaInput = (event) => {
  hsva.a = clamp(Number(event.target.value) || 0, 0, 1)
  emitCurrent()
}

const openEyeDropper = async () => {
  if (!supportsEyeDropper) return
  try {
    const result = await new window.EyeDropper().open()
    const parsed = parseColor(result?.sRGBHex)
    if (parsed) applyRgb(parsed.r, parsed.g, parsed.b)
  } catch {
    // User cancelled eyedropper
  }
}

const getFieldValue = (field, fallback) =>
  editingField.value === field ? draftValue.value : fallback

const startEdit = (field, initial) => {
  editingField.value = field
  draftValue.value = String(initial)
}

const endEdit = () => {
  editingField.value = null
}

const onChannelInput = (key, event) => {
  const raw = event.target.value
  draftValue.value = raw
  const trimmed = raw.trim()
  if (!trimmed) return
  const num = Number(trimmed)
  if (!Number.isFinite(num)) return

  if (key === 'a') {
    hsva.a = clamp(num, 0, 1)
    emitCurrent()
    return
  }

  if (mode.value === 'rgba') {
    const next = { ...rgb.value, [key]: clamp(Math.round(num), 0, 255) }
    applyRgb(next.r, next.g, next.b)
    return
  }

  const next = {
    ...hsl.value,
    [key]: key === 'h' ? clamp(Math.round(num), 0, 360) : clamp(num, 0, 1),
  }
  const nextHsv = hslToHsv(next.h, next.s, next.l)
  hsva.h = nextHsv.h
  hsva.s = nextHsv.s
  hsva.v = nextHsv.v
  emitCurrent()
}

const applyHexString = (hexStr, hasAlpha) => {
  const parsed = parseColor(hexStr)
  if (!parsed) return
  const nextHsv = rgbToHsv(parsed.r, parsed.g, parsed.b)
  if (nextHsv.s !== 0) hsva.h = nextHsv.h
  hsva.s = nextHsv.s
  hsva.v = nextHsv.v
  hsva.a = props.showAlpha ? (hasAlpha ? parsed.a : 1) : 1
  emitCurrent()
}

const onHexTextInput = (event) => {
  const raw = event.target.value
  draftValue.value = raw
  const cleaned = raw.trim().replace(/^#/, '')
  if (cleaned.length !== 6 && cleaned.length !== 8) return
  if (HEX_RE.test(cleaned)) applyHexString(`#${cleaned}`, cleaned.length === 8)
}

const onHexBlur = () => {
  const cleaned = draftValue.value.trim().replace(/^#/, '')
  if (HEX_RE.test(cleaned)) {
    applyHexString(`#${cleaned}`, cleaned.length === 4 || cleaned.length === 8)
  }
  endEdit()
}

const cycleMode = () => {
  endEdit()
  mode.value = MODES[(MODES.indexOf(mode.value) + 1) % MODES.length]
}
</script>

<style>
:where(.ui-color-picker) {
  width: 100%;
}
</style>

<style scoped>
.ui-cp-sat-overlay {
  background: linear-gradient(to right, #ffffff, rgba(255, 255, 255, 0));
}

.ui-cp-val-overlay {
  background: linear-gradient(to top, #000000, rgba(0, 0, 0, 0));
}

.ui-cp-checkerboard {
  background-image: conic-gradient(
    rgba(var(--ui-on-surface), 0.2) 25%,
    transparent 0 50%,
    rgba(var(--ui-on-surface), 0.2) 0 75%,
    transparent 0
  );
  background-size: 8px 8px;
  background-repeat: repeat;
}

.ui-cp-hue-track {
  background: linear-gradient(
    to right,
    #ff0000 0%,
    #ffff00 17%,
    #00ff00 33%,
    #00ffff 50%,
    #0000ff 67%,
    #ff00ff 83%,
    #ff0000 100%
  );
}

.ui-cp-range {
  -webkit-appearance: none;
  appearance: none;
  outline: none;
}

.ui-cp-range::-webkit-slider-runnable-track {
  height: 8px;
  background: transparent;
}

.ui-cp-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  margin-top: -3px;
  border: 0;
  border-radius: 50%;
  background: rgb(var(--ui-surface-variant));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  cursor: pointer;
  transition: transform 0.12s ease;
}

.ui-cp-range::-webkit-slider-thumb:hover,
.ui-cp-range:focus-visible::-webkit-slider-thumb {
  transform: scale(1.15);
}

.ui-cp-range::-moz-range-track {
  height: 8px;
  border: 0;
  background: transparent;
}

.ui-cp-range::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border: 0;
  border-radius: 50%;
  background: rgb(var(--ui-surface-variant));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  cursor: pointer;
}
</style>
