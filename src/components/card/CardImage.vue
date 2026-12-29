<template>
  <div class="card-img-box" :class="roundedClass" :style="boxStyle">
    <img
      v-if="showBlur && resolvedUrls.blur"
      :src="resolvedUrls.blur"
      class="card-img-blur"
      :style="imgStyle"
      :loading="loading"
      decoding="async"
      draggable="false"
      aria-hidden="true"
    />
    <img
      v-if="resolvedUrls.base"
      ref="imgRef"
      :src="resolvedUrls.base"
      crossorigin="anonymous"
      class="card-img-main"
      :class="{ 'is-loaded': isLoaded }"
      :style="imgStyle"
      :loading="loading"
      decoding="async"
      draggable="false"
      @load="handleLoad"
      @transitionend="handleTransitionEnd"
    />
    <slot />
  </div>
</template>

<script>
// 記錄已載入過的卡圖 URL，避免虛擬滾動重掛載時出現模糊占位圖閃爍
const MAX_LOADED_URL_CACHE = 5000
const loadedImageUrls = new Set()

const markUrlLoaded = (url) => {
  if (!url || loadedImageUrls.has(url)) return
  if (loadedImageUrls.size >= MAX_LOADED_URL_CACHE) {
    loadedImageUrls.delete(loadedImageUrls.values().next().value)
  }
  loadedImageUrls.add(url)
}
</script>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { getCardUrls } from '@/utils/getCardImage'

const props = defineProps({
  card: { type: Object, default: null },
  src: { type: String, default: '' },
  blur: { type: String, default: '' },
  aspectRatio: { type: [Number, String, Boolean], default: '400 / 559' },
  rounded: { type: [String, Boolean], default: 'sm' },
  cover: { type: Boolean, default: true },
  contain: { type: Boolean, default: false },
  position: { type: String, default: '' },
  height: { type: [String, Number], default: '' },
  maxHeight: { type: [String, Number], default: '' },
  width: { type: [String, Number], default: '' },
  maxWidth: { type: [String, Number], default: '' },
  loading: { type: String, default: 'lazy' },
})

let base = props.src || null
let blur = props.blur || null

if (!base && props.card?.id && props.card?.cardIdPrefix) {
  const urls = getCardUrls(props.card.cardIdPrefix, props.card.id)
  base = urls.base
  blur = blur || urls.blur
}

const resolvedUrls = { base, blur }

const initiallyLoaded = Boolean(base && loadedImageUrls.has(base))
const isLoaded = ref(initiallyLoaded)
const showBlur = ref(!initiallyLoaded)
const imgRef = ref(null)
let timer = null

const clearTimer = () => {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

const removeBlur = () => {
  showBlur.value = false
  clearTimer()
}

const handleLoad = () => {
  markUrlLoaded(resolvedUrls.base)
  isLoaded.value = true
  clearTimer()
  // 防範無動畫、後台標籤頁或 transitionend 未觸發情境
  timer = setTimeout(removeBlur, 250)
}

const handleTransitionEnd = (event) => {
  if (event.propertyName === 'opacity') {
    removeBlur()
  }
}

let roundedClass = ''
if (props.rounded === true) {
  roundedClass = 'rounded-sm'
} else if (props.rounded === 'default') {
  roundedClass = 'rounded'
} else if (props.rounded) {
  roundedClass = `rounded-${props.rounded}`
}

const boxStyle = {}
if (props.aspectRatio !== false && props.aspectRatio !== null && props.aspectRatio !== '') {
  boxStyle.aspectRatio = String(props.aspectRatio)
}
if (props.height) {
  boxStyle.height = typeof props.height === 'number' ? `${props.height}px` : props.height
}
if (props.maxHeight) {
  boxStyle.maxHeight =
    typeof props.maxHeight === 'number' ? `${props.maxHeight}px` : props.maxHeight
}
if (props.width) {
  boxStyle.width = typeof props.width === 'number' ? `${props.width}px` : props.width
}
if (props.maxWidth) {
  boxStyle.maxWidth = typeof props.maxWidth === 'number' ? `${props.maxWidth}px` : props.maxWidth
}

const imgStyle = {}
if (props.contain) {
  imgStyle.objectFit = 'contain'
} else if (props.cover || props.cover === '') {
  imgStyle.objectFit = 'cover'
}
if (props.position) {
  imgStyle.objectPosition = props.position
}

onMounted(() => {
  if (!isLoaded.value && imgRef.value?.complete && imgRef.value?.naturalWidth) {
    handleLoad()
  }
})

onUnmounted(() => {
  clearTimer()
})
</script>

<style scoped>
.card-img-box {
  position: relative;
  overflow: clip;
  display: flex;
  flex-direction: column;
  width: 100%;
  isolation: isolate;
}

.card-img-box.align-end {
  justify-content: flex-end;
  align-items: stretch !important;
}

.card-img-box > :not(img) {
  z-index: 2;
}

.card-img-blur,
.card-img-main {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: block;
  user-select: none;
  -webkit-user-drag: none;
  -webkit-touch-callout: none;
  pointer-events: none;
  border-radius: inherit;
}

.card-img-blur {
  z-index: 0;
}

.card-img-main {
  z-index: 1;
  opacity: 0;
  transition: opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.card-img-main.is-loaded {
  opacity: 1;
}
</style>
