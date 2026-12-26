import { createRouter, createWebHistory } from 'vue-router'
import { routes, handleHotUpdate } from 'vue-router/auto-routes'
import { useAuthStore } from '@/stores/auth'
import { useUIStore } from '@/stores/ui'
import { initOverlayBackHandler } from '@/composables/useOverlayStack'
import NProgress from 'nprogress'
import 'nprogress/nprogress.css'

NProgress.configure({ showSpinner: false })

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

if (import.meta.hot) {
  handleHotUpdate(router)
}

initOverlayBackHandler(router)

// oxlint-disable-next-line no-unused-vars
router.beforeEach(async (to, from) => {
  NProgress.start()

  if (to.path !== from.path) {
    const uiStore = useUIStore()
    uiStore.clearPageLoading()
  }

  const authStore = useAuthStore()

  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth)
  const requiresGuest = to.matched.some((record) => record.meta.requiresGuest)

  // 透過 fetchUserStatus 實現自動刷新
  // 1. Token 結構過期 -> 自動刷新
  // 2. Premium 過期 -> 自動刷新
  // 3. Token 無效或解碼失敗 -> 自動登出
  // 4. 更新 Store 中的 userRole 和 userStatus
  if (!authStore.isAuthReady) {
    if (requiresAuth || requiresGuest) {
      await authStore.fetchUserStatus()
    } else {
      authStore.fetchUserStatus()
    }
  } else {
    authStore.fetchUserStatus()
  }

  const isAuthenticated = authStore.isAuthenticated
  const isDecksRoute = to.meta.group === 'decks' || (to.path && to.path.startsWith('/decks'))

  const OFFLINE_BLOCKED_ROUTES = new Set(['DecksGallery', 'OpenApi', 'Releases', 'GlobalSearch'])
  if (OFFLINE_BLOCKED_ROUTES.has(to.name) && !authStore.isOnline) {
    return { name: 'Home' }
  }

  if (requiresAuth && !isAuthenticated && !isDecksRoute) {
    return { name: 'Home' }
  } else if (requiresGuest && isAuthenticated) {
    return { name: 'Home' }
  } else {
    return true
  }
})

router.afterEach((to) => {
  const uiStore = useUIStore()
  if (to.name === 'GlobalSearch') {
    uiStore.isFilterOpen = true
  }
  NProgress.done()
})

export default router
