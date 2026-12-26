<template>
  <Teleport to="body">
    <Transition name="ui-dialog">
      <div
        v-if="modelValue"
        data-ui-overlay="dialog"
        role="dialog"
        aria-modal="true"
        class="fixed inset-0 flex items-center justify-center"
        :class="{ 'p-4': !fullscreen }"
        :style="{ zIndex }"
      >
        <div class="fixed inset-0 bg-black/55" :class="scrimClass" @click="onScrimClick" />
        <div
          class="ui-dialog-panel relative z-1 flex flex-col w-full max-w-full"
          :class="[
            fullscreen ? 'ui-dialog-panel--fullscreen h-full' : 'max-h-[90dvh]',
            scrollable ? 'overflow-hidden' : '',
            contentClass,
          ]"
          :style="panelStyle"
        >
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { registerOverlay } from '@/composables/useOverlayStack'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  maxWidth: {
    type: [Number, String],
    default: 560,
  },
  width: {
    type: [Number, String],
    default: undefined,
  },
  fullscreen: {
    type: Boolean,
    default: false,
  },
  persistent: {
    type: Boolean,
    default: false,
  },
  scrollable: {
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
  scrimClass: {
    type: [String, Array, Object],
    default: '',
  },
})

const emit = defineEmits(['update:modelValue', 'afterLeave'])

const zIndex = ref(2000)
let unregisterOverlay = null

const close = () => {
  emit('update:modelValue', false)
}

const onScrimClick = () => {
  if (!props.persistent) close()
}

const cleanup = () => {
  if (unregisterOverlay) {
    unregisterOverlay()
    unregisterOverlay = null
  }
}

// Register/unregister with global overlay stack when dialog opens or closes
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
      emit('afterLeave')
    }
  },
  { immediate: true }
)

onUnmounted(cleanup)

const normalizeSize = (val) => {
  if (val === undefined || val === null || val === '') return undefined
  if (typeof val === 'number' || /^\d+$/.test(String(val))) return `${val}px`
  return String(val)
}

const panelStyle = computed(() => {
  if (props.fullscreen) return undefined
  const style = {}
  const mw = normalizeSize(props.maxWidth)
  const w = normalizeSize(props.width)
  if (mw) style.maxWidth = mw
  if (w) style.width = w
  return style
})
</script>

<style>
.ui-dialog-panel.ui-dialog-panel--fullscreen > * {
  border-radius: 0;
}
</style>
