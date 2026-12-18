import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { useCardFiltering } from '@/composables/useCardFiltering.js'
import { resolveDataUrl } from '@/utils/assetUrl.js'

const EMPTY_RESULT = Object.freeze({
  allCards: [],
  productNames: [],
  traits: [],
  rarities: [],
  souls: [],
  levels: [],
  costs: [],
  powers: [],
})

const MAX_FETCH_CONCURRENCY = 6

let manifestCache = null
let manifestPromise = null

/**
 * Fetches and caches the prefix -> hashed bundle filename manifest once.
 * @returns {Promise<Record<string, string>>}
 */
export const loadCardDataManifest = () => {
  if (manifestCache) return Promise.resolve(manifestCache)
  if (!manifestPromise) {
    manifestPromise = fetch(resolveDataUrl('card-data-manifest.json'))
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch card-data manifest (${res.status})`)
        return res.json()
      })
      .then((data) => {
        manifestCache = data
        return data
      })
      .catch((err) => {
        manifestPromise = null
        throw err
      })
  }
  return manifestPromise
}

export const useFilterStore = defineStore('filter', () => {
  // O(1) cache: lowercased prefix -> Array<{ cardIdPrefix, content }>
  const prefixDataCache = new Map()
  const activeFetchPromises = new Map()

  const allCards = shallowRef([])
  const isLoading = ref(false)
  const error = ref(null)

  const productNames = shallowRef([])
  const traits = shallowRef([])
  const rarities = shallowRef([])
  const souls = shallowRef([])
  const levels = shallowRef([])
  const costs = shallowRef([])
  const powers = shallowRef([])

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
    terminateWorker,
    initializeWorker,
    processRawDataInWorker,
  } = useCardFiltering()

  const fetchPrefixBundle = (prefix, fileName) => {
    const cached = prefixDataCache.get(prefix)
    if (cached) return Promise.resolve(cached)

    const inFlight = activeFetchPromises.get(prefix)
    if (inFlight) return inFlight

    const promise = fetch(resolveDataUrl(`card-data/${fileName}`))
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch /card-data/${fileName}`)
        return res.json()
      })
      .then((entries) => {
        prefixDataCache.set(prefix, entries)
        return entries
      })
      .catch((err) => {
        console.warn(`Error loading card data for prefix ${prefix}:`, err)
        return null
      })
      .finally(() => {
        activeFetchPromises.delete(prefix)
      })

    activeFetchPromises.set(prefix, promise)
    return promise
  }

  /**
   * Fetches and processes card data for given prefixes with deduplication and bounded concurrency.
   * @param {string[]} prefixes
   * @returns {Promise<Object>}
   */
  const fetchAndProcessCards = async (prefixes) => {
    if (!prefixes || prefixes.length === 0) return EMPTY_RESULT

    error.value = null

    try {
      const manifest = await loadCardDataManifest()

      const targets = []
      const seen = new Set()
      for (let i = 0; i < prefixes.length; i++) {
        const key = prefixes[i].toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        const fileName = manifest[key]
        if (fileName) targets.push([key, fileName])
      }

      if (targets.length === 0) return EMPTY_RESULT

      const results = new Array(targets.length)
      let cursor = 0
      const workerCount = Math.min(MAX_FETCH_CONCURRENCY, targets.length)

      await Promise.all(
        Array.from({ length: workerCount }, async () => {
          while (cursor < targets.length) {
            const idx = cursor++
            const [key, fileName] = targets[idx]
            results[idx] = await fetchPrefixBundle(key, fileName)
          }
        })
      )

      const allFileContents = []
      for (let i = 0; i < results.length; i++) {
        const entries = results[i]
        if (entries) {
          for (let j = 0; j < entries.length; j++) {
            allFileContents.push(entries[j])
          }
        }
      }

      if (allFileContents.length === 0) return EMPTY_RESULT

      return await processRawDataInWorker(allFileContents)
    } catch (e) {
      console.error('Failed to load series cards in filter store:', e)
      error.value = e
      return EMPTY_RESULT
    }
  }

  /**
   * Initializes the filter store with card data
   * @param {string[]} prefixes
   */
  const initialize = async (prefixes) => {
    isLoading.value = true
    error.value = null
    try {
      const result = await fetchAndProcessCards(prefixes)

      allCards.value = result.allCards
      productNames.value = result.productNames
      traits.value = result.traits
      rarities.value = result.rarities
      souls.value = result.souls
      levels.value = result.levels
      costs.value = result.costs
      powers.value = result.powers || []

      resetFilters()
      await initializeWorker(result.allCards)
    } catch (e) {
      console.error('Failed to initialize filter store:', e)
      error.value = e
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Resets the filter store state
   */
  const reset = () => {
    terminateWorker()
    allCards.value = []
    productNames.value = []
    traits.value = []
    rarities.value = []
    souls.value = []
    levels.value = []
    costs.value = []
    powers.value = []
    error.value = null
    resetFilters()
  }

  return {
    allCards,
    isLoading,
    error,
    productNames,
    traits,
    rarities,
    souls,
    levels,
    costs,
    powers,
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
    filteredCards,
    initialize,
    fetchAndProcessCards,
    resetFilters,
    reset,
  }
})
