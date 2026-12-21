<template>
  <div v-if="shouldRender" ref="overlayRef" class="bottom-sheet-overlay">
    <v-card
      class="rounded-t-xl d-flex flex-column bottom-sheet-card"
      :class="{
        'glass-sheet': hasBackgroundImage,
        'is-snapping': !isDragging && !isAnimating,
      }"
      :style="{
        transform: `translateY(${sheetTranslateY}px)`,
      }"
    >
      <!-- Header -->
      <div class="sheet-header" @mousedown="startDrag" @touchstart.prevent="startDrag">
        <div class="header-spacer-left"></div>
        <div class="header-drag-area">
          <div class="resize-handle"></div>
          <div class="pt-2">
            <slot name="header" :content="lastKnownContent"></slot>
          </div>
        </div>
        <div class="header-close-area">
          <v-btn
            icon="i-mdi:close"
            variant="text"
            @click.stop="closeSheet"
            @touchstart.stop
          ></v-btn>
        </div>
      </div>
      <v-divider></v-divider>

      <!-- Content -->
      <v-card-text
        class="pa-0 sheet-content"
        :style="{
          height: sheetContentHeight + 'px',
        }"
      >
        <slot :contentHeight="sheetContentHeight" :content="lastKnownContent"></slot>
      </v-card-text>
    </v-card>
  </div>
</template>

<script setup>
import { computed, shallowRef, watch } from 'vue'
import { useBottomSheet } from '@/composables/useBottomSheet.js'
import { useUIStore } from '@/stores/ui'

const props = defineProps({
  content: {
    type: String,
    default: null,
  },
})

const emit = defineEmits(['update:content'])

const uiStore = useUIStore()
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)
const overlayRef = shallowRef(null)

// Create a writable computed to sync the prop with the composable
const internalSheetContent = computed({
  get: () => props.content,
  set: (val) => emit('update:content', val),
})

const {
  shouldRender,
  sheetTranslateY,
  sheetContentHeight,
  isDragging,
  isAnimating,
  startDrag,
  lastKnownContent,
} = useBottomSheet(internalSheetContent)

const closeSheet = () => {
  internalSheetContent.value = null
}

let activeScrollEl = null
let maxScroll = 0
let lastTouchY = 0
let lastTouchX = 0
let isTextInput = false

const onOverlayTouchStart = (event) => {
  if (isDragging.value || event.touches.length !== 1) return
  const touch = event.touches[0]
  lastTouchY = touch.clientY

  const targetEl = event.target instanceof Element ? event.target : event.target?.parentElement
  const scroller = targetEl?.closest('.overflow-y-auto')
  if (scroller && overlayRef.value.contains(scroller)) {
    maxScroll = scroller.scrollHeight - scroller.clientHeight
    if (maxScroll > 1) {
      activeScrollEl = scroller
      isTextInput = false
      return
    }
  }

  activeScrollEl = null
  maxScroll = 0
  const tag = targetEl?.tagName
  isTextInput = tag === 'INPUT' || tag === 'TEXTAREA'
  if (isTextInput) lastTouchX = touch.clientX
}

const onOverlayTouchMove = (event) => {
  if (isDragging.value || !event.cancelable || event.touches.length !== 1) return
  const touch = event.touches[0]
  const y = touch.clientY
  const deltaY = y - lastTouchY
  lastTouchY = y

  if (!activeScrollEl) {
    if (isTextInput) {
      const x = touch.clientX
      const deltaX = x - lastTouchX
      lastTouchX = x
      if (Math.abs(deltaX) > Math.abs(deltaY)) return
    }
    event.preventDefault()
    return
  }

  const top = activeScrollEl.scrollTop
  if ((deltaY > 0 && top <= 0) || (deltaY < 0 && top >= maxScroll - 1)) {
    event.preventDefault()
  }
}

const onOverlayTouchEnd = () => {
  activeScrollEl = null
  maxScroll = 0
  isTextInput = false
}

// 绑定原生非 passive touchmove 监听，拦截 iOS Safari (WebKit #243452) 下底部抽屉向背景页面的滚动穿透
watch(overlayRef, (el, _, onCleanup) => {
  if (!el) return
  el.addEventListener('touchstart', onOverlayTouchStart, { passive: true })
  el.addEventListener('touchmove', onOverlayTouchMove, { passive: false })
  el.addEventListener('touchend', onOverlayTouchEnd, { passive: true })
  el.addEventListener('touchcancel', onOverlayTouchEnd, { passive: true })

  onCleanup(() => {
    el.removeEventListener('touchstart', onOverlayTouchStart)
    el.removeEventListener('touchmove', onOverlayTouchMove)
    el.removeEventListener('touchend', onOverlayTouchEnd)
    el.removeEventListener('touchcancel', onOverlayTouchEnd)
    onOverlayTouchEnd()
  })
})
</script>

<style scoped>
/* Bottom Sheet Overlay - Fixed position container */
.bottom-sheet-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  pointer-events: none;
  overflow: hidden;
}

/* Bottom Sheet Card */
.bottom-sheet-card {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 100%;
  pointer-events: auto;
  touch-action: none;
  will-change: transform;
  box-shadow: 0 -2px 16px rgba(0, 0, 0, 0.3);
}

/* Snapping animation - only enabled when not dragging or JS animating */
.bottom-sheet-card.is-snapping {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.sheet-header {
  display: flex;
  align-items: center;
  width: 100%;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
}

.sheet-header:active {
  cursor: grabbing;
}

.header-spacer-left {
  width: 56px;
}

.header-drag-area {
  flex-grow: 1;
  position: relative;
  padding: 12px 0;
  text-align: center;
}

.header-close-area {
  width: 56px;
  display: flex;
  justify-content: center;
  align-items: center;
}

.resize-handle {
  width: 40px;
  height: 4px;
  background-color: grey;
  border-radius: 2px;
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
}

/* Content Area Style */
.sheet-content {
  overflow-y: hidden;
}

.sheet-content :deep(.overflow-y-auto) {
  touch-action: pan-y;
  overscroll-behavior-y: contain;
}
</style>
