<template>
  <div
    ref="scrollerRef"
    class="virtual-grid-scroller overflow-y-auto overflow-x-hidden"
    @scroll.passive="onScroll"
    @wheel.passive="clearAnchor"
    @touchstart.passive="clearAnchor"
    @pointerdown.passive="clearAnchor"
  >
    <div v-if="$slots.before" ref="beforeRef">
      <slot name="before" />
    </div>

    <div :class="contentClass">
      <div
        v-if="items.length > 0"
        ref="spacerRef"
        class="virtual-grid-spacer"
        :style="{
          marginTop: topOffset ? `${topOffset}px` : undefined,
          height: `${totalHeight}px`,
        }"
      >
        <div
          ref="gridRef"
          class="virtual-grid-canvas"
          :class="gridClass"
          :style="{
            transform: `translate3d(0, ${offsetY}px, 0)`,
            gridTemplateColumns: activeGridColumns,
            gap: `${activeGap}px`,
          }"
        >
          <div
            v-for="(item, idx) in visibleItems"
            :key="getKey(item)"
            class="virtual-grid-item"
            :class="itemClass"
            :data-vg-key="getKey(item)"
          >
            <slot :item="item" :index="startIndex + idx" />
          </div>
        </div>
      </div>

      <slot v-else name="empty" />
      <slot name="after" />

      <div v-if="loading && items.length > 0" class="virtual-grid-loader">
        <v-progress-circular indeterminate color="primary" size="28" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'

const props = defineProps({
  items: { type: Array, required: true },
  itemKey: { type: [String, Function], default: 'id' },
  resolveGrid: { type: Function, required: true },
  estimateRowHeight: { type: Function, default: (colWidth) => colWidth },
  topOffset: { type: Number, default: 0 },
  overscan: { type: Number, default: 2 },
  contentClass: { type: [String, Array, Object], default: '' },
  gridClass: { type: [String, Array, Object], default: '' },
  itemClass: { type: [String, Array, Object], default: '' },
  hasMore: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  loadMoreThreshold: { type: Number, default: 400 },
})

const emit = defineEmits(['load-more'])

const scrollerRef = ref(null)
const beforeRef = ref(null)
const spacerRef = ref(null)
const gridRef = ref(null)

const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1280)
const containerWidth = ref(0)
const viewportHeight = ref(typeof window !== 'undefined' ? window.innerHeight : 900)
const spacerOffsetTop = ref(0)
const scrollTop = ref(0)
const measuredRowHeight = ref(0)

// Layout freeze & batched FLIP state (used when desktop sidebars animate)
const isLayoutFrozen = ref(false)
const frozenColumns = ref(null)
const frozenColumnCount = ref(0)
let freezeTimeout = null
let flipCleanupTimeout = null
let activeFlipElements = []

// Scroll anchor state to keep the top visible item pinned across column/height changes
let scrollAnchor = null
let anchorTimeout = null
let lastLoadMoreCount = -1

const getKey = computed(() =>
  typeof props.itemKey === 'function' ? props.itemKey : (item) => item[props.itemKey]
)

const effectiveWidth = computed(
  () => containerWidth.value || Math.max(180, viewportWidth.value - 32)
)

const resolvedGrid = computed(() => props.resolveGrid(effectiveWidth.value, viewportWidth.value))
const activeGap = computed(() => resolvedGrid.value.gap)

const activeColumns = computed(() =>
  isLayoutFrozen.value && frozenColumnCount.value > 0
    ? frozenColumnCount.value
    : Math.max(1, resolvedGrid.value.cols)
)

const activeGridColumns = computed(() =>
  isLayoutFrozen.value && frozenColumns.value
    ? frozenColumns.value
    : `repeat(${activeColumns.value}, minmax(0, 1fr))`
)

const estimatedRowHeight = computed(() => {
  const cols = activeColumns.value
  const colWidth = Math.max(40, (effectiveWidth.value - (cols - 1) * activeGap.value) / cols)
  return Math.max(40, props.estimateRowHeight(colWidth))
})

const activeRowHeight = computed(() =>
  measuredRowHeight.value > 20 ? measuredRowHeight.value : estimatedRowHeight.value
)

const rowStride = computed(() => Math.max(1, activeRowHeight.value + activeGap.value))
const totalRows = computed(() => Math.ceil(props.items.length / activeColumns.value))
const totalHeight = computed(() =>
  totalRows.value > 0
    ? totalRows.value * activeRowHeight.value + (totalRows.value - 1) * activeGap.value
    : 0
)

const firstVisibleRow = computed(() =>
  Math.floor(Math.max(0, scrollTop.value - spacerOffsetTop.value) / rowStride.value)
)

// Primitive integer computeds ensure Vue skips re-rendering while scrolling within the same row
const startRow = computed(() =>
  totalRows.value > 0
    ? Math.max(0, Math.min(firstVisibleRow.value - props.overscan, totalRows.value - 1))
    : 0
)

const endRow = computed(() => {
  if (totalRows.value === 0) return 0
  const visibleRows = Math.ceil(viewportHeight.value / rowStride.value) + 1
  return Math.min(
    totalRows.value,
    Math.max(startRow.value + 1, firstVisibleRow.value + visibleRows + props.overscan)
  )
})

const startIndex = computed(() => startRow.value * activeColumns.value)
const offsetY = computed(() => startRow.value * rowStride.value)
const visibleItems = computed(() =>
  props.items.slice(startIndex.value, endRow.value * activeColumns.value)
)

const clearAnchor = () => {
  scrollAnchor = null
  if (anchorTimeout) {
    clearTimeout(anchorTimeout)
    anchorTimeout = null
  }
}

const captureAnchor = (ttlMs = 450) => {
  if (!scrollerRef.value || scrollTop.value <= spacerOffsetTop.value) {
    clearAnchor()
    return
  }
  const exactRow = Math.max(0, scrollTop.value - spacerOffsetTop.value) / rowStride.value
  const rowIndex = Math.floor(exactRow)
  scrollAnchor = {
    itemIndex: rowIndex * activeColumns.value,
    subRowFraction: exactRow - rowIndex,
  }
  if (anchorTimeout) clearTimeout(anchorTimeout)
  anchorTimeout = setTimeout(() => {
    scrollAnchor = null
    anchorTimeout = null
  }, ttlMs)
}

const applyAnchor = () => {
  if (!scrollAnchor || !scrollerRef.value) return null
  const targetRow =
    Math.floor(scrollAnchor.itemIndex / activeColumns.value) + scrollAnchor.subRowFraction
  const rawTop = spacerOffsetTop.value + targetRow * rowStride.value
  const maxTop = Math.max(0, spacerOffsetTop.value + totalHeight.value + 32 - viewportHeight.value)
  const clampedTop = Math.max(0, Math.min(rawTop, maxTop))
  if (Math.abs(scrollTop.value - clampedTop) >= 1) {
    scrollTop.value = clampedTop
    scrollerRef.value.scrollTop = clampedTop
    nextTick(() => {
      if (scrollerRef.value && Math.abs(scrollerRef.value.scrollTop - clampedTop) >= 1) {
        scrollerRef.value.scrollTop = clampedTop
      }
    })
  }
  return clampedTop
}

const clearFlipAnimation = () => {
  if (flipCleanupTimeout) {
    clearTimeout(flipCleanupTimeout)
    flipCleanupTimeout = null
  }
  if (activeFlipElements.length === 0) return
  for (let i = 0; i < activeFlipElements.length; i++) {
    const el = activeFlipElements[i]
    el.style.transition = ''
    el.style.transform = ''
    el.style.opacity = ''
  }
  activeFlipElements = []
}

const captureVisibleRects = () => {
  const rects = new Map()
  if (!gridRef.value) return rects
  const children = gridRef.value.children
  for (let i = 0; i < children.length; i++) {
    const el = children[i]
    const key = el.dataset.vgKey
    if (!key) continue
    const r = el.getBoundingClientRect()
    rects.set(key, { left: r.left, top: r.top })
  }
  return rects
}

// Batched FLIP for visible items only (read-all -> write-all -> single flush -> animate)
const playFlipAnimation = (oldRects) => {
  if (!gridRef.value || oldRects.size === 0) return
  const children = gridRef.value.children
  const moved = []
  const entered = []

  for (let i = 0; i < children.length; i++) {
    const el = children[i]
    const key = el.dataset.vgKey
    if (!key) continue
    const prev = oldRects.get(key)
    if (prev) {
      const next = el.getBoundingClientRect()
      const dx = prev.left - next.left
      const dy = prev.top - next.top
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        moved.push({ el, dx, dy })
      }
    } else {
      entered.push(el)
    }
  }

  if (moved.length === 0 && entered.length === 0) return

  const animated = []
  for (let i = 0; i < moved.length; i++) {
    const { el, dx, dy } = moved[i]
    el.style.transition = 'none'
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`
    animated.push(el)
  }
  for (let i = 0; i < entered.length; i++) {
    const el = entered[i]
    el.style.transition = 'none'
    el.style.opacity = '0'
    animated.push(el)
  }

  // Single layout flush to commit inverted positions before starting GPU transitions
  void gridRef.value.offsetHeight

  for (let i = 0; i < moved.length; i++) {
    const { el } = moved[i]
    el.style.transition = 'transform 0.5s ease'
    el.style.transform = ''
  }
  for (let i = 0; i < entered.length; i++) {
    const el = entered[i]
    el.style.transition = 'opacity 0.3s ease'
    el.style.opacity = ''
  }

  activeFlipElements = animated
  flipCleanupTimeout = setTimeout(clearFlipAnimation, 520)
}

const syncSpacerOffset = () => {
  if (!scrollerRef.value || !spacerRef.value) return
  const offset =
    spacerRef.value.getBoundingClientRect().top -
    scrollerRef.value.getBoundingClientRect().top +
    scrollerRef.value.scrollTop
  if (Math.abs(offset - spacerOffsetTop.value) >= 1) {
    spacerOffsetTop.value = Math.max(0, offset)
  }
}

const syncMetrics = () => {
  if (scrollerRef.value) {
    const h = scrollerRef.value.clientHeight
    if (h > 0) viewportHeight.value = h
  }
  if (spacerRef.value && !isLayoutFrozen.value) {
    const w = spacerRef.value.clientWidth
    if (w > 0 && Math.abs(w - containerWidth.value) >= 1) {
      containerWidth.value = w
    }
  }
  syncSpacerOffset()
}

const maybeLoadMore = (fromScroll = false) => {
  if (!props.hasMore || props.loading || props.items.length === 0 || !scrollerRef.value) return
  if (!fromScroll && props.items.length === lastLoadMoreCount) return
  const remaining =
    spacerOffsetTop.value + totalHeight.value - (scrollTop.value + viewportHeight.value)
  if (remaining <= props.loadMoreThreshold) {
    lastLoadMoreCount = props.items.length
    emit('load-more')
  }
}

const onScroll = () => {
  if (!scrollerRef.value) return
  scrollTop.value = scrollerRef.value.scrollTop
  if (props.hasMore) maybeLoadMore(true)
}

const freezeLayout = (durationMs = 430) => {
  if (!gridRef.value) return
  clearFlipAnimation()
  captureAnchor(durationMs + 170)
  frozenColumns.value = window.getComputedStyle(gridRef.value).gridTemplateColumns
  frozenColumnCount.value = activeColumns.value
  isLayoutFrozen.value = true

  if (freezeTimeout) clearTimeout(freezeTimeout)

  freezeTimeout = setTimeout(() => {
    const oldRects = captureVisibleRects()
    const prevColCount = frozenColumnCount.value || activeColumns.value
    isLayoutFrozen.value = false
    frozenColumns.value = null
    frozenColumnCount.value = 0
    syncMetrics()
    if (Math.max(1, resolvedGrid.value.cols) !== prevColCount) {
      measuredRowHeight.value = 0
    }
    const targetTop = applyAnchor()
    freezeTimeout = null

    nextTick(() => {
      if (targetTop !== null && scrollerRef.value) {
        scrollerRef.value.scrollTop = targetTop
      }
      playFlipAnimation(oldRects)
    })
  }, durationMs)
}

const reset = () => {
  clearFlipAnimation()
  clearAnchor()
  lastLoadMoreCount = -1
  scrollTop.value = 0
  if (scrollerRef.value) {
    scrollerRef.value.scrollTop = 0
  }
}

defineExpose({
  scrollEl: scrollerRef,
  reset,
  freezeLayout,
  captureAnchor,
})

const handleWindowResize = () => {
  viewportWidth.value = window.innerWidth
  syncMetrics()
}

const resizeObserver =
  typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver((entries) => {
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i]
          const target = entry.target
          if (target === scrollerRef.value) {
            const h = entry.contentRect.height
            if (h > 0) viewportHeight.value = h
          } else if (target === beforeRef.value) {
            syncSpacerOffset()
          } else if (target === spacerRef.value && !isLayoutFrozen.value) {
            const w = entry.contentRect.width
            if (w > 0 && Math.abs(w - containerWidth.value) >= 1) {
              containerWidth.value = w
            }
            if (beforeRef.value) syncSpacerOffset()
          } else if (target === gridRef.value && !isLayoutFrozen.value) {
            const childCount = target.children.length
            if (childCount === 0) continue
            const domRows = Math.ceil(childCount / activeColumns.value)
            const measured =
              (entry.contentRect.height + activeGap.value) / domRows - activeGap.value
            if (measured > 20 && Math.abs(measured - measuredRowHeight.value) >= 0.5) {
              measuredRowHeight.value = measured
              applyAnchor()
            }
          }
        }
        if (props.hasMore) maybeLoadMore()
      })
    : null

const rebindObserver = () => {
  if (!resizeObserver) return
  resizeObserver.disconnect()
  if (!scrollerRef.value) return
  if (!spacerRef.value) scrollTop.value = 0
  resizeObserver.observe(scrollerRef.value)
  if (beforeRef.value) resizeObserver.observe(beforeRef.value)
  if (spacerRef.value) resizeObserver.observe(spacerRef.value)
  if (gridRef.value) resizeObserver.observe(gridRef.value)
  syncMetrics()
}

// 监听 DOM 节点挂载变化，复用单一 ResizeObserver 绑定目标
watch([scrollerRef, beforeRef, spacerRef, gridRef], rebindObserver, { flush: 'post' })

// 监听顶部偏移量变化，重新同步网格起始滚动偏移
watch(() => props.topOffset, syncSpacerOffset, { flush: 'post' })

// 监听列数或间距变化，清空旧行高缓存以便重新测量
watch([activeColumns, activeGap], () => {
  if (!isLayoutFrozen.value && measuredRowHeight.value !== 0) {
    measuredRowHeight.value = 0
  }
})

// 监听列表长度与加载完成状态，当内容不足一屏时自动加载下一页（同长度失败不重复重试）
watch(
  [() => props.items.length, () => props.loading],
  ([newLen], [oldLen]) => {
    if (newLen !== oldLen) lastLoadMoreCount = -1
    if (props.hasMore && !props.loading) {
      maybeLoadMore()
    }
  },
  { flush: 'post' }
)

onMounted(() => {
  window.addEventListener('resize', handleWindowResize, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('resize', handleWindowResize)
  resizeObserver?.disconnect()
  if (freezeTimeout) clearTimeout(freezeTimeout)
  clearFlipAnimation()
  clearAnchor()
})
</script>

<style scoped>
.virtual-grid-scroller {
  height: 100%;
  min-height: 0;
  overflow-anchor: none;
  overscroll-behavior-y: contain;
}

.virtual-grid-spacer {
  position: relative;
  width: 100%;
  contain: layout style;
}

.virtual-grid-canvas {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: grid;
  width: 100%;
  will-change: transform;
}

.virtual-grid-item {
  min-width: 0;
}

.virtual-grid-loader {
  display: flex;
  justify-content: center;
  padding: 20px 0;
}
</style>
