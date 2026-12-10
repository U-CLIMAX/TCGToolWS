import { ref, shallowRef, computed } from 'vue'
import { defineStore } from 'pinia'
import localforage from 'localforage'
import { debounceRef } from '@/composables/useDebounceRef'

const backgroundStore = localforage.createInstance({
  name: 'ui-background',
})

const BACKGROUND_IMAGE_KEY = 'background-image'

export const useUIStore = defineStore(
  'ui',
  () => {
    // --- State ---
    const version = ref(1)
    const theme = ref('dark')
    const country = ref(null)
    const imageSource = ref('remote') // 'remote' | 'local'
    const isFilterOpen = ref(false)
    const isCardDeckOpen = ref(false)
    const cardClickMode = ref('none')
    const isLoading = ref(false)
    const isLoadingFinishing = ref(false)
    const loadingMode = ref('action') // 'page' | 'action'
    const loadingMessage = ref('')

    const SHOW_DELAY_MS = { page: 180, action: 120 }
    const ACTION_MIN_DURATION_MS = 400
    const FINISH_FALLBACK_MS = 1200
    let showTimer = null
    let hideTimer = null
    let visibleSince = 0
    let pendingMode = null
    const isTableModeActive = ref(false)
    const performanceThreshold = ref(600)
    const isPerformanceMode = shallowRef({
      sideBarAnimSimp: false,
      infScrollResetOpti: false,
    })
    const renderedCardsCount = ref(0)
    const useAdaptiveColor = ref(true)
    const showStatsDashboard = ref(true)
    const showCardPrices = ref(true)
    const customKeywords = ref([])
    const backgroundImage = shallowRef(null)
    const floatingTogglePosition = shallowRef(null)

    // State for SeriesCardTableView
    const seriesSearchTerm = debounceRef('', 300)
    const seriesSortBy = ref('date') // 'date' or 'name'
    const seriesSortAscending = ref(false)
    const selectedGameType = ref('ws')

    // --- Computed ---

    /**
     * Computed properties for menu configuration based on background state
     */
    const menuProps = computed(() => {
      const classes = ['themed-scrollbar', 'scrollbar-gutter-auto', 'rounded-xl']
      if (backgroundImage.value) {
        classes.unshift('glass-menu')
      }
      return { contentClass: classes.join(' '), offset: 3 }
    })

    // --- Actions ---

    /**
     * Restores background image from persistent storage
     */
    const restoreBackgroundImage = async () => {
      const storedImage = await backgroundStore.getItem(BACKGROUND_IMAGE_KEY)
      if (storedImage) {
        backgroundImage.value = storedImage
      }
    }

    const clearLoadingTimers = () => {
      clearTimeout(showTimer)
      clearTimeout(hideTimer)
      showTimer = null
      hideTimer = null
    }

    const activateLoading = (mode) => {
      showTimer = null
      loadingMode.value = mode
      isLoading.value = true
      visibleSince = Date.now()
      pendingMode = null
    }

    const scheduleHide = (delay) => {
      clearTimeout(hideTimer)
      hideTimer = setTimeout(resetLoadingState, delay)
    }

    const resetLoadingState = () => {
      clearLoadingTimers()
      isLoading.value = false
      isLoadingFinishing.value = false
      loadingMode.value = 'action'
      loadingMessage.value = ''
      visibleSince = 0
      pendingMode = null
    }

    /**
     * Sets the global loading state with anti-flash show delay & minimum visible duration
     * @param {boolean} status
     * @param {object} [options]
     * @param {'page' | 'action'} [options.mode='action']
     * @param {string} [options.message='']
     * @param {boolean} [options.immediate=false]
     */
    const setLoading = (status, options = {}) => {
      if (status) {
        const mode = options.mode ?? 'action'
        const message = options.message ?? ''

        clearTimeout(hideTimer)
        hideTimer = null

        if (isLoading.value) {
          isLoadingFinishing.value = false
          loadingMode.value = mode
          loadingMessage.value = message
          pendingMode = null
          return
        }

        if (showTimer) {
          if (mode === 'action' || pendingMode === mode) {
            pendingMode = mode
            loadingMessage.value = message
          }
          return
        }

        pendingMode = mode
        loadingMessage.value = message
        const delay = options.immediate ? 0 : SHOW_DELAY_MS[mode]
        if (delay <= 0) {
          activateLoading(mode)
        } else {
          showTimer = setTimeout(() => activateLoading(pendingMode ?? mode), delay)
        }
        return
      }

      const targetMode = options.mode
      if (showTimer) {
        if (!targetMode || pendingMode === targetMode) resetLoadingState()
        return
      }
      if (!isLoading.value || (targetMode && loadingMode.value !== targetMode)) return
      if (options.immediate) {
        resetLoadingState()
        return
      }

      // Page mode (04 trace): accelerate the current animation cycle to completion before fading out
      if (loadingMode.value === 'page') {
        if (isLoadingFinishing.value) return
        isLoadingFinishing.value = true
        scheduleHide(FINISH_FALLBACK_MS)
        return
      }

      const remaining = ACTION_MIN_DURATION_MS - (Date.now() - visibleSince)
      if (remaining <= 0) resetLoadingState()
      else scheduleHide(remaining)
    }

    /**
     * Completes a pending page-loading finish once the Dual-U trace cycle reaches 100%
     */
    const completeLoadingFinish = () => {
      if (!isLoadingFinishing.value) return
      resetLoadingState()
    }

    /**
     * Clears global loading immediately if currently in page-loading mode (used on route navigation)
     */
    const clearPageLoading = () => {
      setLoading(false, { mode: 'page', immediate: true })
    }

    /**
     * Updates the count of rendered cards (for performance monitoring)
     * @param {number} count
     */
    const setRenderedCardsCount = (count) => {
      renderedCardsCount.value = count
    }

    /**
     * Updates performance optimization flags
     * @param {object} updates
     */
    const setPerformanceMode = (updates) => {
      if (typeof updates === 'object' && updates !== null) {
        isPerformanceMode.value = { ...isPerformanceMode.value, ...updates }
      } else {
        console.warn('setPerformanceMode expects an object with performance flags.')
      }
    }

    /**
     * Sets a new background image from a canvas element
     * @param {object} options
     * @param {HTMLCanvasElement} options.canvas
     */
    const setBackgroundImage = ({ canvas }) => {
      if (!canvas) return
      let dataURL = canvas.toDataURL('image/webp', 0.9)

      const sizeInBytes = dataURL.length * 0.75
      const sizeInMB = sizeInBytes / (1024 * 1024)

      if (sizeInMB > 2) {
        dataURL = canvas.toDataURL('image/webp', 0.6)
      }

      const newImage = {
        src: dataURL,
        width: canvas.width,
        height: canvas.height,
        maskOpacity: 0.3,
        blur: 0,
        size: 'cover',
      }
      backgroundImage.value = newImage
      backgroundStore.setItem(BACKGROUND_IMAGE_KEY, newImage)
    }

    /**
     * Updates properties of the current background image
     * @param {object} updates
     */
    const updateBackgroundImage = (updates) => {
      if (!backgroundImage.value) return
      const updatedImage = { ...backgroundImage.value, ...updates }
      backgroundImage.value = updatedImage
      backgroundStore.setItem(BACKGROUND_IMAGE_KEY, updatedImage)
    }

    /**
     * Clears the background image from state and storage
     */
    const clearBackgroundImage = () => {
      backgroundImage.value = null
      backgroundStore.removeItem(BACKGROUND_IMAGE_KEY)
    }

    /**
     * Adds a custom search keyword to history
     * @param {string} keyword
     */
    const addCustomKeyword = (keyword) => {
      if (keyword && !customKeywords.value.includes(keyword)) {
        customKeywords.value.unshift(keyword)
      }
    }

    /**
     * Removes a custom search keyword from history
     * @param {string} keyword
     */
    const removeCustomKeyword = (keyword) => {
      const index = customKeywords.value.indexOf(keyword)
      if (index > -1) {
        customKeywords.value.splice(index, 1)
      }
    }

    return {
      version,
      theme,
      country,
      imageSource,
      isFilterOpen,
      isCardDeckOpen,
      cardClickMode,
      isLoading,
      isLoadingFinishing,
      loadingMode,
      loadingMessage,
      setLoading,
      completeLoadingFinish,
      clearPageLoading,
      isTableModeActive,
      performanceThreshold,
      isPerformanceMode,
      setPerformanceMode,
      renderedCardsCount,
      setRenderedCardsCount,
      useAdaptiveColor,
      showStatsDashboard,
      showCardPrices,
      customKeywords,
      addCustomKeyword,
      removeCustomKeyword,
      seriesSearchTerm,
      seriesSortBy,
      seriesSortAscending,
      selectedGameType,
      floatingTogglePosition,
      backgroundImage,
      setBackgroundImage,
      updateBackgroundImage,
      clearBackgroundImage,
      restoreBackgroundImage,
      menuProps,
    }
  },
  {
    persist: {
      storage: localStorage,
      omit: [
        'seriesSearchTerm',
        'backgroundImage',
        'isLoading',
        'isLoadingFinishing',
        'loadingMode',
        'loadingMessage',
      ],
    },
  }
)
