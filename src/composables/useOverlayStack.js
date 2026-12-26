import { ref } from 'vue'

/**
 * Shared overlay stack manager for UiDialog, UiBottomSheet, and UiDrawer.
 * Handles:
 * 1. Monotonic z-index stacking (starting at 2000, step 10)
 * 2. Single global Escape key listener (closes topmost non-persistent overlay)
 * 3. Reference-counted body scroll lock with scrollbar compensation
 * 4. Hardware/browser Back button dismissal (`closeOnBack`) via Vue Router guard
 */

const BASE_Z_INDEX = 2000
const Z_STEP = 10

const stack = []
let seq = 0
let scrollLockCount = 0
let savedBodyOverflow = ''
let savedBodyPaddingRight = ''
let globalListenersBound = false
let isRouterBound = false

const lockScroll = () => {
  if (typeof document === 'undefined') return
  if (scrollLockCount === 0) {
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    savedBodyOverflow = document.body.style.overflow
    savedBodyPaddingRight = document.body.style.paddingRight
    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }
  }
  scrollLockCount++
}

const unlockScroll = () => {
  if (typeof document === 'undefined' || scrollLockCount === 0) return
  scrollLockCount--
  if (scrollLockCount === 0) {
    document.body.style.overflow = savedBodyOverflow
    document.body.style.paddingRight = savedBodyPaddingRight
  }
}

const onKeyDown = (event) => {
  if (event.key !== 'Escape' || stack.length === 0) return
  const top = stack[stack.length - 1]
  if (top && !top.persistent) {
    event.stopPropagation()
    top.close()
  }
}

const ensureGlobalListeners = () => {
  if (globalListenersBound || typeof window === 'undefined') return
  globalListenersBound = true
  window.addEventListener('keydown', onKeyDown)
}

/**
 * Bind Vue Router to dismiss `closeOnBack` overlays on browser/hardware Back navigation.
 * Register before route guards so dismissing an overlay short-circuits navigation side effects.
 * @param {import('vue-router').Router} router
 */
export const initOverlayBackHandler = (router) => {
  if (isRouterBound || !router) return
  isRouterBound = true

  let isBackPopNavigation = false

  router.options.history.listen((_to, _from, info) => {
    if (info.type === 'pop' && info.direction === 'back') {
      isBackPopNavigation = true
    }
  })

  router.beforeEach(() => {
    if (!isBackPopNavigation) return
    isBackPopNavigation = false

    for (let i = stack.length - 1; i >= 0; i--) {
      const entry = stack[i]
      if (entry.closeOnBack) {
        entry.close()
        return false
      }
    }
  })

  router.afterEach(() => {
    isBackPopNavigation = false
  })
}

/**
 * Register an active overlay on the stack.
 * @param {object} options
 * @param {() => void} options.close Callback to close the overlay
 * @param {boolean} [options.persistent=false] Block Escape dismissal
 * @param {boolean} [options.closeOnBack=true] Close on hardware/browser Back press
 * @param {boolean} [options.lockBodyScroll=true] Lock body scroll while open
 * @returns {{ id: number, zIndex: import('vue').Ref<number>, unregister: () => void }}
 */
export const registerOverlay = ({
  close,
  persistent = false,
  closeOnBack = true,
  lockBodyScroll = true,
}) => {
  ensureGlobalListeners()

  const id = ++seq
  const zIndex = ref(BASE_Z_INDEX + stack.length * Z_STEP)
  const entry = {
    id,
    close,
    persistent,
    closeOnBack,
    lockBodyScroll,
    active: true,
  }

  stack.push(entry)
  if (lockBodyScroll) lockScroll()

  const unregister = () => {
    if (!entry.active) return
    entry.active = false

    const idx = stack.indexOf(entry)
    if (idx !== -1) stack.splice(idx, 1)

    if (entry.lockBodyScroll) unlockScroll()
  }

  return { id, zIndex, unregister }
}
