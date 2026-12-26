import { computed, ref } from 'vue'
import { useUIStore } from '@/stores/ui'

/**
 * Lightweight singleton theme composable managing `<html data-theme="dark|light">`.
 * During Stages 1-6, also syncs a bridged Vuetify theme controller when registered.
 */
const currentTheme = ref('dark')
let vuetifyBridgeSetter = null

const applyDomTheme = (themeName) => {
  const normalized = themeName === 'light' ? 'light' : 'dark'
  currentTheme.value = normalized
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = normalized
  }
  if (vuetifyBridgeSetter) {
    vuetifyBridgeSetter(normalized)
  }
}

/**
 * Temporary bridge used during Stages 1-6 so Vuetify and Ui* components stay in sync.
 * Removed in Stage 7.
 */
export const registerVuetifyThemeBridge = (setter) => {
  vuetifyBridgeSetter = setter
  if (setter) setter(currentTheme.value)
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

  // Compatibility shape for gradual migration (`theme.global.current.value.dark` / `theme.global.name.value`)
  const current = computed(() => ({ dark: isDark.value }))

  return {
    name,
    isDark,
    current,
    setTheme,
    toggleTheme,
  }
}
