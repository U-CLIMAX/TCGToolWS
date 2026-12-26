<template>
  <UiDialog
    :model-value="modelValue"
    :fullscreen="!smAndUp"
    :max-width="500"
    scrollable
    @update:model-value="closeDialog"
  >
    <UiCard
      class="flex flex-col"
      :rounded="smAndUp ? '2lg' : '0'"
      :style="xs ? 'height: 100dvh' : 'height: 80vh'"
    >
      <div class="flex justify-between items-center px-5 py-3 shrink-0">
        <span class="text-h6 font-semibold">汇出卡组</span>
        <UiBtn icon="i-mdi:close" variant="text" @click="closeDialog" />
      </div>

      <div class="px-5 pb-5 pt-0 flex-1 flex flex-col overflow-y-auto themed-scrollbar">
        <div class="flex mb-3 shrink-0 items-center">
          <UiBtn variant="tonal" rounded="pill" @click="onGenerateImage">
            <template #prepend>
              <UiIcon icon="i-mdi:image-outline" color="blue" />
            </template>
            生成图片
          </UiBtn>

          <UiBtnToggle
            v-model="selectedImageMode"
            mandatory
            color="primary"
            variant="outlined"
            rounded="pill"
            class="ml-2 flex-1 h-9"
          >
            <UiBtn variant="text" value="u_climax" class="w-1/2 !h-full" rounded="0">
              {{ smAndUp ? 'U CLIMAX' : 'UCX' }}
            </UiBtn>
            <UiBtn variant="text" value="tts" class="w-1/2 !h-full" rounded="0">TTS</UiBtn>
          </UiBtnToggle>

          <UiCheckbox
            v-if="selectedImageMode === 'u_climax' && !isLocalDeck"
            v-model="includeQrCode"
            color="primary"
            class="ml-2 shrink-0"
          >
            <template #label>
              <UiIcon icon="i-mdi:qrcode" />
            </template>
          </UiCheckbox>
        </div>

        <div v-if="generatedImageResult" class="mb-3 shrink-0">
          <img
            :src="generatedImageResult.src"
            class="mb-2 ui-border rounded w-full max-h-[300px] object-contain"
          />
          <div class="flex gap-2">
            <UiBtn
              color="secondary"
              prepend-icon="i-mdi:download"
              variant="tonal"
              rounded="lg"
              class="flex-1"
              @click="handleDownloadResult"
            >
              下载
            </UiBtn>
            <UiBtn
              color="secondary"
              prepend-icon="i-mdi:content-copy"
              variant="tonal"
              rounded="lg"
              class="flex-1"
              @click="handleCopyResult"
            >
              复制
            </UiBtn>
          </div>
          <UiDivider class="mt-3" />
        </div>

        <div class="flex mb-3 shrink-0 items-center">
          <UiBtn variant="tonal" rounded="pill" @click="onDownloadPDF">
            <template #prepend>
              <UiIcon icon="i-mdi:file-pdf-box" color="red" />
            </template>
            下载PDF
          </UiBtn>

          <UiBtnToggle
            v-model="selectedLanguage"
            mandatory
            color="primary"
            variant="outlined"
            rounded="pill"
            class="ml-2 flex-1 h-9"
          >
            <UiBtn variant="text" value="jp" class="w-1/2 !h-full" rounded="0">日</UiBtn>
            <UiBtn variant="text" value="zh" class="w-1/2 !h-full" rounded="0">中</UiBtn>
          </UiBtnToggle>
        </div>

        <div class="relative flex-1 flex flex-col min-h-0">
          <UiTextarea
            label="卡组 txt"
            :model-value="deckBaseIds"
            readonly
            :rows="12"
            variant="outlined"
            hide-details
            no-resize
            class="flex-1 flex flex-col"
          />
          <UiBtn
            icon="i-mdi:content-copy"
            size="small"
            variant="text"
            class="absolute top-7 right-2 z-2"
            @click="handleDeckTxtList"
          />
        </div>
      </div>
    </UiCard>
  </UiDialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from '@/composables/useDisplay'
import { useSnackbar } from '@/composables/useSnackbar'
import { sortCards } from '@/utils/cardsSort.js'
import { normalizeFileName } from '@/utils/sanitizeFilename'
import { useUIStore } from '@/stores/ui'
import { useDeckStore } from '@/stores/deck'
import { writeText, writeImage } from '@/utils/clipboard'
import { isWeChatMiniProgram, relayImageToWeChatMiniProgram } from '@/utils/wechatMiniProgram'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  cards: {
    type: Object,
    default: () => ({}),
  },
  generatedImageResult: {
    type: Object,
    default: null,
  },
  deckName: {
    type: String,
    default: 'deck',
  },
})

const emit = defineEmits(['update:modelValue', 'download-image', 'download-pdf', 'generate-image'])
const { triggerSnackbar } = useSnackbar()
const route = useRoute()
const deckStore = useDeckStore()

const selectedLanguage = ref('jp')
const selectedImageMode = ref('u_climax')
const includeQrCode = ref(false)
const selectedExportFormat = ref('excel')

const deckKey = route.params.key
const isLocalDeck = computed(
  () => !deckKey || deckKey === 'local' || !!deckStore.localDecks[deckKey]
)

const uiStore = useUIStore()
const { xs, smAndUp } = useDisplay()

const deckBaseIds = computed(() => {
  const cardList = Object.values(props.cards)
  if (!cardList.length) return ''

  const sortedCards = sortCards(cardList)
  const allBaseIds = []
  sortedCards.forEach((card) => {
    for (let i = 0; i < card.quantity; i++) {
      allBaseIds.push(card.baseId)
    }
  })
  return allBaseIds.join('\n')
})

const handleDeckTxtList = async () => {
  try {
    await writeText(deckBaseIds.value)
    triggerSnackbar('卡组txt已复制', 'success')
  } catch (err) {
    console.error('Failed to copy: ', err)
    triggerSnackbar('复制失败', 'error')
  }
}

const closeDialog = () => {
  emit('update:modelValue', false)
}

const onGenerateImage = () => {
  emit('generate-image', {
    mode: selectedImageMode.value,
    includeQrCode: includeQrCode.value,
  })
}

const resolveResultBlob = async () => {
  if (props.generatedImageResult.blob) return props.generatedImageResult.blob
  const response = await fetch(props.generatedImageResult.src)
  if (!response.ok) throw new Error('Network response was not ok')
  return response.blob()
}

const handleDownloadResult = async () => {
  if (!props.generatedImageResult) return
  uiStore.setLoading(true)
  try {
    if (isWeChatMiniProgram) {
      const blob = await resolveResultBlob()
      if (await relayImageToWeChatMiniProgram({ blob, returnPath: route.fullPath })) {
        return
      }
    }

    const filename = normalizeFileName(props.deckName)
    const ext = props.generatedImageResult.format || 'png'
    const link = document.createElement('a')
    link.href = props.generatedImageResult.src
    link.download = `${filename || 'image'}.${ext}`
    link.click()
    triggerSnackbar('下载成功', 'success')
  } catch (error) {
    console.error('Download failed', error)
    triggerSnackbar('下载失败', 'error')
  } finally {
    uiStore.setLoading(false)
  }
}

const handleCopyResult = async () => {
  if (!props.generatedImageResult) return
  if (isWeChatMiniProgram) {
    triggerSnackbar('小程序不支持该功能', 'info')
    return
  }
  uiStore.setLoading(true)
  try {
    const blob = await resolveResultBlob()
    await writeImage(blob)
    triggerSnackbar('图片已复制', 'success')
  } catch (error) {
    console.error('Copy failed', error)
    triggerSnackbar('复制失败，请直接复制图片', 'error')
  } finally {
    uiStore.setLoading(false)
  }
}

const onDownloadPDF = () => {
  if (isWeChatMiniProgram) {
    triggerSnackbar('小程序不支持该功能', 'info')
    return
  }
  emit('download-pdf', selectedLanguage.value)
}
</script>
