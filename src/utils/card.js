import { useFilterStore } from '@/stores/filter.js'
import { useGlobalSearchStore } from '@/stores/globalSearch.js'
import { seriesMap } from '@/maps/series-map.js'

// Precomputed O(1) prefix lookup tables derived once from seriesMap
const prefixToSeriesIds = new Map()
const prefixToAllPrefixes = new Map()

for (const series of Object.values(seriesMap)) {
  const prefixes = series.prefixes
  if (!prefixes) continue
  const idEntry = { id: series.id }
  for (let i = 0; i < prefixes.length; i++) {
    const key = prefixes[i].toLowerCase()
    let idList = prefixToSeriesIds.get(key)
    if (!idList) prefixToSeriesIds.set(key, (idList = []))
    idList.push(idEntry)

    let prefixSet = prefixToAllPrefixes.get(key)
    if (!prefixSet) prefixToAllPrefixes.set(key, (prefixSet = new Set()))
    for (let j = 0; j < prefixes.length; j++) {
      prefixSet.add(prefixes[j])
    }
  }
}

const MAX_CARD_CACHE = 300
const cardCache = new Map()

const findAllPrefixesByCardPrefix = (prefix) => {
  const keyPart = prefix.split('-')[0].toLowerCase()
  const matched = prefixToAllPrefixes.get(keyPart)
  return matched ? Array.from(matched) : [prefix]
}

export const fetchCardByIdAndPrefix = (id, prefix) => {
  const cacheKey = `${prefix}-${id}`
  if (cardCache.has(cacheKey)) {
    return cardCache.get(cacheKey)
  }

  if (cardCache.size >= MAX_CARD_CACHE) {
    const firstKey = cardCache.keys().next().value
    if (firstKey) cardCache.delete(firstKey)
  }

  const fetchPromise = (async () => {
    try {
      // 1. 全局搜尋頁面：若 globalSearchStore 已就緒，優先直接從記憶體/Worker 查詢
      const globalSearchStore = useGlobalSearchStore()
      if (globalSearchStore.isReady) {
        const card = await globalSearchStore.getCardById(id)
        if (card) return card
      }

      // 2. 检查 filterStore 内存中当前是否已有该卡
      const filterStore = useFilterStore()
      if (filterStore.allCards.length > 0) {
        const found = filterStore.allCards.find((c) => c.id === id)
        if (found) return found
      }

      // 3. 其他頁面或未命中：按需調用 filterStore 下載對應 prefix 聚合資料
      const seriesPrefixes = findAllPrefixesByCardPrefix(prefix)
      const { allCards } = await filterStore.fetchAndProcessCards(seriesPrefixes)
      const matchedCard = allCards.find((c) => c.id === id)

      if (!matchedCard) {
        console.warn(`Card ${id} not found in ${prefix}`)
        return null
      }

      return matchedCard
    } catch (e) {
      console.error(`Failed to load card ${id} (${prefix}):`, e)
      cardCache.delete(cacheKey)
      return null
    }
  })()

  cardCache.set(cacheKey, fetchPromise)
  return fetchPromise
}

export const getCardSeriesId = (id) => {
  const key = id.split('-')[0].toLowerCase()
  return prefixToSeriesIds.get(key) || []
}
