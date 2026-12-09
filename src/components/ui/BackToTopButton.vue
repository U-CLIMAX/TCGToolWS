<template>
  <v-fade-transition>
    <v-btn
      v-show="isFabVisible"
      position="fixed"
      location="bottom right"
      icon
      :size="!smAndUp ? 'small' : 'large'"
      class="ma-4 back-to-top-btn"
      @click="scrollToTop"
    >
      <img
        :src="WsIcon"
        :width="!smAndUp ? 24 : 28"
        :height="!smAndUp ? 24 : 28"
        draggable="false"
        :style="{ filter: iconFilterStyle }"
      />
    </v-btn>
  </v-fade-transition>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useTheme, useDisplay } from 'vuetify'
import WsIcon from '@/assets/ui/ws-icon.svg?url'

const props = defineProps({
  scrollContainer: {
    type: Object,
    default: null,
  },
})

const theme = useTheme()
const { smAndUp } = useDisplay()
const isFabVisible = ref(false)

const iconFilterStyle = computed(() => {
  return theme.global.name.value === 'light' ? 'invert(1)' : 'none'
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
  opacity: 0.8;
  z-index: 1000;
  transform: translateY(calc(-1 * var(--bottom-nav-offset, 0px)));
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
</style>
