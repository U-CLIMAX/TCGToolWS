import { computed, ref } from 'vue'

/**
 * Singleton responsive display composable matching exact Vuetify 3 breakpoints:
 * sm: 600, md: 960, lg: 1280, xl: 1920, xxl: 2560
 * Uses window.matchMedia listeners + a single rAF-throttled resize listener for width/height.
 */
const BREAKPOINTS = {
  sm: 600,
  md: 960,
  lg: 1280,
  xl: 1920,
  xxl: 2560,
}

const isBrowser = typeof window !== 'undefined'

const width = ref(isBrowser ? window.innerWidth : 1280)
const height = ref(isBrowser ? window.innerHeight : 800)

const smAndUp = ref(isBrowser ? window.innerWidth >= BREAKPOINTS.sm : true)
const mdAndUp = ref(isBrowser ? window.innerWidth >= BREAKPOINTS.md : true)
const lgAndUp = ref(isBrowser ? window.innerWidth >= BREAKPOINTS.lg : true)
const xlAndUp = ref(isBrowser ? window.innerWidth >= BREAKPOINTS.xl : false)
const xxl = ref(isBrowser ? window.innerWidth >= BREAKPOINTS.xxl : false)

let initialized = false

const initListeners = () => {
  if (!isBrowser || initialized) return
  initialized = true

  const bindMedia = (minPx, targetRef) => {
    const mq = window.matchMedia(`(min-width: ${minPx}px)`)
    targetRef.value = mq.matches
    const onChange = (e) => {
      targetRef.value = e.matches
    }
    mq.addEventListener('change', onChange)
  }

  bindMedia(BREAKPOINTS.sm, smAndUp)
  bindMedia(BREAKPOINTS.md, mdAndUp)
  bindMedia(BREAKPOINTS.lg, lgAndUp)
  bindMedia(BREAKPOINTS.xl, xlAndUp)
  bindMedia(BREAKPOINTS.xxl, xxl)

  let rafId = 0
  const onResize = () => {
    if (rafId) return
    rafId = requestAnimationFrame(() => {
      rafId = 0
      width.value = window.innerWidth
      height.value = window.innerHeight
    })
  }
  window.addEventListener('resize', onResize, { passive: true })
}

const xs = computed(() => !smAndUp.value)
const sm = computed(() => smAndUp.value && !mdAndUp.value)
const md = computed(() => mdAndUp.value && !lgAndUp.value)
const lg = computed(() => lgAndUp.value && !xlAndUp.value)
const xl = computed(() => xlAndUp.value && !xxl.value)

const smAndDown = computed(() => !mdAndUp.value)
const mdAndDown = computed(() => !lgAndUp.value)
const lgAndDown = computed(() => !xlAndUp.value)
const xlAndDown = computed(() => !xxl.value)
const mobile = computed(() => !lgAndUp.value)

const name = computed(() => {
  if (xs.value) return 'xs'
  if (sm.value) return 'sm'
  if (md.value) return 'md'
  if (lg.value) return 'lg'
  if (xl.value) return 'xl'
  return 'xxl'
})

export const useDisplay = () => {
  initListeners()
  return {
    xs,
    sm,
    md,
    lg,
    xl,
    xxl,
    smAndUp,
    mdAndUp,
    lgAndUp,
    xlAndUp,
    smAndDown,
    mdAndDown,
    lgAndDown,
    xlAndDown,
    mobile,
    width,
    height,
    name,
  }
}
