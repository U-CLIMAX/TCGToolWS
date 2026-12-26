<template>
  <div
    id="app"
    class="app-background h-dvh overflow-hidden flex flex-col text-high-emphasis"
    :style="[
      appStyle,
      {
        '--bottom-nav-offset': !smAndUp && !isBottomNavHidden ? '60px' : '0px',
      },
    ]"
  >
    <HomeBackground v-if="isHomeRoute" />
    <div v-if="showDefaultBg" class="app-vfx-background" aria-hidden="true" />

    <!-- Desktop Main Floating Bar -->
    <header
      v-if="smAndUp"
      class="floating-bar main-bar fixed top-0 z-1004 h-[50px] flex items-center rounded-pill px-3"
      :class="[
        !isHomeRoute && hasBackgroundImage ? 'glass-header' : '',
        isHomeRoute ? 'bg-transparent elevation-0' : 'bg-surface elevation-3',
      ]"
    >
      <div class="floating-bar-title flex items-center shrink-0">
        <img
          :src="titleImg"
          :class="mdAndUp ? 'ml-16' : 'ml-1'"
          class="cursor-pointer"
          :style="titleImgStyle"
          @click="goToHome"
        />
      </div>

      <div class="flex-1" />

      <nav class="hidden sm:flex flex-nowrap items-center" aria-label="主导航">
        <template v-for="item in navItems" :key="item.name">
          <UiBtn
            variant="text"
            :to="{ name: item.name }"
            :text="item.text"
            rounded="3md"
            class="nav-btn-compact mr-1"
            :class="{ 'home-route-btn': isHomeRoute }"
            :active="item.group ? $route.meta.group === item.group : $route.name === item.name"
            :active-color="isHomeRoute ? 'cyan-accent-2' : undefined"
            :color="isHomeRoute ? 'white' : undefined"
            :disabled="isNavItemDisabled(item)"
          >
            <template #prepend>
              <UiIcon :icon="item.icon" :size="24" class="nav-btn-icon" />
            </template>
          </UiBtn>
        </template>

        <!-- Toolbox Dropdown -->
        <UiMenu
          :close-on-content-click="false"
          location="bottom center"
          :offset="10"
          open-on-hover
          :content-class="hasBackgroundImage ? 'glass-menu rounded-3md' : 'rounded-3md'"
        >
          <template #activator="{ props }">
            <UiBtn
              variant="text"
              rounded="3md"
              class="nav-btn-compact mr-1"
              v-bind="props"
              :active="$route.meta.group === 'toolbox'"
              :active-color="isHomeRoute ? 'cyan-accent-2' : undefined"
              :color="isHomeRoute ? 'white' : undefined"
            >
              <template #prepend>
                <UiIcon :icon="toolboxIcon" :size="24" class="nav-btn-icon" />
              </template>
              工具箱
            </UiBtn>
          </template>
          <UiList
            v-model:opened="desktopOpenedGroups"
            density="compact"
            class="rounded-3md min-w-44"
            nav
          >
            <!-- Nested Search Menu -->
            <UiListGroup
              value="search"
              expand-icon="i-mdi:menu-right"
              collapse-icon="i-mdi:menu-down"
            >
              <template #activator="{ props }">
                <UiListItem
                  v-bind="props"
                  title="卡片搜索"
                  :prepend-icon="searchIcon"
                  :active="$route.name === 'GlobalSearch'"
                  :color="routeGameColor"
                  :disabled="!authStore.isOnline"
                  slim
                  rounded="3md"
                />
              </template>
              <UiListItem
                v-for="gameOpt in GAME_TYPE_OPTIONS"
                :key="gameOpt.value"
                :to="{ name: 'GlobalSearch', params: { game: gameOpt.value } }"
                :title="`Weiβ Schwarz ${gameOpt.title === 'WS' ? '' : gameOpt.title === 'WSR' ? 'Rose' : '简中'}`"
                :color="gameOpt.color"
                :disabled="!authStore.isOnline"
                slim
                rounded="3md"
              />
            </UiListGroup>
            <template
              v-for="subItem in toolboxItems.filter((i) => i.name !== 'GlobalSearch')"
              :key="subItem.name"
            >
              <UiListItem
                :to="{ name: subItem.name }"
                :title="subItem.text"
                :prepend-icon="subItem.icon"
                slim
                rounded="3md"
                :disabled="isNavItemDisabled(subItem)"
              />
            </template>
          </UiList>
        </UiMenu>
      </nav>
    </header>

    <!-- Desktop Account Floating Sub-Bar -->
    <div
      v-if="smAndUp"
      class="floating-bar sub-bar fixed top-0 z-1004 h-[50px] flex items-center justify-center rounded-pill"
      :class="[
        !isHomeRoute && hasBackgroundImage ? 'glass-header' : '',
        isHomeRoute ? 'bg-transparent elevation-0' : 'bg-surface elevation-3',
      ]"
    >
      <div class="flex items-center justify-center w-full h-full">
        <template v-if="!authStore.isAuthReady">
          <UiProgressCircular indeterminate :size="24" :width="2" color="grey" />
        </template>
        <template v-else>
          <UiBtn
            variant="text"
            :class="authStore.isAuthenticated ? accountIconClass : undefined"
            :color="authStore.isAuthenticated ? undefined : 'green-lighten-2'"
            size="x-small"
            icon
            @click="authStore.isAuthenticated ? openUserProfile() : handleLogin()"
          >
            <UiBadge
              :model-value="noticeStore.hasNew"
              color="error"
              dot
              :offset-x="0"
              :offset-y="2"
            >
              <UiIcon icon="i-mdi:account-circle" :size="24" class="account-icon" />
            </UiBadge>
          </UiBtn>
        </template>
      </div>
    </div>

    <!-- Progressive Header Blur -->
    <Transition name="ui-fade">
      <div
        v-if="!isHomeRoute && smAndUp"
        class="header-progressive-blur"
        :style="{
          '--header-height': 'calc(var(--v-layout-top) + 40px)',
        }"
      />
      <div v-else-if="isHomeRoute && smAndUp" class="home-header-progressive-blur" />
    </Transition>

    <main ref="mainRef" class="app-main flex-1 min-h-0 flex flex-col" :style="mainStyle">
      <router-view v-slot="{ Component }">
        <transition :name="transitionName" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>

    <!-- Mobile Floating Bottom Dock -->
    <nav
      v-if="!smAndUp"
      class="floating-bottom-dock"
      :class="{
        'floating-bottom-dock--hidden': isBottomNavHidden,
        'floating-bottom-dock--home': isHomeRoute,
      }"
      aria-label="底部导航"
    >
      <div
        class="floating-bottom-pill rounded-pill flex items-center h-[50px] ui-border"
        :class="[
          !isHomeRoute && hasBackgroundImage ? 'glass-header' : '',
          isHomeRoute ? 'elevation-0 bg-[#212121]' : 'bg-surface elevation-3',
        ]"
      >
        <UiBtn
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.name }"
          :active="item.group ? $route.meta.group === item.group : $route.name === item.name"
          :active-color="isHomeRoute ? 'cyan-accent-2' : undefined"
          :color="isHomeRoute ? 'white' : undefined"
          variant="text"
          rounded="pill"
          class="floating-bottom-nav-btn h-full"
          :disabled="isNavItemDisabled(item)"
          :aria-label="item.text"
        >
          <UiIcon :icon="item.icon" :size="28" />
        </UiBtn>
      </div>

      <div
        class="floating-bottom-action rounded-circle flex items-center justify-center shrink-0 w-[50px] h-[50px] ui-border"
        :class="[
          !isHomeRoute && hasBackgroundImage ? 'glass-header' : '',
          isHomeRoute ? 'elevation-0 bg-[#212121]' : 'bg-surface elevation-3',
        ]"
      >
        <UiMenu
          v-model="isMobileToolboxOpen"
          :close-on-content-click="false"
          location="top end"
          :offset="10"
          :content-class="hasBackgroundImage ? 'glass-menu rounded-3md' : 'rounded-3md'"
        >
          <template #activator="{ props }">
            <UiBtn
              v-bind="props"
              variant="text"
              icon
              class="w-full h-full"
              :active="$route.meta.group === 'toolbox'"
              :active-color="isHomeRoute ? 'cyan-accent-2' : undefined"
              :color="isHomeRoute ? 'white' : undefined"
              aria-label="工具箱"
            >
              <UiBadge
                :model-value="noticeStore.hasNew"
                color="error"
                dot
                :offset-x="2"
                :offset-y="2"
              >
                <UiIcon :icon="toolboxIcon" :size="28" />
              </UiBadge>
            </UiBtn>
          </template>
          <UiList
            v-model:opened="mobileOpenedGroups"
            density="compact"
            class="rounded-3md min-w-44"
            nav
          >
            <!-- Notice at top right -->
            <div class="flex justify-end">
              <UiBtn icon variant="text" size="x-small" @click="openNoticeDialog">
                <UiBadge
                  :model-value="noticeStore.hasNew"
                  color="error"
                  dot
                  :offset-x="2"
                  :offset-y="2"
                >
                  <UiIcon icon="i-mdi:bell" :size="22" />
                </UiBadge>
              </UiBtn>
            </div>

            <!-- Search Menu -->
            <UiListGroup
              value="search"
              expand-icon="i-mdi:menu-right"
              collapse-icon="i-mdi:menu-down"
            >
              <template #activator="{ props }">
                <UiListItem
                  v-bind="props"
                  title="卡片搜索"
                  :prepend-icon="searchIcon"
                  :active="$route.name === 'GlobalSearch'"
                  :color="routeGameColor"
                  :disabled="!authStore.isOnline"
                  slim
                  rounded="3md"
                />
              </template>
              <UiListItem
                v-for="gameOpt in GAME_TYPE_OPTIONS"
                :key="gameOpt.value"
                :to="{ name: 'GlobalSearch', params: { game: gameOpt.value } }"
                :title="`Weiβ Schwarz ${gameOpt.title === 'WS' ? '' : gameOpt.title === 'WSR' ? 'Rose' : '简中'}`"
                :color="gameOpt.color"
                :disabled="!authStore.isOnline"
                slim
                rounded="3md"
              />
            </UiListGroup>
            <template
              v-for="subItem in toolboxItems.filter((i) => i.name !== 'GlobalSearch')"
              :key="subItem.name"
            >
              <UiListItem
                :to="{ name: subItem.name }"
                :title="subItem.text"
                :prepend-icon="subItem.icon"
                slim
                rounded="3md"
                :disabled="isNavItemDisabled(subItem)"
              />
            </template>

            <UiDivider class="mt-2 mx-auto w-[65%]" />

            <!-- Avatar buttons at bottom right -->
            <div class="flex justify-end items-center pt-1">
              <template v-if="!authStore.isAuthReady">
                <UiProgressCircular indeterminate :size="24" :width="2" color="grey" class="m-2" />
              </template>
              <template v-else>
                <UiBtn
                  v-if="!authStore.isAuthenticated"
                  color="green-lighten-2"
                  variant="text"
                  size="x-small"
                  icon
                  @click="handleLogin"
                >
                  <UiIcon icon="i-mdi:account-circle" :size="22" />
                </UiBtn>
                <UiBtn
                  v-else
                  :class="accountIconClass"
                  variant="text"
                  size="x-small"
                  icon
                  @click="openUserProfile"
                >
                  <UiIcon icon="i-mdi:account-circle" :size="22" class="account-icon" />
                </UiBtn>
              </template>
            </div>
          </UiList>
        </UiMenu>
      </div>
    </nav>

    <UiSnackbar
      v-model="show"
      :color="isDark ? 'grey-darken-4' : 'grey-lighten-5'"
      :timeout="1600"
      :location="smAndUp ? 'bottom right' : 'top center'"
      close-on-content-click
    >
      <div class="flex items-center">
        <UiIcon :icon="snackbarIcon" :color="color" class="mr-2" :size="20" />
        <span>{{ text }}</span>
      </div>
    </UiSnackbar>

    <AuthDialog v-if="isAuthDialogMounted" ref="authDialog" @open-notices="openNoticeDialog" />
    <UserProfileModal
      v-if="isUserProfileMounted"
      v-model="isUserProfileModalOpen"
      @logout="handleLogoutClick"
      @open-notices="openNoticeDialog"
    />

    <UiDialog v-model="isLogoutDialogVisible" :max-width="320" persistent>
      <UiCard rounded="2lg" class="p-2">
        <div class="px-4 pt-3 pb-2 text-h6 font-semibold">确定登出</div>
        <div class="px-4 py-2 text-body-2 text-medium-emphasis">您确定要登出目前的帐号吗？</div>
        <div class="flex items-center justify-end gap-2 px-4 py-2">
          <UiBtn variant="text" text="取消" @click="isLogoutDialogVisible = false" />
          <UiBtn color="primary" variant="tonal" text="确定" @click="confirmLogout" />
        </div>
      </UiCard>
    </UiDialog>

    <ClientUpdateDialog v-if="isTauri" />
    <NoticeDialog v-if="isNoticeDialogMounted" ref="NoticeDialogRef" />
    <SettingsModal
      v-if="IS_TAURI_BUILD && isOfflineSettingsMounted"
      v-model="isOfflineSettingsOpen"
    />

    <UiDialog
      v-if="IS_TAURI_BUILD"
      :model-value="showOfflineSeriesUpdateDialog && !hasMapsUpdate && !isClientUpdateDialogOpen"
      :max-width="400"
      persistent
    >
      <UiCard rounded="xl" class="p-2">
        <div class="flex items-center px-4 pt-3 pb-2 text-h6 font-semibold">
          <UiIcon icon="i-mdi:cloud-refresh-variant" color="warning" class="mr-2" />
          发现离线资料更新
        </div>
        <div class="px-4 py-2 text-body-2 text-medium-emphasis">
          您已离线的 {{ outdatedOfflineSeriesCount }} 个系列有更新，请前往「设定」手动更新。
        </div>
        <div class="flex items-center justify-end gap-2 px-4 py-2">
          <UiBtn variant="text" rounded="lg" @click="dismissOfflineUpdateDialog"> 稍后再说 </UiBtn>
          <UiBtn color="primary" variant="flat" rounded="lg" @click="openOfflineUpdateSettings">
            前往设定
          </UiBtn>
        </div>
      </UiCard>
    </UiDialog>

    <UiDialog
      v-if="IS_TAURI_BUILD && hasMapsUpdate && !isClientUpdateDialogOpen"
      :model-value="true"
      :max-width="400"
      persistent
      :close-on-back="false"
    >
      <UiCard rounded="xl" class="p-2">
        <div class="flex items-center px-4 pt-3 pb-2 text-h6 font-semibold">
          <UiIcon icon="i-mdi:refresh" color="primary" class="mr-2" />
          资料已更新
        </div>
        <div class="px-4 py-2 text-body-2 text-medium-emphasis">
          已下载最新卡表与禁卡表资料，请立即刷新以套用更新。
        </div>
        <div class="flex items-center justify-end gap-2 px-4 py-2">
          <UiBtn color="primary" variant="flat" rounded="lg" @click.once="applyPendingMapsUpdate">
            立即刷新
          </UiBtn>
        </div>
      </UiCard>
    </UiDialog>

    <!-- Global Page Loading Overlay (below floating navbars so users can switch routes) -->
    <Transition name="ui-fade">
      <div
        v-if="isPageLoading"
        data-ui-overlay="loading"
        class="fixed inset-0 z-900 flex items-center justify-center bg-black/45"
      >
        <div
          class="flex flex-col items-center justify-center px-4"
          style="max-width: min(400px, 85vw)"
        >
          <DualULoader
            variant="trace"
            :size="120"
            :finishing="uiStore.isLoadingFinishing"
            @finish-complete="uiStore.completeLoadingFinish"
          />
          <div
            v-if="uiStore.loadingMessage"
            class="text-subtitle-1 sm:text-h6 text-white text-center mt-4 global-loading-message"
          >
            {{ uiStore.loadingMessage }}
          </div>
        </div>
      </div>
    </Transition>

    <!-- Global Blocking Action Loading Overlay (covers entire viewport) -->
    <Teleport to="body">
      <Transition name="ui-fade">
        <div
          v-if="isActionLoading"
          data-ui-overlay="loading"
          class="fixed inset-0 z-2500 flex items-center justify-center bg-black/50"
        >
          <DualULoader variant="swap" :size="88" />
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import {
  ref,
  shallowRef,
  watch,
  computed,
  onMounted,
  onUnmounted,
  onBeforeMount,
  defineAsyncComponent,
} from 'vue'
import { isTauri } from '@/utils/isTauri'
import { IS_TAURI_BUILD } from '@/utils/assetUrl'
import { checkRemoteDataUpdates, useRemoteDataStatus } from '@/utils/remoteData'
import { useTheme } from '@/composables/useTheme'
import { useDisplay } from '@/composables/useDisplay'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useUIStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useNoticeStore } from '@/stores/notice'
import { useSnackbar } from '@/composables/useSnackbar'
import { GAME_TYPE_OPTIONS } from '@/maps/game-types'
import { runIPGeolocation } from '@/utils/ipGeolocation'
import titleDefaultImg from '@/assets/ui/title-default.webp'
import titleMonochrome from '@/assets/ui/title-monochrome.webp'
import HomeIcon from '@/assets/ui/home.svg'
import seriesCardTableIcon from '@/assets/ui/series-card-table.svg'
import deckIcon from '@/assets/ui/deck.svg'
import searchIcon from '@/assets/ui/search.svg'
import toolboxIcon from '@/assets/ui/toolbox.svg'
import deckGalleryIcon from '@/assets/ui/deck-gallery.svg'
import communityIcon from '@/assets/ui/community.svg'
import banListIcon from '@/assets/ui/banlist.svg'
import calendarIcon from '@/assets/ui/calendar.svg'
import apiIcon from '@/assets/ui/api.svg'

const HomeBackground = defineAsyncComponent(() => import('@/components/app/HomeBackground.vue'))
const AuthDialog = defineAsyncComponent(() => import('@/components/app/AuthDialog.vue'))
const UserProfileModal = defineAsyncComponent(() => import('@/components/app/UserProfileModal.vue'))
const NoticeDialog = defineAsyncComponent(() => import('@/components/app/NoticeDialog.vue'))
const ClientUpdateDialog = defineAsyncComponent(
  () => import('@/components/app/ClientUpdateDialog.vue')
)
const SettingsModal = IS_TAURI_BUILD
  ? defineAsyncComponent(() => import('@/components/app/SettingsModal.vue'))
  : null

const authStore = useAuthStore()
const noticeStore = useNoticeStore()
const { userRole } = storeToRefs(authStore)
const { isDark, setTheme } = useTheme()
const uiStore = useUIStore()
const { smAndUp, mdAndUp } = useDisplay()
const { hasMapsUpdate, applyPendingMapsUpdate } = useRemoteDataStatus()
const clientUpdateDialogRef = shallowRef(null)
const isClientUpdateDialogOpen = computed(() => Boolean(clientUpdateDialogRef.value?.value))
const showOfflineSeriesUpdateDialog = ref(false)
const outdatedOfflineSeriesCount = ref(0)
const isOfflineSettingsMounted = ref(false)
const isOfflineSettingsOpen = ref(false)

const OFFLINE_UPDATE_DISMISSED_KEY = 'tcgtoolws_offline_series_update_dismissed'

const dismissOfflineUpdateDialog = () => {
  showOfflineSeriesUpdateDialog.value = false
  try {
    sessionStorage.setItem(OFFLINE_UPDATE_DISMISSED_KEY, 'true')
  } catch {
    // ignore
  }
}

const openOfflineUpdateSettings = () => {
  dismissOfflineUpdateDialog()
  isOfflineSettingsMounted.value = true
  isOfflineSettingsOpen.value = true
}

onBeforeMount(async () => {
  await runIPGeolocation()
})

onMounted(async () => {
  const mainEl = mainRef.value
  mainEl?.addEventListener('scroll', handleMainScroll, { capture: true, passive: true })
  mainEl?.addEventListener('click', handleMainClick, { capture: true, passive: true })
  noticeStore.fetchNotices().then(() => {
    if (noticeStore.hasNew) openNoticeDialog()
  })
  if (authStore.isAuthenticated) {
    try {
      await authStore.refreshSession()
    } catch (e) {
      console.warn('Initial session refresh skipped or failed:', e.message)
    }
  }
  if (isTauri) {
    try {
      const { useClientUpdate } = await import('@/composables/useClientUpdate')
      const clientUpdate = useClientUpdate()
      clientUpdateDialogRef.value = clientUpdate.showClientUpdateDialog
      await clientUpdate.checkClientUpdate()

      if (IS_TAURI_BUILD) {
        await checkRemoteDataUpdates()
        if (
          !hasMapsUpdate.value &&
          !clientUpdate.showClientUpdateDialog.value &&
          sessionStorage.getItem(OFFLINE_UPDATE_DISMISSED_KEY) !== 'true'
        ) {
          const { useOfflineCache } = await import('@/composables/useOfflineCache')
          const { refreshCacheStats, outdatedOfflineCount } = useOfflineCache()
          await refreshCacheStats()
          if (outdatedOfflineCount.value > 0) {
            outdatedOfflineSeriesCount.value = outdatedOfflineCount.value
            showOfflineSeriesUpdateDialog.value = true
          }
        }
      }
    } catch (err) {
      console.warn('Tauri startup update check error:', err)
    }
  }
})

onUnmounted(() => {
  const mainEl = mainRef.value
  mainEl?.removeEventListener('scroll', handleMainScroll, { capture: true })
  mainEl?.removeEventListener('click', handleMainClick, { capture: true })
  scrollResizeObserver.disconnect()
  removeAfterEach()
})

const titleImgStyle = computed(() => ({
  maxWidth: mdAndUp.value ? '110px' : '85px',
  height: 'auto',
  display: 'block',
  filter: !isHomeRoute.value && isDark.value ? 'invert(1)' : undefined,
}))

const accountIconClass = computed(() => {
  const role = userRole.value
  if (role === 1) {
    return isDark.value ? 'premium-user-icon-dark' : 'premium-user-icon-light'
  }
  if (role === 2 || role === 4) {
    return isDark.value ? 'developer-user-icon-dark' : 'developer-user-icon-light'
  }
  return 'text-blue-grey-lighten-2'
})

const authDialog = ref(null)
const NoticeDialogRef = ref(null)
const { show, text, color, triggerSnackbar } = useSnackbar()
const snackbarIcon = computed(() => {
  switch (color.value) {
    case 'success':
      return 'i-mdi:check-circle'
    case 'error':
      return 'i-mdi:alert-circle'
    case 'warning':
      return 'i-mdi:alert'
    case 'info':
    default:
      return 'i-mdi:information'
  }
})

const route = useRoute()
const isUserProfileMounted = ref(false)
const isUserProfileModalOpen = ref(false)
const isAuthDialogMounted = ref(false)
const isNoticeDialogMounted = ref(false)
let pendingAuthOpen = false

const openUserProfile = () => {
  isUserProfileMounted.value = true
  isUserProfileModalOpen.value = true
}

const openNoticeDialog = () => {
  if (NoticeDialogRef.value) {
    NoticeDialogRef.value.open()
  } else {
    isNoticeDialogMounted.value = true
  }
}

// Open async AuthDialog as soon as its chunk mounts if user triggered login
watch(authDialog, (instance) => {
  if (instance && pendingAuthOpen) {
    pendingAuthOpen = false
    instance.open()
  }
})

// Open async NoticeDialog once its lazy chunk finishes mounting
watch(
  NoticeDialogRef,
  (instance) => {
    instance?.open()
  },
  { once: true }
)

const isHomeRoute = computed(() => route.name === 'Home')
const mainRef = ref(null)
const isBottomNavHidden = ref(false)
const isMobileToolboxOpen = ref(false)
let lastScrollTarget = null
let lastScrollTop = 0

const mainStyle = computed(() => ({
  paddingTop: smAndUp.value ? '50px' : '0px',
  paddingBottom: '0px',
}))

const OVERLAY_SELECTOR =
  '.bottom-sheet-overlay, [data-ui-overlay], .v-navigation-drawer, .v-overlay, .splash-overlay, [role="dialog"]'
const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, label, [role="button"], [role="tab"], [contenteditable="true"], .ui-btn, .ui-chip, .ui-list-item, .v-btn, .v-field, .v-chip, .v-list-item, .v-card--link, .cursor-pointer'

const setBottomNavHidden = (hidden, watchOverflow = false) => {
  if (isBottomNavHidden.value === hidden) return
  isBottomNavHidden.value = hidden
  scrollResizeObserver.disconnect()
  if (hidden && watchOverflow && lastScrollTarget?.isConnected) {
    scrollResizeObserver.observe(lastScrollTarget)
    for (const child of lastScrollTarget.children) {
      scrollResizeObserver.observe(child)
    }
  }
}

const scrollResizeObserver = new ResizeObserver(() => {
  if (!isBottomNavHidden.value) return
  if (
    !lastScrollTarget?.isConnected ||
    lastScrollTarget.scrollHeight - lastScrollTarget.clientHeight <= 60
  ) {
    setBottomNavHidden(false)
  }
})

const handleMainScroll = (e) => {
  if (smAndUp.value || isMobileToolboxOpen.value) return
  const target = e.target
  if (!(target instanceof HTMLElement)) return
  if (target.closest(OVERLAY_SELECTOR)) return

  const maxScroll = target.scrollHeight - target.clientHeight
  if (maxScroll <= 0 && target.scrollWidth > target.clientWidth) return

  if (maxScroll <= 60) {
    setBottomNavHidden(false)
    return
  }

  const top = target.scrollTop
  if (target !== lastScrollTarget) {
    lastScrollTarget = target
    lastScrollTop = 0
  }

  if (top <= 40) {
    setBottomNavHidden(false)
    lastScrollTop = Math.max(0, top)
    return
  }
  if (top >= maxScroll - 2) return

  const delta = top - lastScrollTop
  if (Math.abs(delta) > 12) {
    setBottomNavHidden(delta > 0, delta > 0)
    lastScrollTop = top
  }
}

const handleMainClick = (e) => {
  if (smAndUp.value || isMobileToolboxOpen.value) return
  const target = e.target
  if (!(target instanceof HTMLElement)) return
  if (target.closest(OVERLAY_SELECTOR) || target.closest(INTERACTIVE_SELECTOR)) return
  setBottomNavHidden(!isBottomNavHidden.value)
}

const routeGameColor = computed(() => {
  const game = route.params.game
  if (!game) return undefined
  return GAME_TYPE_OPTIONS.find((opt) => opt.value === game)?.color
})

const titleImg = computed(() => (isHomeRoute.value ? titleMonochrome : titleDefaultImg))
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)
const showDefaultBg = computed(() => !isHomeRoute.value && !hasBackgroundImage.value)
const isPageLoading = computed(() => uiStore.isLoading && uiStore.loadingMode === 'page')
const isActionLoading = computed(() => uiStore.isLoading && uiStore.loadingMode === 'action')

const desktopOpenedGroups = ref([])
const mobileOpenedGroups = ref([])

const handleLogin = () => {
  if (authDialog.value) {
    authDialog.value.open()
  } else {
    pendingAuthOpen = true
    isAuthDialogMounted.value = true
  }
}

const isLogoutDialogVisible = ref(false)
const handleLogoutClick = () => {
  isLogoutDialogVisible.value = true
}

const confirmLogout = () => {
  authStore.logout()
  triggerSnackbar('您已成功登出。')
  isLogoutDialogVisible.value = false
  isUserProfileModalOpen.value = false
}

const OFFLINE_DISABLED_NAV = new Set(['DecksGallery', 'OpenApi', 'Releases', 'GlobalSearch'])

const isNavItemDisabled = (item) =>
  (item.requiresAuth && !authStore.isAuthenticated) ||
  (OFFLINE_DISABLED_NAV.has(item.name) && !authStore.isOnline)

const navItems = [
  { text: '首页', name: 'Home', requiresAuth: false, icon: HomeIcon },
  {
    text: '系列卡表',
    name: 'SeriesCardTable',
    requiresAuth: false,
    icon: seriesCardTableIcon,
    group: 'series',
  },
  { text: '我的卡组', name: 'Decks', requiresAuth: false, icon: deckIcon, group: 'decks' },
  {
    text: '卡组广场',
    name: 'DecksGallery',
    requiresAuth: false,
    icon: deckGalleryIcon,
    group: 'gallery',
  },
]

const toolboxItems = [
  {
    text: '发售时间',
    name: 'Releases',
    icon: calendarIcon,
    requiresAuth: false,
    group: 'toolbox',
  },
  {
    text: '限制卡表',
    name: 'BanList',
    icon: banListIcon,
    requiresAuth: false,
    group: 'toolbox',
  },
  {
    text: '玩家社群',
    name: 'Community',
    icon: communityIcon,
    requiresAuth: false,
    group: 'toolbox',
  },
  ...(!IS_TAURI_BUILD && !isTauri
    ? [
        {
          text: '开发平台',
          name: 'OpenApi',
          icon: apiIcon,
          requiresAuth: true,
          group: 'toolbox',
        },
      ]
    : []),
  {
    text: '卡片搜索',
    name: 'GlobalSearch',
    icon: searchIcon,
    group: 'toolbox',
  },
]

const appStyle = computed(() => {
  if (isHomeRoute.value) {
    return {
      '--bg-image': 'none',
    }
  }

  const bg = uiStore.backgroundImage
  if (bg && bg.src) {
    return {
      '--bg-image': `url(${bg.src})`,
      '--bg-size': bg.size || 'cover',
      '--bg-blur': `${bg.blur || 0}px`,
      '--bg-mask-color': `rgba(0, 0, 0, ${bg.maskOpacity ?? 0})`,
    }
  }
  return {
    '--bg-image': 'none',
  }
})

const router = useRouter()
const removeAfterEach = router.afterEach(() => {
  setBottomNavHidden(false)
  isMobileToolboxOpen.value = false
  lastScrollTarget = null
  lastScrollTop = 0
})
const goToHome = () => {
  router.push({ name: 'Home' })
}

const transitionName = ref('slide-y-in')
// Update route transition animation when navigating to/from Home
watch(
  () => route.name,
  (toName) => {
    if (toName === 'Home') {
      transitionName.value = 'slide-y-out-only'
    } else {
      transitionName.value = 'slide-y-in'
    }
  },
  { immediate: true }
)

// Sync theme and root canvas background color for iOS PWA safe-area consistency
watch(
  [() => uiStore.theme, isHomeRoute],
  ([newTheme, onHome]) => {
    setTheme(newTheme)
    document.documentElement.style.backgroundColor = onHome
      ? '#232323'
      : newTheme === 'dark'
        ? '#1c1d25'
        : '#e7e7e7'
  },
  { immediate: true }
)
</script>

<style>
#app {
  position: relative;
  isolation: isolate;
  --v-layout-top: 50px !important;
  --ui-layout-top: 50px;
}

#app::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: -1;
  background-image: linear-gradient(var(--bg-mask-color), var(--bg-mask-color)), var(--bg-image);
  background-size: var(--bg-size);
  background-position: center;
  background-repeat: no-repeat;
  background-attachment: fixed;
  filter: blur(var(--bg-blur));
  transition: filter 0.3s ease;
}

.app-main {
  height: 100%;
  box-sizing: border-box;
  overflow-y: auto;
}

/* Image fade-in animation on route enter */
.slide-y-in-enter-active .series-card .card-img-box {
  transition:
    transform 0.35s cubic-bezier(0.4, 0, 0.2, 1) 0.1s,
    opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1) 0.1s !important;
}
.slide-y-in-enter-from .series-card .card-img-box {
  transform: scale(0.95);
  opacity: 0;
}

.slide-y-in-enter-active {
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-y-in-enter-from {
  transform: translateY(-20px);
}

.slide-y-in-leave-active {
  transition: all 0.2s cubic-bezier(0.4, 0, 1, 1);
}

.slide-y-in-leave-to {
  transform: translateY(-20px);
  opacity: 0;
}

.slide-y-out-only-leave-active {
  transition: all 0.2s cubic-bezier(0.4, 0, 1, 1);
}

.slide-y-out-only-leave-to {
  transform: translateY(-20px);
  opacity: 0;
}

/* 設定給效果小圖標用的樣式 */
.inline-icon {
  height: 1rem;
  vertical-align: -0.15rem;
}

.global-loading-message {
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.55);
}
</style>

<style scoped>
/* Floating App Bar Styles */
.floating-bar {
  margin: 12px 16px;
  border-radius: 9999px;
  overflow: hidden;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.floating-bar.main-bar {
  left: 0;
  width: calc(100% - 32px - 60px - 20px);
}

.floating-bar.sub-bar {
  right: 0;
  width: 60px;
}

/* Responsive compact layout for narrow screens (600px - 719px) */
@media (min-width: 600px) and (max-width: 719.98px) {
  .floating-bar.main-bar {
    padding-left: 8px;
  }

  .floating-bar-title {
    min-width: 80px;
    max-width: 90px;
  }

  .floating-bar.main-bar .nav-btn-compact {
    padding: 0 6px;
    font-size: 0.75rem;
    margin-right: 2px;
  }

  .floating-bar.main-bar .nav-btn-compact:last-child {
    margin-right: 0;
  }

  .floating-bar.main-bar .nav-btn-icon {
    width: 18px !important;
    height: 18px !important;
    font-size: 18px !important;
  }
}

/* Tablet / iPad portrait screens (720px - 959px) */
@media (min-width: 720px) and (max-width: 959.98px) {
  .floating-bar.main-bar {
    padding-left: 16px;
  }

  .floating-bar-title {
    min-width: 90px;
    max-width: 110px;
  }

  .floating-bar.main-bar .nav-btn-compact {
    padding: 0 12px;
    font-size: 0.875rem;
    margin-right: 6px;
  }

  .floating-bar.main-bar .nav-btn-compact:last-child {
    margin-right: 0;
  }

  .floating-bar.main-bar .nav-btn-icon {
    width: 22px !important;
    height: 22px !important;
    font-size: 22px !important;
  }
}

/* Mobile Floating Bottom Dock */
.floating-bottom-dock {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 20px;
  z-index: 1002;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 0 16px;
  pointer-events: none;
  transition:
    transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.floating-bottom-dock--hidden {
  transform: translateY(calc(100% + 28px));
  opacity: 0;
}

.floating-bottom-pill,
.floating-bottom-action {
  padding: 4px;
  pointer-events: auto;
  overflow: hidden;
}

.floating-bottom-dock--home .floating-bottom-pill,
.floating-bottom-dock--home .floating-bottom-action {
  border-color: rgba(255, 255, 255, 0.12);
}

.floating-bottom-dock--hidden .floating-bottom-pill,
.floating-bottom-dock--hidden .floating-bottom-action {
  pointer-events: none;
}

.floating-bottom-pill {
  gap: 4px;
  min-width: 0;
}

.floating-bottom-pill .floating-bottom-nav-btn {
  width: clamp(48px, 15.5vw, 64px);
  min-width: 0;
  padding: 0;
}

.home-route-btn {
  background-color: transparent !important;
}

/* Premium User (Role 1) - Light Theme */
.premium-user-icon-light :deep(.account-icon) {
  background: var(--golden-gradirnt-light);
  background-size: 200% 100%;
  animation: gradient-loop 3s linear infinite;
}

/* Premium User (Role 1) - Dark Theme */
.premium-user-icon-dark :deep(.account-icon) {
  background: var(--golden-gradirnt-dark);
  background-size: 200% 100%;
  animation: gradient-loop 3s linear infinite;
}

/* Developer User (Role 2) - Light Theme */
.developer-user-icon-light :deep(.account-icon) {
  background: var(--rainbow-gradirnt-light);
  background-size: 200% 100%;
  animation: gradient-loop 3s linear infinite;
}

/* Developer User (Role 2) - Dark Theme */
.developer-user-icon-dark :deep(.account-icon) {
  background: var(--rainbow-gradirnt-dark);
  background-size: 200% 100%;
  animation: gradient-loop 3s linear infinite;
}
</style>
