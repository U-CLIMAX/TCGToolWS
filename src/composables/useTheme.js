import { computed, ref } from 'vue'
import { useUIStore } from '@/stores/ui'

/**
 * Lightweight singleton theme composable managing `<html data-theme="dark|light">`.
 */
const currentTheme = ref('dark')

const applyDomTheme = (themeName) => {
  const normalized = themeName === 'light' ? 'light' : 'dark'
  currentTheme.value = normalized
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = normalized
  }
}

export const initAppTheme = (initialTheme = 'dark') => {
  applyDomTheme(initialTheme)
}

export const useTheme = () => {
  const uiStore = useUIStore()

  const setTheme = (themeName) => {
    const normalized = themeName === 'light' ? 'light' : 'dark'
    uiStore.theme = normalized
    applyDomTheme(normalized)
  }

  const toggleTheme = () => {
    setTheme(currentTheme.value === 'dark' ? 'light' : 'dark')
  }

  const isDark = computed(() => currentTheme.value === 'dark')
  const name = computed(() => currentTheme.value)

  return {
    name,
    isDark,
    setTheme,
    toggleTheme,
  }
}
