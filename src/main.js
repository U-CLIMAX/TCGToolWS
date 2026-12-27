import { createApp } from 'vue'
import { createHead } from '@unhead/vue/client'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'

import '@/assets/styles/main.css'
import App from './App.vue'
import router from './router'
import { piniaVersioningPlugin } from '@/plugins/pinia-versioning.js'
import { preserveTitlePlugin } from '@/plugins/unhead-preserve-title.js'
import { useUIStore } from '@/stores/ui'
import { isTauri } from '@/utils/isTauri'
import { IS_TAURI_BUILD } from '@/utils/assetUrl'
import { initLocalRemoteData } from '@/utils/remoteData'
import { initPwaInstallListener } from '@/composables/usePwaInstall'
import { initAppTheme } from '@/composables/useTheme'
import { useSnackbar } from '@/composables/useSnackbar'
import { tooltipDirective } from '@/directives/tooltip'

import 'virtual:uno.css'

const APP_UPDATE_RELOAD_KEY = 'tcgtoolws_app_updated_reload'
const APP_UPDATE_TOAST_TTL_MS = 30_000

const reloadForAppUpdate = () => {
  try {
    sessionStorage.setItem(APP_UPDATE_RELOAD_KEY, String(Date.now()))
  } catch {
    // ignore storage errors
  }
  window.location.reload()
}

const consumeAppUpdateReloadFlag = () => {
  try {
    const raw = sessionStorage.getItem(APP_UPDATE_RELOAD_KEY)
    if (!raw) return false
    sessionStorage.removeItem(APP_UPDATE_RELOAD_KEY)
    const elapsed = Date.now() - Number(raw)
    return elapsed >= 0 && elapsed < APP_UPDATE_TOAST_TTL_MS
  } catch {
    return false
  }
}

const bootstrap = async () => {
  let shouldShowUpdateToast = false

  // Web 端專屬監聽與 PWA 註冊
  if (!isTauri) {
    shouldShowUpdateToast = consumeAppUpdateReloadFlag()
    initPwaInstallListener()

    // 避免 Safari 的 bfcache 導致無法獲取最新的 index.html
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        window.location.reload()
      }
    })

    // 處理 Web 端 Vite 按需加載 chunk 404
    window.addEventListener('vite:preloadError', (event) => {
      event.preventDefault?.()
      reloadForAppUpdate()
    })

    import('virtual:pwa-register').then(({ registerSW }) => {
      registerSW({
        immediate: true,
        onNeedRefresh: reloadForAppUpdate,
      })
    })
  }

  if (IS_TAURI_BUILD) {
    await initLocalRemoteData()
  }

  // 1. 初始化 Vue 應用與外掛實例
  const app = createApp(App)
  const head = createHead({
    plugins: [preserveTitlePlugin],
  })
  const pinia = createPinia()

  // 2. 配置 Pinia 外掛
  pinia.use(piniaVersioningPlugin)
  pinia.use(piniaPluginPersistedstate)

  // 3. 註冊所有全域外掛與指令
  app.use(head)
  app.use(pinia)
  app.use(router)
  app.directive('tooltip', tooltipDirective)

  // 4. 初始化 UI Store 與主題同步
  const uiStore = useUIStore()
  initAppTheme(uiStore.theme)
  uiStore.setLoading(false)
  uiStore.restoreBackgroundImage()

  // 5. 掛載應用
  app.mount('#app')

  if (shouldShowUpdateToast) {
    router.isReady().then(() => {
      useSnackbar().triggerSnackbar('网页已自动更新至最新版本', 'success')
    })
  }
}

bootstrap()
