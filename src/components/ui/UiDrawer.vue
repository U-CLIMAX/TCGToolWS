<template>
  <Teleport v-if="temporary" to="body">
    <Transition name="ui-fade">
      <div
        v-if="modelValue && scrim"
        class="fixed inset-0 bg-black/50"
        :style="{ zIndex }"
        @click="close"
      />
    </Transition>
    <Transition :name="transition">
      <aside
        v-if="modelValue"
        data-ui-overlay="drawer"
        role="dialog"
        aria-modal="true"
        class="ui-drawer-panel fixed top-0 bottom-0 isolate h-dvh overflow-y-auto bg-surface text-high-emphasis flex flex-col"
        :class="[
          location === 'right' ? 'right-0 ui-drawer-panel--right' : 'left-0 ui-drawer-panel--left',
          contentClass,
        ]"
        :style="[{ zIndex: zIndex + 1, width: resolvedWidth, maxWidth }, contentStyle]"
      >
        <slot />
      </aside>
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
  scrim: {
    type: Boolean,
    default: true,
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
