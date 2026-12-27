<template>
  <div
    class="flex shrink-0 overflow-hidden"
    :class="[
      isTransitioning ? 'transition-[width] duration-400 ease-in-out' : 'transition-none',
      side === 'right' ? 'justify-end' : '',
    ]"
    :style="{ width: open ? `${totalWidth}px` : '0px' }"
  >
    <div
      class="flex shrink-0 h-full"
      :class="side === 'right' ? 'flex-row-reverse' : 'flex-row'"
      :style="{ width: `${totalWidth}px` }"
    >
      <div class="flex h-full shrink-0" :style="{ width: `${resolvedWidth}px` }">
        <slot />
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        :aria-label="side === 'left' ? '调整左侧边栏宽度' : '调整右侧边栏宽度'"
        :aria-valuenow="resolvedWidth"
        :aria-valuemin="minWidth"
        :aria-valuemax="clampedMaxWidth"
        :tabindex="open ? 0 : -1"
        class="group w-3 mb-4 shrink-0 flex items-center justify-center cursor-col-resize select-none touch-none outline-none"
        :style="{ marginTop: `${topOffset}px` }"
        @pointerdown="onPointerDown"
        @dblclick="onDoubleClick"
        @keydown="onKeyDown"
      >
        <div
          class="w-1 rounded-pill transition-[height,background-color] duration-150 pointer-events-none"
          :class="
            isDragging
              ? 'h-20 bg-primary'
              : 'h-12 bg-transparent group-hover:bg-primary/50 group-focus-visible:bg-primary/80'
          "
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'

const HANDLE_WIDTH = 12
const KEY_STEP = 16
const TRANSITION_MS = 420

const width = defineModel('width', { type: Number, required: true })

const props = defineProps({
  open: {
    type: Boolean,
    required: true,
  },
  side: {
    type: String,
    default: 'left',
    validator: (v) => v === 'left' || v === 'right',
  },
  minWidth: {
    type: Number,
    required: true,
  },
  maxWidth: {
    type: Number,
    required: true,
  },
  displayWidth: {
    type: Number,
    default: null,
  },
  topOffset: {
    type: Number,
    default: 0,
  },
})

const isDragging = ref(false)
const isTransitioning = ref(false)
let transitionTimer = null

const clearTransition = () => {
  if (transitionTimer) {
    clearTimeout(transitionTimer)
    transitionTimer = null
  }
  isTransitioning.value = false
}

const triggerTransition = () => {
  clearTransition()
  isTransitioning.value = true
  transitionTimer = setTimeout(clearTransition, TRANSITION_MS)
}

// 仅在侧边栏开关切换时启用宽度过渡动画，避免拖曳或视窗缩放产生延迟
watch(
  () => props.open,
  () => {
    if (!isDragging.value) triggerTransition()
  }
)

const clampedMaxWidth = computed(() => Math.max(props.minWidth, props.maxWidth))
const clampWidth = (val) =>
  Math.round(Math.min(clampedMaxWidth.value, Math.max(props.minWidth, val)))
const resolvedWidth = computed(() => clampWidth(props.displayWidth ?? width.value))
const totalWidth = computed(() => resolvedWidth.value + HANDLE_WIDTH)

let startX = 0
let startWidth = 0
let activePointerId = null
let activeHandleEl = null
let hasMoved = false
let pendingWidth = null
let rafId = 0
let prevBodyCursor = ''
let prevBodyUserSelect = ''

const flushPendingWidth = () => {
  rafId = 0
  if (pendingWidth !== null && pendingWidth !== width.value) {
    width.value = pendingWidth
  }
  pendingWidth = null
}

const onPointerMove = (e) => {
  if (e.pointerId !== activePointerId) return
  const delta = props.side === 'left' ? e.clientX - startX : startX - e.clientX
  if (!hasMoved && Math.abs(delta) < 1) return
  hasMoved = true
  const next = clampWidth(startWidth + delta)
  if (next === (pendingWidth ?? width.value)) return
  pendingWidth = next
  if (!rafId) rafId = requestAnimationFrame(flushPendingWidth)
}

const stopDrag = () => {
  if (!isDragging.value) return
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  if (hasMoved && pendingWidth !== null && pendingWidth !== width.value) {
    width.value = pendingWidth
  }
  pendingWidth = null

  if (activeHandleEl && activePointerId !== null) {
    activeHandleEl.removeEventListener('lostpointercapture', stopDrag)
    try {
      activeHandleEl.releasePointerCapture?.(activePointerId)
    } catch {
      // Ignore if pointer capture was already released by the browser
    }
  }
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', stopDrag)
  window.removeEventListener('pointercancel', stopDrag)

  document.body.style.cursor = prevBodyCursor
  document.body.style.userSelect = prevBodyUserSelect

  activePointerId = null
  activeHandleEl = null
  hasMoved = false
  isDragging.value = false
}

const onPointerDown = (e) => {
  if (!props.open) return
  if (e.pointerType === 'mouse' && e.button !== 0) return

  clearTransition()

  startX = e.clientX
  startWidth = resolvedWidth.value
  activePointerId = e.pointerId
  activeHandleEl = e.currentTarget
  hasMoved = false
  pendingWidth = null
  isDragging.value = true

  prevBodyCursor = document.body.style.cursor
  prevBodyUserSelect = document.body.style.userSelect
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'

  try {
    activeHandleEl?.setPointerCapture?.(e.pointerId)
  } catch {
    // Ignore when pointer capture is unavailable (e.g. synthetic pointer events)
  }
  activeHandleEl?.addEventListener('lostpointercapture', stopDrag)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('pointerup', stopDrag)
  window.addEventListener('pointercancel', stopDrag)
}

const onDoubleClick = () => {
  if (!props.open) return
  if (resolvedWidth.value !== props.minWidth) triggerTransition()
  width.value = props.minWidth
}

const onKeyDown = (e) => {
  if (!props.open) return
  if (e.key === 'Home') {
    e.preventDefault()
    width.value = props.minWidth
    return
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    const direction = e.key === 'ArrowRight' ? 1 : -1
    const delta = (props.side === 'left' ? direction : -direction) * KEY_STEP
    width.value = clampWidth(resolvedWidth.value + delta)
  }
}

onUnmounted(() => {
  stopDrag()
  clearTransition()
})
</script>
