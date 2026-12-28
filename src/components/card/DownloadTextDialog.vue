<template>
  <UiDialog
    :model-value="modelValue"
    :fullscreen="!smAndUp"
    scrollable
    :max-width="500"
    @update:model-value="closeDialog"
  >
    <UiCard :rounded="smAndUp ? '2lg' : '0'" :class="!smAndUp ? 'h-full' : 'min-h-0'">
      <div class="flex items-center px-5 py-4 text-h6 font-semibold">
        <span>下载效果文本</span>
      </div>
      <UiDivider />
      <div class="px-5 py-4 flex-1 min-h-0 overflow-y-auto themed-scrollbar">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <UiInput
            v-model.number="localWidth"
            label="寬度 (px)"
            type="number"
            density="compact"
            hide-details
          />
          <UiInput
            v-model.number="localBorderRadius"
            label="边角圆弧 (px)"
            type="number"
            density="compact"
            hide-details
          />
          <UiInput
            v-model.number="localFontSize"
            label="字体大小 (px)"
            type="number"
            density="compact"
            hide-details
          />
          <UiInput
            v-model.number="localLineHeight"
            label="行间距 (px)"
            type="number"
            density="compact"
            hide-details
          />
        </div>

        <div class="text-subtitle-2 mb-2">背景颜色</div>
        <UiColorPicker v-model="localBgColor" class="mb-4" />

        <div class="text-subtitle-2 mb-2">文字颜色</div>
        <UiColorPicker v-model="localTextColor" />
      </div>

      <div class="flex items-center justify-end gap-2 px-5 py-3">
        <UiBtn text="取消" variant="text" @click="closeDialog" />
        <UiBtn text="确定" variant="tonal" color="primary" @click="confirmDownload" />
      </div>
    </UiCard>
  </UiDialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useDisplay } from '@/composables/useDisplay'
import { useDownloadStore } from '@/stores/download'

const props = defineProps({
  modelValue: Boolean,
})

const emit = defineEmits(['update:modelValue', 'confirm'])

const downloadStore = useDownloadStore()
const { smAndUp } = useDisplay()

const localWidth = ref(800)
const localBgColor = ref('#FFFFFF')
const localTextColor = ref('#000000')
const localBorderRadius = ref(16)
const localFontSize = ref(20)
const localLineHeight = ref(28)

// Sync from store to local state when dialog opens
watch(
  () => props.modelValue,
  (newValue) => {
    if (newValue) {
      localWidth.value = downloadStore.textWidth
      localBgColor.value = downloadStore.textBgColor
      localTextColor.value = downloadStore.textColor
      localBorderRadius.value = downloadStore.textBorderRadius
      localFontSize.value = downloadStore.textFontSize
      localLineHeight.value = downloadStore.textLineHeight
    }
  },
  { immediate: true }
)

const confirmDownload = () => {
  downloadStore.textWidth = localWidth.value
  downloadStore.textBgColor = localBgColor.value
  downloadStore.textColor = localTextColor.value
  downloadStore.textBorderRadius = localBorderRadius.value
  downloadStore.textFontSize = localFontSize.value
  downloadStore.textLineHeight = localLineHeight.value
  emit('confirm')
}

const closeDialog = () => {
  emit('update:modelValue', false)
}
</script>
