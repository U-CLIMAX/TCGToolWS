<template>
  <div>
    <UiDialog
      :model-value="modelValue"
      max-width="90vw"
      persistent
      @update:model-value="$emit('update:modelValue', $event)"
    >
      <UiCard rounded="2lg" class="flex flex-col p-2 max-h-[90vh]">
        <div class="px-4 py-3 text-h6 font-semibold">图片裁剪</div>
        <div class="px-4 py-2 overflow-hidden">
          <div ref="containerRef" class="cropper-container" :style="{ height: containerHeight }">
            <cropper ref="cropperRef" :src="src" :auto-zoom="true" />
          </div>
        </div>
        <div class="flex justify-center gap-3 py-2">
          <UiBtn icon="i-mdi:rotate-left" variant="text" @click="cropperRef?.rotate(-90)" />
          <UiBtn icon="i-mdi:rotate-right" variant="text" @click="cropperRef?.rotate(90)" />
          <UiBtn
            icon="i-mdi:flip-horizontal"
            variant="text"
            @click="cropperRef?.flip(true, false)"
          />
          <UiBtn icon="i-mdi:flip-vertical" variant="text" @click="cropperRef?.flip(false, true)" />
        </div>
        <div class="flex items-center justify-end gap-2 px-4 py-2">
          <UiBtn variant="text" text="取消" @click="onCancel" />
          <UiBtn text="确定" color="primary" variant="tonal" @click="onConfirm" />
        </div>
      </UiCard>
    </UiDialog>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { Cropper } from 'vue-advanced-cropper'
import 'vue-advanced-cropper/dist/style.css'
import 'vue-advanced-cropper/dist/theme.classic.css'

const props = defineProps({
  modelValue: Boolean,
  src: String,
})

const emit = defineEmits(['update:modelValue', 'confirm'])

const cropperRef = ref(null)
const containerRef = ref(null)
const containerHeight = ref('250px')

let resizeObserver = null

watch(
  () => props.src,
  (newSrc) => {
    if (newSrc) {
      const image = new Image()
      image.src = newSrc

      image.onload = async () => {
        await nextTick()

        if (containerRef.value) {
          const containerWidth = containerRef.value.clientWidth
          const imageAspectRatio = image.naturalHeight / image.naturalWidth
          const calculatedHeight = containerWidth * imageAspectRatio
          containerHeight.value = `${calculatedHeight}px`
        }
      }
    }
  },
  { immediate: true }
)

onMounted(() => {
  resizeObserver = new ResizeObserver(() => {
    if (cropperRef.value) {
      cropperRef.value.refresh()
    }
  })
  if (containerRef.value) {
    resizeObserver.observe(containerRef.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
})

const onConfirm = () => {
  const result = cropperRef.value?.getResult()
  if (result) {
    emit('confirm', result)
    emit('update:modelValue', false)
  }
}

const onCancel = () => {
  emit('update:modelValue', false)
}
</script>

<style scoped>
.cropper-container {
  position: relative;
  width: 100%;
  max-height: calc(90vh - 200px);
  overflow: hidden;
  transition: height 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
</style>
