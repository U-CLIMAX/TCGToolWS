<template>
  <Teleport to="body">
    <Transition name="ui-sheet">
      <div
        v-if="modelValue"
        data-ui-overlay="bottom-sheet"
        role="dialog"
        aria-modal="true"
        class="fixed inset-0 flex items-end justify-center"
        :style="{ zIndex }"
      >
        <div class="ui-overlay-scrim fixed inset-0 bg-black/55" @click="onScrimClick" />
        <div
          class="ui-sheet-panel ui-overlay-panel relative z-1 w-full max-h-[88dvh] overflow-y-auto rounded-t-2lg bg-surface text-high-emphasis"
          :class="contentClass"
        >
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { onUnmounted, ref, watch } from 'vue'
import { registerOverlay } from '@/composables/useOverlayStack'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  persistent: {
    type: Boolean,
    default: false,
  },
  closeOnBack: {
    type: Boolean,
    default: true,
  },
  contentClass: {
    type: [String, Array, Object],
    default: '',
  },
})

const emit = defineEmits(['update:modelValue'])

const zIndex = ref(2000)
let unregisterOverlay = null

const close = () => emit('update:modelValue', false)
const onScrimClick = () => {
  if (!props.persistent) close()
}

const cleanup = () => {
  if (unregisterOverlay) {
    unregisterOverlay()
    unregisterOverlay = null
  }
}

// Register/unregister bottom sheet with overlay stack
watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      cleanup()
      const handle = registerOverlay({
        close,
        persistent: props.persistent,
        closeOnBack: props.closeOnBack,
        lockBodyScroll: true,
      })
      zIndex.value = handle.zIndex.value
      unregisterOverlay = handle.unregister
    } else {
      cleanup()
    }
  },
  { immediate: true }
)

onUnmounted(cleanup)
</script>
