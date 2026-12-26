<template>
  <Transition name="ui-fade">
    <div v-if="isExpanded" class="overlay" @click="collapse" />
  </Transition>
  <div
    v-bind="$attrs"
    ref="draggableContainer"
    class="floating-search-container"
    :style="containerStyle"
    @touchstart="startDrag"
  >
    <div ref="searchWrapperRef" :class="['search-wrapper', { 'is-expanded': isExpanded }]">
      <input
        ref="inputRef"
        v-model="uiStore.seriesSearchTerm"
        type="text"
        class="search-input bg-transparent border-0 outline-none text-base"
        placeholder="系列名称、番号"
        @keydown.enter="collapse"
        @keydown.escape="collapse"
      />
      <button
        v-if="isExpanded && uiStore.seriesSearchTerm"
        type="button"
        class="search-clear-btn inline-flex items-center justify-center rounded-circle border-0 bg-transparent p-1 cursor-pointer shrink-0 opacity-70 hover:opacity-100"
        aria-label="清除搜索"
        @click.stop="uiStore.seriesSearchTerm = ''"
      >
        <span class="i-mdi:close-circle text-[18px]" />
      </button>
      <UiBtn class="search-button" icon variant="text" @mousedown="startDrag" @click="handleTap">
        <UiIcon icon="i-mdi:magnify" :size="24" />
      </UiBtn>
    </div>
  </div>
</template>

<script setup>
import { ref, nextTick, computed, onMounted, onUnmounted, watch } from 'vue'
import { useUIStore } from '@/stores/ui'

const uiStore = useUIStore()

const isExpanded = ref(false)
const inputRef = ref(null)
const searchWrapperRef = ref(null)

const draggableContainer = ref(null)
const position = ref({ x: 10, y: window.innerHeight * 0.13 })
const dragging = ref(false)
const dragOffset = ref({ x: 0, y: 0 })
const movedDuringDrag = ref(false)

const containerStyle = computed(() => ({
  transform: `translate(${position.value.x}px, ${position.value.y}px)`,
}))

onMounted(() => {
  if (draggableContainer.value) {
    position.value = {
      x: 10,
      y: window.innerHeight * 0.13,
    }
  }
})

const onPointerDownOutside = (event) => {
  if (isExpanded.value && !searchWrapperRef.value?.contains(event.target)) {
    collapse()
  }
}

// Bind outside-click listener only while search bar is expanded
watch(isExpanded, (open) => {
  if (open) {
    document.addEventListener('pointerdown', onPointerDownOutside, true)
  } else {
    document.removeEventListener('pointerdown', onPointerDownOutside, true)
  }
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', onPointerDownOutside, true)
  window.removeEventListener('mousemove', drag)
  window.removeEventListener('mouseup', stopDrag)
  window.removeEventListener('touchmove', drag)
  window.removeEventListener('touchend', stopDrag)
  document.body.style.cursor = 'auto'
  document.body.style.pointerEvents = 'auto'
})

const startDrag = (event) => {
  // Prevent dragging when clicking on the input field
  if (isExpanded.value) {
    return
  }
  movedDuringDrag.value = false
  dragging.value = true
  document.body.style.cursor = 'grabbing'

  const clientX = event.type === 'touchstart' ? event.touches[0].clientX : event.clientX
  const clientY = event.type === 'touchstart' ? event.touches[0].clientY : event.clientY

  dragOffset.value = {
    x: clientX - position.value.x,
    y: clientY - position.value.y,
  }
  window.addEventListener('mousemove', drag)
  window.addEventListener('mouseup', stopDrag)
  window.addEventListener('touchmove', drag, { passive: false })
  window.addEventListener('touchend', stopDrag, { passive: false })
}

const drag = (event) => {
  if (dragging.value) {
    event.preventDefault()
    document.body.style.pointerEvents = 'none'
    movedDuringDrag.value = true
    const parentRect = draggableContainer.value.parentElement.getBoundingClientRect()

    const clientX = event.type === 'touchmove' ? event.touches[0].clientX : event.clientX
    const clientY = event.type === 'touchmove' ? event.touches[0].clientY : event.clientY

    const newX = clientX - dragOffset.value.x
    const newY = clientY - dragOffset.value.y

    const elRect = draggableContainer.value.getBoundingClientRect()

    position.value.x = Math.max(0, Math.min(newX, parentRect.width - elRect.width))
    position.value.y = Math.max(0, Math.min(newY, parentRect.height - elRect.height))
  }
}

const stopDrag = () => {
  dragging.value = false
  document.body.style.cursor = 'auto'
  document.body.style.pointerEvents = 'auto'
  window.removeEventListener('mousemove', drag)
  window.removeEventListener('mouseup', stopDrag)
  window.removeEventListener('touchmove', drag, { passive: false })
  window.removeEventListener('touchend', stopDrag, { passive: false })
}

const collapse = () => {
  isExpanded.value = false
}

const toggleExpand = async () => {
  if (movedDuringDrag.value || isExpanded.value) {
    return
  }

  const expandedWidth = 350
  if (draggableContainer.value) {
    const parentRect = draggableContainer.value.parentElement.getBoundingClientRect()
    const viewportWidth = parentRect.width

    if (position.value.x + expandedWidth > viewportWidth) {
      position.value.x = viewportWidth - expandedWidth
    }
    // Ensure it doesn't go off the left edge either
    position.value.x = Math.max(0, position.value.x)
  }

  isExpanded.value = true
  await nextTick()
  inputRef.value?.focus()
}

const handleTap = () => {
  if (movedDuringDrag.value) {
    return
  }

  if (!isExpanded.value) {
    toggleExpand()
  } else {
    collapse()
  }
}
</script>

<style scoped>
.overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(0, 0, 0, 0.4);
  z-index: 999;
}

.floating-search-container {
  position: absolute;
  z-index: 1000;
  cursor: grab;
  touch-action: none;
}

.search-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--search-btn-bg);
  overflow: hidden;
  cursor: pointer;
  width: 56px;
  height: 56px;
  border-radius: 28px;
  box-shadow:
    0 4px 12px rgba(0, 0, 0, 0.15),
    0 0 0 1px var(--search-btn-glow),
    0 0 20px var(--search-btn-glow);
  transition: all 0.4s cubic-bezier(0.6, 0.05, 0.28, 0.91);
}

.search-wrapper.is-expanded {
  width: 350px;
  border-radius: 28px;
  background-color: var(--search-btn-bg-expanded);
  cursor: default;
  justify-content: flex-start;
  box-shadow:
    0 4px 12px rgba(0, 0, 0, 0.15),
    0 0 0 1px var(--search-btn-glow-expanded),
    0 0 15px var(--search-btn-glow-expanded);
}

.search-wrapper:hover {
  box-shadow:
    0 6px 16px rgba(0, 0, 0, 0.2),
    0 0 0 1px var(--search-btn-glow),
    0 0 30px var(--search-btn-glow);
}

.search-wrapper.is-expanded:hover {
  box-shadow:
    0 6px 16px rgba(0, 0, 0, 0.2),
    0 0 0 1px var(--search-btn-glow-expanded),
    0 0 25px var(--search-btn-glow-expanded);
}

.search-input {
  flex: 0 0 0;
  opacity: 0;
  pointer-events: none;
  width: 0;
  min-width: 0;
  padding: 0;
  margin: 0;
  transition:
    opacity 0.2s ease-in-out 0.1s,
    padding 0.2s ease-in-out;
}

.search-wrapper.is-expanded .search-input {
  flex: 1 1 auto;
  opacity: 1;
  pointer-events: auto;
  width: auto;
  padding-left: 20px;
  color: var(--search-btn-icon-expanded);
}

.search-clear-btn {
  color: var(--search-btn-icon-expanded);
}

.search-button {
  flex-shrink: 0;
  margin: 0;
  color: var(--search-btn-icon) !important;
}

.search-wrapper.is-expanded .search-button {
  margin-right: 6px;
  color: var(--search-btn-icon-expanded) !important;
}
</style>
