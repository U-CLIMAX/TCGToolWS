<template>
  <span
    ref="triggerRef"
    class="inline-flex min-w-0 max-w-full"
    @mouseenter="onEnter"
    @mouseleave="onLeave"
    @focusin="onEnter"
    @focusout="onLeave"
  >
    <slot name="activator" :props="activatorProps" />
  </span>

  <Teleport to="body">
    <Transition name="ui-fade">
      <div
        v-if="visible && !disabled"
        ref="tipRef"
        role="tooltip"
        class="z-2500 px-2.5 py-1.5 rounded-3sm text-xs leading-snug max-w-70 bg-[#212121]/95 text-white shadow-lg pointer-events-none"
      >
        <slot>{{ text }}</slot>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { attachFloating } from '@/utils/floating'

const props = defineProps({
  text: {
    type: String,
    default: '',
  },
  location: {
    type: String,
    default: 'top',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  openOnClick: {
    type: Boolean,
    default: false,
  },
})

const visible = ref(false)
const triggerRef = ref(null)
const tipRef = ref(null)
let stopFloating = null

const activatorProps = computed(() =>
  props.openOnClick
    ? {
        onClick: (e) => {
          e.stopPropagation()
          if (!props.disabled) visible.value = !visible.value
        },
      }
    : {}
)

const onEnter = () => {
  if (!props.disabled) visible.value = true
}

const onLeave = () => {
  visible.value = false
}

const onPointerDownOutside = (e) => {
  if (!triggerRef.value?.contains(e.target)) {
    visible.value = false
  }
}

const teardown = () => {
  if (stopFloating) {
    stopFloating()
    stopFloating = null
  }
  document.removeEventListener('pointerdown', onPointerDownOutside, true)
}

// Position floating tooltip bubble while visible
watch(visible, async (val) => {
  if (val && !props.disabled) {
    await nextTick()
    if (triggerRef.value && tipRef.value) {
      stopFloating = attachFloating(triggerRef.value, tipRef.value, {
        placement: props.location,
        offsetPx: 8,
      })
    }
    if (props.openOnClick) {
      document.addEventListener('pointerdown', onPointerDownOutside, true)
    }
  } else {
    teardown()
  }
})

onUnmounted(teardown)
</script>
