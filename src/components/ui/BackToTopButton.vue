<template>
  <Transition name="ui-fade">
    <UiBtn
      v-show="isFabVisible"
      icon
      :size="!smAndUp ? 'small' : 'large'"
      class="fixed right-4 bottom-4 back-to-top-btn elevation-4"
      @click="scrollToTop"
    >
      <img
        :src="WsIcon"
        :width="!smAndUp ? 24 : 28"
        :height="!smAndUp ? 24 : 28"
        draggable="false"
        :style="{ filter: iconFilterStyle }"
      />
    </UiBtn>
  </Transition>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useTheme } from '@/composables/useTheme'
import { useDisplay } from '@/composables/useDisplay'
import WsIcon from '@/assets/ui/ws-icon.svg?url'

const props = defineProps({
  scrollContainer: {
    type: Object,
    default: null,
  },
})

const { isDark } = useTheme()
const { smAndUp } = useDisplay()
const isFabVisible = ref(false)

const iconFilterStyle = computed(() => {
  return !isDark.value ? 'invert(1)' : 'none'
})

const onScroll = () => {
  if (!props.scrollContainer) return
  const scrollTop = props.scrollContainer.scrollTop
  isFabVisible.value = scrollTop > 300
}

const scrollToTop = () => {
  if (props.scrollContainer) {
    props.scrollContainer.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const setupScrollListener = (container) => {
  if (container) {
    container.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
  }
}

const cleanupScrollListener = (container) => {
  if (container) {
    container.removeEventListener('scroll', onScroll)
  }
  isFabVisible.value = false
}

onMounted(() => {
  if (props.scrollContainer) {
    setupScrollListener(props.scrollContainer)
  }
})

onUnmounted(() => {
  if (props.scrollContainer) {
    cleanupScrollListener(props.scrollContainer)
  }
})

// Rebind scroll listener whenever parent scrollContainer element changes
watch(
  () => props.scrollContainer,
  (newContainer, oldContainer) => {
    cleanupScrollListener(oldContainer)
    setupScrollListener(newContainer)
  }
)
</script>

<style scoped>
.back-to-top-btn {
  opacity: 0.85;
  z-index: 1000;
  transform: translateY(calc(-1 * var(--bottom-nav-offset, 0px)));
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
</style>
