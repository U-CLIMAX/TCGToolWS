<template>
  <span
    v-if="$slots.activator"
    ref="triggerRef"
    class="inline-flex"
    @mouseenter="onTriggerEnter"
    @mouseleave="onTriggerLeave"
  >
    <slot name="activator" :props="activatorProps" :is-active="isOpen" />
  </span>

  <Teleport to="body">
    <Transition name="ui-fade">
      <div v-if="isOpen && scrim" class="fixed inset-0 z-2399 bg-black/32" @click="close" />
    </Transition>
    <Transition name="ui-fade">
      <div
        v-if="isOpen"
        ref="floatingRef"
        data-ui-overlay="menu"
        class="z-2400 rounded-3md bg-surface text-high-emphasis elevation-4 overflow-y-auto"
        :class="contentClass"
        @mouseenter="onPanelEnter"
        @mouseleave="onPanelLeave"
        @click="onPanelClick"
      >
        <slot :close="close" />
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { attachFloating } from '@/utils/floating'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: undefined,
  },
  location: {
    type: String,
    default: 'bottom start',
  },
  offset: {
    type: [Number, String],
    default: 6,
  },
  openOnHover: {
    type: Boolean,
    default: false,
  },
  closeOnContentClick: {
    type: Boolean,
    default: true,
  },
  matchWidth: {
    type: Boolean,
    default: false,
  },
  contentClass: {
    type: [String, Array, Object],
    default: '',
  },
  target: {
    type: Object,
    default: null,
  },
  scrim: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue'])

const internalOpen = ref(false)
const triggerRef = ref(null)
const floatingRef = ref(null)

let stopFloating = null
let hoverTimer = null

const isOpen = computed({
  get: () => (props.modelValue !== undefined ? props.modelValue : internalOpen.value),
  set: (val) => {
    internalOpen.value = val
    emit('update:modelValue', val)
  },
})

const open = () => {
  clearTimeout(hoverTimer)
  isOpen.value = true
}

const close = () => {
  clearTimeout(hoverTimer)
  isOpen.value = false
}

const toggle = () => {
  isOpen.value = !isOpen.value
}

const activatorProps = computed(() => ({
  'onClick': (e) => {
    e.stopPropagation()
    toggle()
  },
  'aria-expanded': isOpen.value,
  'aria-haspopup': 'menu',
}))

const onTriggerEnter = () => {
  if (!props.openOnHover) return
  clearTimeout(hoverTimer)
  hoverTimer = setTimeout(open, 80)
}

const onTriggerLeave = () => {
  if (!props.openOnHover) return
  clearTimeout(hoverTimer)
  hoverTimer = setTimeout(close, 160)
}

const onPanelEnter = () => {
  if (!props.openOnHover) return
  clearTimeout(hoverTimer)
}

const onPanelLeave = () => {
  if (!props.openOnHover) return
  clearTimeout(hoverTimer)
  hoverTimer = setTimeout(close, 160)
}

const onPanelClick = () => {
  if (props.closeOnContentClick) close()
}

const onPointerDownOutside = (event) => {
  const target = event.target
  if (floatingRef.value?.contains(target)) return
  if (!props.scrim && triggerRef.value?.contains(target)) return
  close()
}

const onKeyDown = (event) => {
  if (event.key === 'Escape') close()
}

const teardown = () => {
  if (stopFloating) {
    stopFloating()
    stopFloating = null
  }
  document.removeEventListener('pointerdown', onPointerDownOutside, true)
  window.removeEventListener('keydown', onKeyDown)
}

// Manage Floating UI positioning and outside-click dismissal while open
watch(isOpen, async (val) => {
  if (val) {
    await nextTick()
    const anchorEl = props.target || triggerRef.value
    if (anchorEl && floatingRef.value) {
      stopFloating = attachFloating(anchorEl, floatingRef.value, {
        placement: props.location,
        offsetPx: Number(props.offset) || 6,
        matchWidth: props.matchWidth,
      })
    }
    document.addEventListener('pointerdown', onPointerDownOutside, true)
    window.addEventListener('keydown', onKeyDown)
  } else {
    teardown()
  }
})

onUnmounted(() => {
  clearTimeout(hoverTimer)
  teardown()
})
</script>
