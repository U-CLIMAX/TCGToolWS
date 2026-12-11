import { computed, ref, shallowRef } from 'vue'
import { isTauri } from '@/utils/isTauri'

const deferredPrompt = shallowRef(null)
const isInstalled = ref(false)
const isInstalling = ref(false)
let isInitialized = false

const IN_APP_RE = /MicroMessenger|QQ\//i

const detectStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.navigator.standalone === true)

const detectPwaPlatform = () => {
  if (typeof navigator === 'undefined') {
    return { guideMode: 'manual', isIpad: false }
  }

  const ua = navigator.userAgent || ''
  if (IN_APP_RE.test(ua)) {
    return { guideMode: 'in-app', isIpad: false }
  }

  const isIpad =
    /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (isIpad || /iPhone|iPod/i.test(ua)) {
    return { guideMode: 'ios', isIpad }
  }

  if (/Macintosh/i.test(ua) && /Safari/i.test(ua) && !/Chrome/i.test(ua)) {
    return { guideMode: 'mac-safari', isIpad: false }
  }

  return { guideMode: 'manual', isIpad: false }
}

const detectNativeInstallSupport = () =>
  typeof window !== 'undefined' &&
  typeof navigator !== 'undefined' &&
  typeof document !== 'undefined' &&
  window.isSecureContext &&
  typeof navigator.install === 'function' &&
  Boolean(document.querySelector('link[rel="manifest"]'))

export const initPwaInstallListener = () => {
  if (isInitialized || typeof window === 'undefined' || isTauri) return
  isInitialized = true

  isInstalled.value = detectStandalone()

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt.value = event
  })

  window.addEventListener('appinstalled', () => {
    isInstalled.value = true
    deferredPrompt.value = null
  })

  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', (event) => {
    if (event.matches) {
      isInstalled.value = true
      deferredPrompt.value = null
    }
  })
}

export const usePwaInstall = () => {
  const platform = detectPwaPlatform()
  const supportsNavigatorInstall =
    !isTauri && platform.guideMode === 'manual' && detectNativeInstallSupport()

  const canOneClickInstall = computed(
    () =>
      !isTauri &&
      !isInstalled.value &&
      platform.guideMode === 'manual' &&
      (supportsNavigatorInstall || Boolean(deferredPrompt.value))
  )

  const promptInstall = async () => {
    if (isInstalled.value) return 'installed'
    if (platform.guideMode !== 'manual') return 'guide'

    if (supportsNavigatorInstall) {
      isInstalling.value = true
      try {
        await navigator.install()
        isInstalled.value = true
        deferredPrompt.value = null
        return 'installed'
      } catch (err) {
        if (err?.name === 'AbortError') return 'dismissed'
        if (!deferredPrompt.value) return 'guide'
      } finally {
        isInstalling.value = false
      }
    }

    const promptEvent = deferredPrompt.value
    if (!promptEvent) return 'guide'

    // BeforeInstallPromptEvent.prompt() can only be invoked once per instance
    deferredPrompt.value = null
    isInstalling.value = true
    try {
      const result = await promptEvent.prompt()
      if (result?.outcome === 'accepted') {
        isInstalled.value = true
        return 'installed'
      }
      return 'dismissed'
    } catch {
      return 'guide'
    } finally {
      isInstalling.value = false
    }
  }

  return {
    isInstalled,
    isInstalling,
    canOneClickInstall,
    platform,
    promptInstall,
  }
}
