<template>
  <div class="flex items-center justify-center gap-2" @paste.prevent="onPaste">
    <input
      v-for="idx in length"
      :key="idx"
      :ref="(el) => setInputRef(el, idx - 1)"
      type="text"
      inputmode="numeric"
      maxlength="1"
      :value="digits[idx - 1] || ''"
      :disabled="disabled"
      class="w-10 h-12 sm:w-11 sm:h-13 text-center text-lg font-semibold rounded-lg border border-solid border-[rgba(var(--ui-border-color),0.28)] bg-[rgba(var(--ui-surface),0.5)] text-high-emphasis outline-none focus:border-primary transition-colors"
      @input="onInput($event, idx - 1)"
      @keydown="onKeyDown($event, idx - 1)"
      @focus="$event.target.select()"
    />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  length: {
    type: Number,
    default: 6,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue', 'finish'])

const inputRefs = ref([])

const setInputRef = (el, idx) => {
  if (el) inputRefs.value[idx] = el
}

const digits = computed(() => {
  const arr = Array.from({ length: props.length }, () => '')
  const chars = String(props.modelValue || '').slice(0, props.length)
  for (let i = 0; i < chars.length; i++) arr[i] = chars[i]
  return arr
})

const updateDigits = (nextArr) => {
  const joined = nextArr.join('')
  emit('update:modelValue', joined)
  if (joined.length === props.length) {
    emit('finish', joined)
  }
}

const onInput = (event, idx) => {
  const raw = event.target.value.replace(/\s/g, '')
  const char = raw.slice(-1)
  const next = [...digits.value]
  next[idx] = char
  event.target.value = char
  updateDigits(next)
  if (char && idx < props.length - 1) {
    inputRefs.value[idx + 1]?.focus()
  }
}

const onKeyDown = (event, idx) => {
  if (event.key === 'Backspace') {
    if (!digits.value[idx] && idx > 0) {
      const next = [...digits.value]
      next[idx - 1] = ''
      updateDigits(next)
      inputRefs.value[idx - 1]?.focus()
    }
  } else if (event.key === 'ArrowLeft' && idx > 0) {
    inputRefs.value[idx - 1]?.focus()
  } else if (event.key === 'ArrowRight' && idx < props.length - 1) {
    inputRefs.value[idx + 1]?.focus()
  }
}

const onPaste = (event) => {
  const text = (event.clipboardData?.getData('text') || '')
    .replace(/\s/g, '')
    .slice(0, props.length)
  if (!text) return
  const next = Array.from({ length: props.length }, (_, i) => text[i] || '')
  updateDigits(next)
  const focusIdx = Math.min(text.length, props.length - 1)
  inputRefs.value[focusIdx]?.focus()
}
</script>
