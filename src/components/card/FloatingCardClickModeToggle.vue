<template>
  <div
    v-bind="$attrs"
    ref="draggableContainer"
    class="absolute z-1000 touch-none flex items-center elevation-4 opacity-90 rounded-pill bg-surface"
    :style="containerStyle"
  >
    <div
      class="h-full py-1 flex items-center justify-center cursor-grab active:cursor-grabbing"
      @touchstart.stop="startDrag"
      @mousedown.stop="startDrag"
    >
      <UiIcon icon="i-mdi:drag-vertical" :size="18" class="text-medium-emphasis mx-1.5" />
    </div>
    <UiBtnToggle
      v-model="uiStore.cardClickMode"
      color="primary"
      variant="flat"
      divided
      mandatory
      class="pointer-events-auto rounded-l-none rounded-r-pill"
    >
      <UiBtn variant="text" value="remove" rounded="0" class="h-10">
        <UiIcon icon="i-mdi:minus" :size="20" class="-rotate-90" />
      </UiBtn>
      <UiBtn variant="text" value="none" rounded="0" class="h-10">
        <UiIcon icon="i-mdi:cursor-default-click-outline" :size="20" class="-rotate-90" />
      </UiBtn>
      <UiBtn
        variant="text"
        value="add"
        rounded="0"
        class="h-10"
        :disabled="deckStore.totalCardCount >= 50 && userRole === 0"
      >
        <UiIcon icon="i-mdi:plus" :size="20" />
      </UiBtn>
    </UiBtnToggle>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useUIStore } from '@/stores/ui'
import { useDeckStore } from '@/stores/deck'
import { useAuthStore } from '@/stores/auth'

const uiStore = useUIStore()
const deckStore = useDeckStore()
const authStore = useAuthStore()
const { userRole } = storeToRefs(authStore)

const draggableContainer = ref(null)
const position = ref({ x: 0, y: 0 })
const dragging = ref(false)
const dragOffset = ref({ x: 0, y: 0 })

const containerStyle = computed(() => ({
  transform: `translate(${position.value.x}px, ${position.value.y}px) rotate(90deg)`,
}))

onMounted(() => {
  if (draggableContainer.value) {
    requestAnimationFrame(() => {
      if (uiStore.floatingTogglePosition) {
        position.value = { ...uiStore.floatingTogglePosition }
      } else {
        const rect = draggableContainer.value?.getBoundingClientRect()
        if (!rect) return
        position.value = {
          x: window.innerWidth - rect.right - 5,
          y: (window.innerHeight - rect.height) * 0.4 - rect.top,
        }
      }
    })
  }
})

onUnmounted(() => {
  window.removeEventListener('mousemove', drag)
  window.removeEventListener('mouseup', stopDrag)
  window.removeEventListener('touchmove', drag)
  window.removeEventListener('touchend', stopDrag)
  document.body.style.cursor = 'auto'
})

const startDrag = (event) => {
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

    const clientX = event.type === 'touchmove' ? event.touches[0].clientX : event.clientX
    const clientY = event.type === 'touchmove' ? event.touches[0].clientY : event.clientY

    const newX = clientX - dragOffset.value.x
    const newY = clientY - dragOffset.value.y

    const elRect = draggableContainer.value.getBoundingClientRect()

    const minX = position.value.x - elRect.left
    const maxX = position.value.x + (window.innerWidth - elRect.right)
    const minY = position.value.y - elRect.top
    const maxY = position.value.y + (window.innerHeight - elRect.bottom)

    position.value.x = Math.max(minX, Math.min(newX, maxX))
    position.value.y = Math.max(minY, Math.min(newY, maxY))
  }
}

const stopDrag = () => {
  dragging.value = false
  document.body.style.cursor = 'auto'
  window.removeEventListener('mousemove', drag)
  window.removeEventListener('mouseup', stopDrag)
  window.removeEventListener('touchmove', drag)
  window.removeEventListener('touchend', stopDrag)
  uiStore.floatingTogglePosition = { ...position.value }
}
</script>
