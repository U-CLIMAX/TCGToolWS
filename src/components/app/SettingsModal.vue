<template>
  <v-dialog
    :model-value="modelValue"
    :fullscreen="!smAndUp"
    max-width="480"
    scrollable
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <v-card
      class="apple-settings-sheet"
      :class="{ 'is-dragging': isDraggingSlider, 'is-rounded': smAndUp }"
    >
      <!-- Apple Navigation Header -->
      <header class="apple-sheet-header">
        <span class="apple-sheet-title">设定</span>
        <button
          type="button"
          class="apple-close-btn"
          aria-label="关闭设定"
          @click="$emit('update:modelValue', false)"
        >
          <v-icon icon="i-mdi:close" size="16" />
        </button>
      </header>

      <v-card-text class="themed-scrollbar pa-4">
        <!-- 1. 外观 -->
        <section>
          <div class="apple-section-label mb-2 px-1">外观</div>
          <div class="apple-group-card">
            <!-- 深色模式 -->
            <div class="apple-row">
              <div
                class="apple-squircle-icon"
                style="background-color: rgba(88, 86, 214, 0.16); color: #5856d6"
              >
                <v-icon
                  :icon="
                    uiStore.theme === 'dark' ? 'i-mdi:weather-night' : 'i-mdi:white-balance-sunny'
                  "
                  size="17"
                />
              </div>
              <div class="apple-row-body">
                <div class="apple-row-title">深色模式</div>
              </div>
              <v-switch
                v-model="uiStore.theme"
                color="primary"
                true-value="dark"
                false-value="light"
                density="compact"
                hide-details
                inset
                class="apple-switch"
              />
            </div>

            <div class="apple-inset-divider" />

            <!-- 背景图片 -->
            <div class="apple-row">
              <div
                class="apple-squircle-icon"
                style="background-color: rgba(255, 45, 85, 0.15); color: #ff2d55"
              >
                <v-icon icon="i-mdi:image-outline" size="17" />
              </div>
              <div class="apple-row-body">
                <div class="apple-row-title">背景图片</div>
                <div class="apple-row-sub">
                  {{ uiStore.backgroundImage ? '已自定义背景' : '使用默认界面背景' }}
                </div>
              </div>
              <div class="apple-row-actions">
                <button type="button" class="apple-pill-btn is-primary" @click="handleUploadClick">
                  {{ uiStore.backgroundImage ? '更换' : '上传' }}
                </button>
                <button
                  v-if="uiStore.backgroundImage"
                  type="button"
                  class="apple-icon-btn"
                  aria-label="移除背景图片"
                  @click="clearBackground"
                >
                  <v-icon icon="i-mdi:trash-can-outline" size="17" />
                </button>
              </div>
            </div>

            <input ref="fileInputRef" type="file" accept="image/*" hidden @change="onFileChange" />

            <!-- 背景预览与微调 -->
            <template v-if="uiStore.backgroundImage">
              <div class="apple-bg-preview-wrap">
                <img
                  :src="uiStore.backgroundImage.src"
                  alt="背景预览"
                  class="apple-bg-preview"
                  :style="{ aspectRatio: previewAspectRatio }"
                />
              </div>

              <div class="apple-inset-divider is-compact" />

              <div class="apple-slider-row">
                <div class="d-flex align-center justify-space-between mb-1">
                  <span class="apple-row-title">遮罩浓度</span>
                  <span class="apple-row-sub apple-nums">
                    {{ Math.round((uiStore.backgroundImage.maskOpacity ?? 0.3) * 100) }}%
                  </span>
                </div>
                <v-slider
                  :model-value="uiStore.backgroundImage.maskOpacity"
                  min="0"
                  max="1"
                  step="0.05"
                  color="primary"
                  track-size="4"
                  thumb-size="16"
                  hide-details
                  @update:model-value="uiStore.updateBackgroundImage({ maskOpacity: $event })"
                  @start="isDraggingSlider = true"
                  @end="isDraggingSlider = false"
                />
              </div>

              <div class="apple-inset-divider is-compact" />

              <div class="apple-slider-row">
                <div class="d-flex align-center justify-space-between mb-1">
                  <span class="apple-row-title">模糊半径</span>
                  <span class="apple-row-sub apple-nums">
                    {{ uiStore.backgroundImage.blur ?? 0 }} px
                  </span>
                </div>
                <v-slider
                  :model-value="uiStore.backgroundImage.blur"
                  min="0"
                  max="20"
                  step="1"
                  color="primary"
                  track-size="4"
                  thumb-size="16"
                  hide-details
                  @update:model-value="uiStore.updateBackgroundImage({ blur: $event })"
                  @start="isDraggingSlider = true"
                  @end="isDraggingSlider = false"
                />
              </div>

              <div class="apple-inset-divider is-compact" />

              <div class="apple-segment-block">
                <div class="apple-row-title mb-2">填满样式</div>
                <div class="apple-segmented" role="radiogroup" aria-label="背景填满样式">
                  <button
                    v-for="opt in BG_SIZE_OPTIONS"
                    :key="opt.value"
                    type="button"
                    role="radio"
                    :aria-checked="uiStore.backgroundImage.size === opt.value"
                    class="apple-segmented-item"
                    :class="{ 'is-active': uiStore.backgroundImage.size === opt.value }"
                    @click="uiStore.updateBackgroundImage({ size: opt.value })"
                  >
                    {{ opt.label }}
                  </button>
                </div>
              </div>

              <div class="apple-inset-divider is-compact" />

              <div class="apple-row">
                <div class="apple-row-body">
                  <div class="apple-row-title">图表自适应色彩</div>
                  <div class="apple-row-sub">根据背景主色自动调整统计图表配色</div>
                </div>
                <v-switch
                  v-model="uiStore.useAdaptiveColor"
                  color="primary"
                  density="compact"
                  hide-details
                  inset
                  class="apple-switch"
                />
              </div>
            </template>
          </div>
        </section>

        <!-- 2. 性能 -->
        <section class="mt-5">
          <div class="apple-section-label mb-2 px-1">性能</div>
          <div class="apple-group-card">
            <div class="apple-row pb-1">
              <div
                class="apple-squircle-icon"
                style="background-color: rgba(255, 149, 0, 0.16); color: #ff9500"
              >
                <v-icon icon="i-mdi:lightning-bolt" size="17" />
              </div>
              <div class="apple-row-body">
                <div class="apple-row-title">性能模式启动门槛</div>
              </div>
              <span class="apple-row-sub apple-nums">{{ currentThresholdLabel }}</span>
            </div>

            <div class="apple-perf-segment-wrap">
              <div class="apple-segmented" role="radiogroup" aria-label="性能模式启动门槛">
                <button
                  v-for="opt in PERF_THRESHOLD_OPTIONS"
                  :key="opt.value"
                  type="button"
                  role="radio"
                  :aria-checked="uiStore.performanceThreshold === opt.value"
                  class="apple-segmented-item"
                  :class="{ 'is-active': uiStore.performanceThreshold === opt.value }"
                  @click="uiStore.performanceThreshold = opt.value"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>
          </div>
          <p class="apple-footnote mt-2 px-1">
            列表卡片数量超过门槛时将简化动画与过渡效果；门槛越低越容易启用流畅模式。
          </p>
        </section>

        <!-- 3. 离线储存空间（仅 Tauri 客户端） -->
        <LocalImageSyncSettings v-if="IS_TAURI_BUILD" class="mt-5" />
      </v-card-text>
    </v-card>
  </v-dialog>

  <ImageCropperModal
    v-if="isCropperOpen"
    v-model="isCropperOpen"
    :src="imageToCrop"
    @confirm="onCropConfirm"
  />
</template>

<script setup>
import { ref, computed, defineAsyncComponent } from 'vue'
import { IS_TAURI_BUILD } from '@/utils/assetUrl'
import { useUIStore } from '@/stores/ui'
import { useDisplay } from 'vuetify'

const ImageCropperModal = defineAsyncComponent(
  () => import('@/components/ui/ImageCropperModal.vue')
)
const LocalImageSyncSettings = IS_TAURI_BUILD
  ? defineAsyncComponent(() => import('./LocalImageSyncSettings.vue'))
  : null

const PERF_THRESHOLD_OPTIONS = Object.freeze([
  { value: 0, label: '永久开启', desc: '始终启用' },
  { value: 300, label: '低', desc: '300 张' },
  { value: 600, label: '中', desc: '600 张' },
  { value: 1000, label: '高', desc: '1000 张' },
])

const BG_SIZE_OPTIONS = Object.freeze([
  { value: 'cover', label: '等比填满' },
  { value: '100% 100%', label: '拉伸' },
  { value: 'contain', label: '完整显示' },
  { value: 'auto', label: '原尺寸' },
])

const { smAndUp } = useDisplay()
const uiStore = useUIStore()

const fileInputRef = ref(null)
const isCropperOpen = ref(false)
const imageToCrop = ref(null)
const isDraggingSlider = ref(false)

defineProps({
  modelValue: {
    type: Boolean,
    required: true,
  },
})

defineEmits(['update:modelValue'])

const currentThresholdLabel = computed(() => {
  const matched = PERF_THRESHOLD_OPTIONS.find((opt) => opt.value === uiStore.performanceThreshold)
  return matched ? matched.desc : `${uiStore.performanceThreshold} 张`
})

const previewAspectRatio = computed(() => {
  const bg = uiStore.backgroundImage
  return bg?.width && bg?.height ? bg.width / bg.height : 16 / 9
})

const onFileChange = (event) => {
  const file = event.target.files[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (e) => {
    imageToCrop.value = e.target.result
    isCropperOpen.value = true
  }
  reader.readAsDataURL(file)

  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

const onCropConfirm = (result) => {
  uiStore.setBackgroundImage(result)
  isCropperOpen.value = false
  imageToCrop.value = null
}

const clearBackground = () => {
  uiStore.clearBackgroundImage()
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

const handleUploadClick = () => {
  fileInputRef.value?.click()
}
</script>

<style scoped>
.apple-settings-sheet {
  --apple-surface: rgba(var(--v-theme-on-surface), 0.045);
  --apple-border: rgba(var(--v-theme-on-surface), 0.08);
  --apple-divider: rgba(var(--v-theme-on-surface), 0.09);
  --apple-secondary: rgba(var(--v-theme-on-surface), 0.56);
  --apple-blue: #007aff;
  --apple-amber: #ff9500;
  --apple-red: #ff3b30;
  --apple-green: #34c759;
  transition: opacity 0.2s ease-in-out;
}

.apple-settings-sheet.is-rounded {
  border-radius: 20px !important;
}

.apple-settings-sheet.is-dragging {
  opacity: 0.45;
}

.apple-sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 54px;
  padding: 0 18px;
  border-bottom: 1px solid var(--apple-divider);
  flex-shrink: 0;
}

.apple-sheet-title {
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.apple-close-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background-color: rgba(var(--v-theme-on-surface), 0.08);
  color: var(--apple-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.apple-close-btn:hover {
  background-color: rgba(var(--v-theme-on-surface), 0.14);
  color: rgb(var(--v-theme-on-surface));
}

.apple-nums {
  font-variant-numeric: tabular-nums;
}

.apple-section-label {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--apple-secondary);
}

.apple-group-card {
  background-color: var(--apple-surface);
  border: 1px solid var(--apple-border);
  border-radius: 14px;
  overflow: hidden;
}

.apple-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 8px 14px;
}

.apple-squircle-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.apple-row-body {
  flex: 1 1 auto;
  min-width: 0;
}

.apple-row-title {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.3;
}

.apple-row-sub {
  font-size: 12px;
  color: var(--apple-secondary);
  line-height: 1.35;
  margin-top: 1px;
}

.apple-row-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.apple-inset-divider {
  height: 1px;
  margin-left: 56px;
  background-color: var(--apple-divider);
}

.apple-inset-divider.is-compact {
  margin-left: 14px;
}

.apple-switch {
  flex: 0 0 auto;
}

.apple-pill-btn {
  height: 28px;
  padding: 0 13px;
  border-radius: 999px;
  border: none;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.15s ease;
}

.apple-pill-btn:active {
  transform: scale(0.96);
}

.apple-pill-btn.is-primary {
  background-color: rgba(0, 122, 255, 0.14);
  color: var(--apple-blue);
}

.apple-icon-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--apple-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.apple-icon-btn:hover {
  color: var(--apple-red);
  background-color: rgba(255, 59, 48, 0.12);
}

.apple-bg-preview-wrap {
  padding: 4px 14px 12px;
}

.apple-perf-segment-wrap {
  padding: 4px 14px 14px;
}

.apple-bg-preview {
  display: block;
  width: 100%;
  max-height: 170px;
  object-fit: cover;
  border-radius: 10px;
  border: 1px solid var(--apple-border);
}

.apple-slider-row {
  padding: 10px 14px 8px;
}

.apple-segment-block {
  padding: 10px 14px 12px;
}

.apple-segmented {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background-color: rgba(var(--v-theme-on-surface), 0.075);
}

.apple-segmented-item {
  height: 30px;
  border: none;
  border-radius: 7.5px;
  background: transparent;
  color: var(--apple-secondary);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease;
}

.apple-segmented-item.is-active {
  background-color: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
}

.apple-footnote {
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--apple-secondary);
  margin-bottom: 0;
}
</style>
