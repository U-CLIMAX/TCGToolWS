import { useFilterStore } from '@/stores/filter.js'
import { seriesMap } from '@/maps/series-map.js'

const extractPrefixKey = (str) => {
  const dashIdx = str.indexOf('-')
  return (dashIdx === -1 ? str : str.slice(0, dashIdx)).toLowerCase()
}

const resolveTargetPrefix = (id, prefix) => {
  const slashIdx = id.indexOf('/')
  if (slashIdx > 0) {
    const idPrefix = id.slice(0, slashIdx).toLowerCase()
    return prefix?.startsWith('[cn]') ? `[cn]${idPrefix}` : idPrefix
  }
  return extractPrefixKey(prefix)
}

// Precomputed O(1) prefix -> seriesIds lookup table derived once from seriesMap
const prefixToSeriesIds = new Map()

for (const series of Object.values(seriesMap)) {
  const prefixes = series.prefixes
  if (!prefixes) continue
  const idEntry = { id: series.id }
  for (let i = 0; i < prefixes.length; i++) {
    const key = prefixes[i].toLowerCase()
    let idList = prefixToSeriesIds.get(key)
    if (!idList) prefixToSeriesIds.set(key, (idList = []))
    idList.push(idEntry)
  }
}

const MAX_CARD_CACHE = 300
const MAX_PREFIX_CACHE = 16
const cardCache = new Map()
const prefixCardMapCache = new Map()

const getLRU = (cache, key) => {
  const value = cache.get(key)
  if (value !== undefined) {
    cache.delete(key)
    cache.set(key, value)
  }
  return value
}

const setLRU = (cache, key, value, maxSize) => {
  if (cache.size >= maxSize) {
    cache.delete(cache.keys().next().value)
  }
  cache.set(key, value)
}

// Lazy O(1) lookup index bound to the current filterStore.allCards reference
let filterCardsRef = null
let filterCardsById = null

const getFilterCardById = (allCards, id) => {
  if (allCards.length === 0) {
    filterCardsRef = null
    filterCardsById = null
    return undefined
  }
  if (filterCardsRef !== allCards) {
    const map = new Map()
    for (let i = 0; i < allCards.length; i++) {
      const card = allCards[i]
      map.set(card.id, card)
    }
    filterCardsRef = allCards
    filterCardsById = map
  }
  return filterCardsById.get(id)
}

const getPrefixCardMap = (filterStore, targetPrefix) => {
  const cached = getLRU(prefixCardMapCache, targetPrefix)
  if (cached) return cached

  const mapPromise = filterStore
    .fetchAndProcessCards([targetPrefix])
    .then(({ allCards }) => {
      if (allCards.length === 0) {
        prefixCardMapCache.delete(targetPrefix)
        return null
      }
      const map = new Map()
      for (let i = 0; i < allCards.length; i++) {
        const card = allCards[i]
        map.set(card.id, card)
      }
      return map
    })
    .catch((e) => {
      prefixCardMapCache.delete(targetPrefix)
      throw e
    })

  setLRU(prefixCardMapCache, targetPrefix, mapPromise, MAX_PREFIX_CACHE)
  return mapPromise
}

export const fetchCardByIdAndPrefix = (id, prefix) => {
  const targetPrefix = resolveTargetPrefix(id, prefix)
  const cacheKey = `${targetPrefix}:${id}`
  const cached = getLRU(cardCache, cacheKey)
  if (cached) return cached

  const fetchPromise = (async () => {
    try {
      // 1. 優先從 filterStore 記憶體索引 O(1) 查詢
      const filterStore = useFilterStore()
      const found = getFilterCardById(filterStore.allCards, id)
      if (found) return found

      // 2. 未命中：僅按單一目標 prefix 下載並快取 ID 索引，O(1) 查詢目標卡片
      const cardMap = await getPrefixCardMap(filterStore, targetPrefix)
      const matchedCard = cardMap?.get(id)

      if (!matchedCard) {
        if (!cardMap) cardCache.delete(cacheKey)
        console.warn(`Card ${id} not found in ${targetPrefix}`)
        return null
      }

      return matchedCard
    } catch (e) {
      console.error(`Failed to load card ${id} (${targetPrefix}):`, e)
      cardCache.delete(cacheKey)
      return null
    }
  })()

  setLRU(cardCache, cacheKey, fetchPromise, MAX_CARD_CACHE)
  return fetchPromise
}

export const getCardSeriesId = (id) => {
  return prefixToSeriesIds.get(extractPrefixKey(id)) || []
}
