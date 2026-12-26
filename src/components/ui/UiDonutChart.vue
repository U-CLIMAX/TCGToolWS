<template>
  <div
    class="inline-flex items-center justify-center gap-5"
    :class="legendPosition === 'bottom' ? 'flex-col' : 'flex-row flex-wrap'"
  >
    <div
      class="relative inline-flex items-center justify-center shrink-0"
      :style="{ width: `${size}px`, height: `${size}px` }"
    >
      <svg :width="size" :height="size" viewBox="0 0 100 100" class="overflow-visible">
        <path
          v-for="seg in segments"
          :key="seg.key"
          :d="seg.d"
          :fill="seg.color"
          class="ui-donut-slice"
          :class="{ 'ui-donut-slice--revealed': revealed }"
        />
      </svg>

      <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
        <slot name="center" />
      </div>
    </div>

    <slot name="legend" :items="legendItems" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { resolveColor } from '@/utils/colorPalette'

const props = defineProps({
  items: {
    type: Array,
    default: () => [],
  },
  itemKey: {
    type: String,
    default: 'id',
  },
  size: {
    type: Number,
    default: 200,
  },
  innerCut: {
    type: [Number, String],
    default: 70,
  },
  gap: {
    type: [Number, String],
    default: 2,
  },
  rounded: {
    type: [Boolean, Number, String],
    default: 2,
  },
  legendPosition: {
    type: String,
    default: 'right', // right | bottom
  },
  reveal: {
    type: Boolean,
    default: true,
  },
})

const revealed = ref(!props.reveal)

onMounted(() => {
  if (props.reveal) {
    requestAnimationFrame(() => {
      revealed.value = true
    })
  }
})

const DEG2RAD = Math.PI / 180
const CX = 50
const CY = 50
const OUTER_R = 48

const polar = (r, deg) => {
  const rad = (deg - 90) * DEG2RAD
  return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)]
}

/**
 * Build a crisp SVG annular sector path with optional corner rounding (1:1 parity with VPie).
 * Single-slice 360deg case uses two 180deg arcs to form a full donut ring.
 */
const buildSectorPath = (outerR, innerR, startDeg, endDeg, cornerR) => {
  const sweep = endDeg - startDeg
  if (sweep <= 0.01) return ''

  if (sweep >= 359.99) {
    const [ox1, oy1] = polar(outerR, 0)
    const [ox2, oy2] = polar(outerR, 180)
    const [ix1, iy1] = polar(innerR, 0)
    const [ix2, iy2] = polar(innerR, 180)
    return [
      `M ${ox1} ${oy1}`,
      `A ${outerR} ${outerR} 0 1 1 ${ox2} ${oy2}`,
      `A ${outerR} ${outerR} 0 1 1 ${ox1} ${oy1}`,
      `M ${ix1} ${iy1}`,
      `A ${innerR} ${innerR} 0 1 0 ${ix2} ${iy2}`,
      `A ${innerR} ${innerR} 0 1 0 ${ix1} ${iy1}`,
      'Z',
    ].join(' ')
  }

  const thickness = outerR - innerR
  const maxCorner = Math.min(cornerR, thickness / 2.2)
  // Convert linear corner radius into angular inset at outer and inner radii
  const outerInsetDeg = maxCorner > 0 ? Math.min(sweep / 2.4, maxCorner / outerR / DEG2RAD) : 0
  const innerInsetDeg = maxCorner > 0 ? Math.min(sweep / 2.4, maxCorner / innerR / DEG2RAD) : 0

  const crOuter = outerInsetDeg * DEG2RAD * outerR
  const crInner = innerInsetDeg * DEG2RAD * innerR

  const oStart = startDeg + outerInsetDeg
  const oEnd = endDeg - outerInsetDeg
  const iStart = startDeg + innerInsetDeg
  const iEnd = endDeg - innerInsetDeg

  const largeOuter = oEnd - oStart > 180 ? 1 : 0
  const largeInner = iEnd - iStart > 180 ? 1 : 0

  const [p1x, p1y] = polar(outerR, oStart)
  const [p2x, p2y] = polar(outerR, oEnd)
  const [c2x, c2y] = polar(outerR, endDeg)
  const [p3x, p3y] = polar(outerR - crOuter, endDeg)
  const [p4x, p4y] = polar(innerR + crInner, endDeg)
  const [c4x, c4y] = polar(innerR, endDeg)
  const [p5x, p5y] = polar(innerR, iEnd)
  const [p6x, p6y] = polar(innerR, iStart)
  const [c6x, c6y] = polar(innerR, startDeg)
  const [p7x, p7y] = polar(innerR + crInner, startDeg)
  const [p8x, p8y] = polar(outerR - crOuter, startDeg)
  const [c8x, c8y] = polar(outerR, startDeg)

  const fmt = (n) => Number(n.toFixed(3))

  if (maxCorner <= 0.05) {
    const [osX, osY] = polar(outerR, startDeg)
    const [oeX, oeY] = polar(outerR, endDeg)
    const [ieX, ieY] = polar(innerR, endDeg)
    const [isX, isY] = polar(innerR, startDeg)
    return [
      `M ${fmt(osX)} ${fmt(osY)}`,
      `A ${outerR} ${outerR} 0 ${largeOuter} 1 ${fmt(oeX)} ${fmt(oeY)}`,
      `L ${fmt(ieX)} ${fmt(ieY)}`,
      `A ${innerR} ${innerR} 0 ${largeInner} 0 ${fmt(isX)} ${fmt(isY)}`,
      'Z',
    ].join(' ')
  }

  return [
    `M ${fmt(p1x)} ${fmt(p1y)}`,
    `A ${outerR} ${outerR} 0 ${largeOuter} 1 ${fmt(p2x)} ${fmt(p2y)}`,
    `Q ${fmt(c2x)} ${fmt(c2y)} ${fmt(p3x)} ${fmt(p3y)}`,
    `L ${fmt(p4x)} ${fmt(p4y)}`,
    `Q ${fmt(c4x)} ${fmt(c4y)} ${fmt(p5x)} ${fmt(p5y)}`,
    `A ${innerR} ${innerR} 0 ${largeInner} 0 ${fmt(p6x)} ${fmt(p6y)}`,
    `Q ${fmt(c6x)} ${fmt(c6y)} ${fmt(p7x)} ${fmt(p7y)}`,
    `L ${fmt(p8x)} ${fmt(p8y)}`,
    `Q ${fmt(c8x)} ${fmt(c8y)} ${fmt(p1x)} ${fmt(p1y)}`,
    'Z',
  ].join(' ')
}

const innerR = computed(() => {
  const ratio = Math.min(90, Math.max(10, Number(props.innerCut) || 70)) / 100
  return OUTER_R * ratio
})

const cornerRadius = computed(() => {
  if (props.rounded === false || props.rounded === 0 || props.rounded === '0') return 0
  if (props.rounded === true) return 2
  const n = Number(props.rounded)
  return Number.isFinite(n) ? n : 2
})

const legendItems = computed(() =>
  props.items.map((raw, idx) => ({
    ...raw,
    key: raw[props.itemKey] ?? idx,
  }))
)

const segments = computed(() => {
  const active = legendItems.value.filter((i) => Number(i.value) > 0)
  const total = active.reduce((sum, i) => sum + Number(i.value), 0)
  if (total <= 0) return []

  const gapDeg = active.length > 1 ? Math.max(0, Number(props.gap) || 0) : 0
  const halfGap = gapDeg / 2
  let cursor = 0

  return active.map((item) => {
    const angle = (Number(item.value) / total) * 360
    const start = cursor + halfGap
    const end = cursor + angle - halfGap
    cursor += angle
    return {
      key: item.key,
      color: resolveColor(item.color) || item.color || 'rgb(var(--ui-primary))',
      d: buildSectorPath(OUTER_R, innerR.value, start, end, cornerRadius.value),
    }
  })
})
</script>

<style scoped>
.ui-donut-slice {
  transform-origin: 50px 50px;
  transform: scale(0.92);
  opacity: 0;
  transition:
    transform 0.55s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.4s ease-out;
}

.ui-donut-slice--revealed {
  transform: scale(1);
  opacity: 1;
}
</style>
