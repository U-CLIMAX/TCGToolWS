<template>
  <Teleport v-if="temporary" to="body">
    <Transition :name="transition">
      <div
        v-if="modelValue"
        data-ui-overlay="drawer"
        role="dialog"
        aria-modal="true"
        class="fixed inset-0 flex"
        :class="location === 'right' ? 'justify-end' : 'justify-start'"
        :style="{ zIndex }"
      >
        <div class="ui-overlay-scrim fixed inset-0 bg-black/50" @click="close" />
        <aside
          class="ui-drawer-panel ui-overlay-panel relative z-1 h-dvh overflow-y-auto bg-surface text-high-emphasis flex flex-col"
          :class="[
            location === 'right' ? 'ui-drawer-panel--right' : 'ui-drawer-panel--left',
            contentClass,
          ]"
          :style="[{ width: resolvedWidth, maxWidth }, contentStyle]"
        >
          <slot />
        </aside>
      </div>
    </Transition>
  </Teleport>

  <aside
    v-else-if="modelValue"
    class="shrink-0 overflow-y-auto bg-surface text-high-emphasis flex flex-col"
    :class="contentClass"
    :style="{ width: resolvedWidth }"
  >
    <slot />
  </aside>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { registerOverlay } from '@/composables/useOverlayStack'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  temporary: {
    type: Boolean,
    default: false,
  },
  location: {
    type: String,
    default: 'left', // left | right
  },
  width: {
    type: [Number, String],
    default: 300,
  },
  closeOnBack: {
    type: Boolean,
    default: false,
  },
  contentClass: {
    type: [String, Array, Object],
    default: '',
  },
  contentStyle: {
    type: [String, Object, Array],
    default: undefined,
  },
  maxWidth: {
    type: String,
    default: '100vw',
  },
  transition: {
    type: String,
    default: 'ui-drawer',
  },
})

const emit = defineEmits(['update:modelValue'])

const zIndex = ref(2000)
let unregisterOverlay = null

const close = () => emit('update:modelValue', false)

const resolvedWidth = computed(() =>
  typeof props.width === 'number' || /^\d+$/.test(String(props.width))
    ? `${props.width}px`
    : String(props.width)
)

const cleanup = () => {
  if (unregisterOverlay) {
    unregisterOverlay()
    unregisterOverlay = null
  }
}

// Register temporary drawer with overlay stack for ESC/scroll lock
watch(
  () => [props.modelValue, props.temporary],
  ([open, temp]) => {
    if (open && temp) {
      cleanup()
      const handle = registerOverlay({
        close,
        persistent: false,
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
