<template>
  <Teleport to="body">
    <Transition name="ui-fade">
      <div
        v-if="modelValue"
        role="status"
        aria-live="polite"
        class="fixed left-1/2 -translate-x-1/2 z-2600 flex items-center gap-3 px-4 py-2.5 rounded-3md elevation-6 text-sm font-medium max-w-[92vw]"
        :class="location === 'top' ? 'top-6' : 'bottom-6'"
        :style="snackbarStyle"
      >
        <div class="min-w-0 flex-1">
          <slot>{{ text }}</slot>
        </div>
        <slot name="actions" />
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, onUnmounted, watch } from 'vue'
import { resolveColor, resolveOnColor } from '@/utils/colorPalette'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  text: {
    type: String,
    default: '',
  },
  color: {
    type: String,
    default: 'grey-darken-4',
  },
  timeout: {
    type: Number,
    default: 3000,
  },
  location: {
    type: String,
    default: 'bottom', // bottom | top
  },
})

const emit = defineEmits(['update:modelValue'])

let timer = null

const clearTimer = () => {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

// Auto-dismiss snackbar after timeout when shown
watch(
  () => [props.modelValue, props.text, props.timeout],
  ([open, , timeout]) => {
    clearTimer()
    if (open && timeout > 0) {
      timer = setTimeout(() => {
        emit('update:modelValue', false)
      }, timeout)
    }
  },
  { immediate: true }
)

onUnmounted(clearTimer)

const snackbarStyle = computed(() => ({
  backgroundColor: resolveColor(props.color) || '#212121',
  color: resolveOnColor(props.color),
}))
</script>
