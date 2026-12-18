import { defineStore } from 'pinia'
import { ref, computed, nextTick, shallowRef } from 'vue'
import { useCardFiltering } from '@/composables/useCardFiltering.js'
import { decompressBrotliBytesInWorker } from '@/utils/brotliClient.js'
import { resolveDataUrl, resolveDataBasePath } from '@/utils/assetUrl.js'

const dbName = 'CardDataDB'
const storeName = 'cardStore'
const MAX_DISPLAY_RESULTS = 1000

export const useGlobalSearchStore = defineStore('globalSearch', () => {
  // --- State ---
  const isReady = ref(false)
  const isInitialSetup = ref(false)
  const isLoading = ref(false)
  const error = ref(null)
  const currentGame = ref('ws')
  let currentInitToken = 0

  // --- Filter Options ---
  const productNames = shallowRef([])
  const traits = shallowRef([])
  const rarities = shallowRef([])
  const souls = shallowRef([])
  const levels = shallowRef([])
  const costs = shallowRef([])
  const powers = shallowRef([])

  // Use the composable for filtering logic
  const {
    keyword,
    searchMode,
    searchTargets,
    selectedCardTypes,
    selectedColors,
    selectedProductName,
    selectedTraits,
    selectedLevels,
    selectedCosts,
    selectedRarities,
    showUniqueCards,
    selectedPowers,
    powerRange,
    showTriggerSoul,
    selectedSoul,
    resetFilters,
    filteredCards,
    totalMatchedCount,
    hasActiveFilters,
    initializeWorkerFromGlobalSource,
    terminateWorker,
  } = useCardFiltering({ requireActiveFilter: true, maxResults: MAX_DISPLAY_RESULTS })

  // --- Results ---
  const searchCountDetails = computed(() => ({
    isCountOverThreshold: totalMatchedCount.value > MAX_DISPLAY_RESULTS,
    actualResultCount: totalMatchedCount.value,
  }))

  // --- Data Loading Logic ---

  /**
   * Applies worker-returned filter metadata to store state
   * @param {{ cardCount: number, productNames: Array, filterOptions: Object }} meta
   * @param {string} source
   */
  const applyLoadedMetadata = (meta, source) => {
    if (!meta) return
    productNames.value = meta.productNames || []
    traits.value = meta.filterOptions?.traits || []
    rarities.value = meta.filterOptions?.rarities || []
    souls.value = meta.filterOptions?.souls || []
    levels.value = meta.filterOptions?.levels || []
    costs.value = meta.filterOptions?.costs || []
    powers.value = meta.filterOptions?.powers || []
    resetFilters()
    console.log(`✅ Successfully loaded ${meta.cardCount} cards from ${source}`)
  }

  /**
   * Fetches card data from remote server and initializes + caches it inside the worker
   * @param {Object} manifest
   * @param {string} targetGame
   * @param {number} initToken
   * @returns {Promise<boolean>}
   */
  const fetchAndStoreData = async (manifest, targetGame, initToken) => {
    error.value = null
    try {
      const { version, chunked, chunks, fileName, indexFiles } = manifest
      const targetFiles = chunked ? chunks : [fileName]
      if (chunked) {
        console.log(`📥 Streaming ${chunks.length} chunks...`)
      }

      const rawBytes = await decompressBrotliBytesInWorker(targetFiles, {
        basePath: resolveDataBasePath(''),
      })
      if (initToken !== currentInitToken) return false

      const meta = await initializeWorkerFromGlobalSource(
        {
          type: 'rawBytes',
          bytes: rawBytes,
          dbName,
          storeName,
          cacheKey: `card-data-${targetGame}`,
        },
        {
          game: targetGame,
          version,
          indexFiles,
        }
      )
      if (!meta || initToken !== currentInitToken) return false

      applyLoadedMetadata(meta, 'remote server')

      localStorage.setItem(`global_search_index_version_${targetGame}`, version)
      console.log(`📌 Version updated: ${version}`)
      return true
    } catch (e) {
      if (initToken !== currentInitToken) return false
      console.error('❌ Error loading or saving card data:', e)
      error.value = e
      throw e
    }
  }

  /**
   * Loads cached card data directly inside the worker from IndexedDB
   * @param {String} version
   * @param {Object} indexFiles
   * @param {string} targetGame
   * @param {number} initToken
   * @returns {Promise<boolean>}
   */
  const loadDataFromLocal = async (version, indexFiles, targetGame, initToken) => {
    try {
      const meta = await initializeWorkerFromGlobalSource(
        {
          type: 'indexeddb',
          dbName,
          storeName,
          cacheKey: `card-data-${targetGame}`,
        },
        {
          game: targetGame,
          version,
          indexFiles,
        }
      )
      if (!meta || initToken !== currentInitToken) return false
      applyLoadedMetadata(meta, 'local database (IndexedDB)')
      return true
    } catch (e) {
      if (initToken !== currentInitToken) return false
      console.warn('ℹ️ Local data hydration skipped:', e.message)
      throw e
    }
  }

  // --- Actions ---

  /**
   * Initializes the global search store for a specific game
   * @param {String} game
   */
  const initialize = async (game = 'ws') => {
    const initToken = ++currentInitToken
    const targetGame = game
    if (targetGame !== currentGame.value) {
      currentGame.value = targetGame
      isReady.value = false
    }
    console.log(`🔍 Checking card database version for ${targetGame}...`)
    isLoading.value = true
    error.value = null

    try {
      const manifestResponse = await fetch(resolveDataUrl(`card-db-manifest-${targetGame}.json`))
      if (!manifestResponse.ok) throw new Error('Failed to load manifest file')

      const manifest = await manifestResponse.json()
      if (initToken !== currentInitToken) return

      const currentVersion = manifest.version
      const indexFiles = manifest.indexFiles || null
      const storedVersion = localStorage.getItem(`global_search_index_version_${targetGame}`)

      let loadedFromLocal = false
      if (storedVersion && storedVersion === currentVersion) {
        console.log('✅ Versions match, trying to load from local database...')
        try {
          const ok = await loadDataFromLocal(currentVersion, indexFiles, targetGame, initToken)
          if (initToken !== currentInitToken) return
          loadedFromLocal = ok
          // oxlint-disable-next-line no-unused-vars
        } catch (e) {
          if (initToken !== currentInitToken) return
          console.log('↪️ Local load failed, will fetch from remote as a fallback.')
          localStorage.removeItem(`global_search_index_version_${targetGame}`)
        }
      }

      if (!loadedFromLocal) {
        isInitialSetup.value = true
        await nextTick()
        if (initToken !== currentInitToken) return

        if (storedVersion !== currentVersion) {
          console.log(
            `🔄 Version mismatch (Local: ${storedVersion || 'None'}, Remote: ${currentVersion}), fetching new data...`
          )
        }
        const ok = await fetchAndStoreData(manifest, targetGame, initToken)
        if (!ok || initToken !== currentInitToken) return
      }

      isReady.value = true
      console.log('✨ Data is ready!')
    } catch (e) {
      if (initToken !== currentInitToken) return
      console.error('❌ Initialization failed:', e)
      error.value = e
      isInitialSetup.value = false
      isReady.value = false
    } finally {
      if (initToken === currentInitToken) {
        isInitialSetup.value = false
        isLoading.value = false
      }
    }
  }

  /**
   * Terminates the search and resets state
   */
  const terminate = () => {
    currentInitToken++
    terminateWorker()
    isInitialSetup.value = false
    isLoading.value = false
    isReady.value = false
    resetFilters()
  }

  return {
    // State
    currentGame,
    isReady,
    isInitialSetup,
    isLoading,
    error,
    // Filter Options
    productNames,
    traits,
    rarities,
    souls,
    levels,
    costs,
    powers,
    // Selected Filters
    keyword,
    searchMode,
    searchTargets,
    selectedCardTypes,
    selectedColors,
    selectedProductName,
    selectedTraits,
    selectedLevels,
    selectedCosts,
    selectedRarities,
    showUniqueCards,
    selectedPowers,
    powerRange,
    showTriggerSoul,
    selectedSoul,
    // Results
    searchResults: filteredCards,
    searchCountDetails,
    hasActiveFilters,
    // Actions
    initialize,
    resetFilters,
    terminate,
  }
})
