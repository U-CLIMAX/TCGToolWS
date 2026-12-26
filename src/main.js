import { createApp } from 'vue'
import { createHead } from '@unhead/vue/client'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi-unocss'

import App from './App.vue'
import router from './router'
import { piniaVersioningPlugin } from '@/plugins/pinia-versioning.js'
import { preserveTitlePlugin } from '@/plugins/unhead-preserve-title.js'
import { useUIStore } from '@/stores/ui'
import { isTauri } from '@/utils/isTauri'
import { IS_TAURI_BUILD } from '@/utils/assetUrl'
import { initLocalRemoteData } from '@/utils/remoteData'
import { initPwaInstallListener } from '@/composables/usePwaInstall'
import { initAppTheme, registerVuetifyThemeBridge } from '@/composables/useTheme'
import { tooltipDirective } from '@/directives/tooltip'

import 'virtual:uno.css'
import '@/assets/styles/main.css'
import 'vuetify/styles'

const bootstrap = async () => {
  // Web 端專屬監聽與 PWA 註冊
  if (!isTauri) {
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
      window.location.reload()
    })

    import('virtual:pwa-register').then(({ registerSW }) => {
      registerSW({
        immediate: true,
        onNeedRefresh() {
          window.location.reload()
        },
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

  // 3. 配置 Vuetify
  const vuetify = createVuetify({
    icons: {
      defaultSet: 'mdi',
      aliases,
      sets: {
        mdi,
      },
    },
    theme: {
      defaultTheme: 'dark',
      themes: {
        light: {
          colors: {
            'default': '#EEEEEE',
            'ws-rose': '#e85a6a',
            'ws-cn': '#52CFCF',
            'grey-btn': '#455A64',
            'currency': '#F6C400',
          },
        },
        dark: {
          colors: {
            'default': '#424242',
            'ws-rose': '#FF8391',
            'ws-cn': '#7ae3d2',
            'grey-btn': '#ECEFF1',
            'currency': '#FFD54F',
          },
        },
      },
    },
  })

  // 4. 註冊所有全域外掛與指令
  app.use(head)
  app.use(pinia)
  app.use(router)
  app.use(vuetify)
  app.directive('ui-tooltip', tooltipDirective)

  // 5. 初始化 UI Store 與主題同步（階段 1-6 與 Vuetify 並存）
  const uiStore = useUIStore()
  registerVuetifyThemeBridge((themeName) => {
    vuetify.theme.change(themeName)
  })
  initAppTheme(uiStore.theme)
  uiStore.setLoading(false)
  uiStore.restoreBackgroundImage()

  // 6. 掛載應用
  app.mount('#app')
}

bootstrap()
