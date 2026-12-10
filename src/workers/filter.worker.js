import { Document } from 'flexsearch'
import { expose } from 'comlink'
import { normalizeSearchText } from '@/utils/searchNormalize.js'
import { openDB, saveData, loadData } from '@/utils/db.js'
import {
  buildProductOptions,
  compareProductOptions,
  getProductCategory,
  getProductMeta,
  makeProductOptionValue,
  parseProductOptionValue,
} from '@/maps/product-category-map.js'

const toZero = (val) => (val === '-' ? 0 : +val)

let allCards = []
const idToCardMap = new Map()
let keywordResultsCache = null
let searchIndex = null

const createNewIndex = () => {
  return new Document({
    tokenize: 'forward',
    encoder: {
      split: '',
      encode: normalizeSearchText,
    },
    document: {
      id: 'index',
      index: ['name', 'effect', 'id'],
    },
  })
}

// Fallback: 舊的客戶端索引建立邏輯 (僅在沒有預先生成的索引檔時使用)
const addAllToIndex = (cards, index) => {
  console.log('⚠️ No pre-built index found. Building index on client side (this may be slow)...')
  for (let idx = 0; idx < cards.length; idx++) {
    const card = cards[idx]
    index.add({
      index: idx,
      name: card.name || '',
      effect: card.effect || '',
      id: card.id || '',
    })
  }
}

const importPrebuiltBuffers = (buffers) => {
  const entries = buffers ? Object.entries(buffers) : []
  if (entries.length === 0) return false
  const textDecoder = new TextDecoder()
  for (const [key, bytes] of entries) {
    if (!bytes) continue
    const jsonText = textDecoder.decode(bytes)
    buffers[key] = null
    searchIndex.import(key, JSON.parse(jsonText))
  }
  return true
}

const NON_LOWEST_RARITIES = new Set(['AGR'])

/**
 * Hydrates cards from columnar format back to object format inside the worker
 * @param {Object} cols
 * @param {Object} valueMaps
 * @param {Object} filterOptions
 * @returns {Array<Object>}
 */
const hydrateCards = (cols, valueMaps, filterOptions) => {
  if (!cols || !cols.id) return []
  const totalCards = cols.id.length
  console.log(`Hydrating ${totalCards} cards in worker using columnar format...`)

  const { productNames = [], traits = [], rarities = [] } = filterOptions || {}
  const { colorMap = [], typeMap = [], prefixes = [], effects = [] } = valueMaps || {}

  const hydrated = new Array(totalCards)

  for (let i = 0; i < totalCards; i++) {
    const cardId = cols.id[i]
    const pIdx = cols.prefix[i]
    const prodIdx = cols.prod[i]
    const rIdx = cols.rarity[i]
    const effIdx = cols.effect[i]
    const colorIdx = cols.color[i]
    const typeIdx = cols.type[i]
    const customBaseId = cols.baseId[i]
    const traitIndices = cols.trait[i]
    let resolvedTraits = '-'
    if (Array.isArray(traitIndices)) {
      resolvedTraits = []
      for (let t = 0; t < traitIndices.length; t++) {
        const val = traits[traitIndices[t]]
        if (val) resolvedTraits.push(val)
      }
    }

    hydrated[i] = {
      id: cardId,
      name: cols.name[i] || '',
      product_name: prodIdx >= 0 ? productNames[prodIdx] || '' : '',
      type: typeIdx >= 0 ? typeMap[typeIdx] || '' : '',
      level: cols.level[i] !== null ? cols.level[i] : '-',
      power: cols.power[i] !== null ? Math.round(cols.power[i] * 500) : '-',
      cost: cols.cost[i] !== null ? cols.cost[i] : '-',
      trait: resolvedTraits,
      color: colorIdx >= 0 ? colorMap[colorIdx] || '' : '',
      soul: cols.soul[i] !== null ? cols.soul[i] : '-',
      effect: effIdx >= 0 ? effects[effIdx] || '' : '',
      trigger_soul_count: cols.tsc[i] || 0,
      rarity: rIdx >= 0 ? rarities[rIdx] || '' : '',
      baseId: customBaseId || cardId,
      cardIdPrefix: pIdx >= 0 ? prefixes[pIdx] || '' : '',
      isLowestRarity: cols.isLowest[i] === 1,
      link: cols.link[i] || [],
      parallelCards: cols.parallel[i] || [],
    }
  }
  return hydrated
}

const finalizeGlobalInit = async (
  cards,
  filterOptions,
  { version, game, prebuiltIndexBuffers }
) => {
  const productNames = buildProductOptions(cards)
  const usedPrebuilt = await CardFilterService.init(cards, {
    version,
    game,
    prebuiltIndexBuffers,
  })
  return { cardCount: cards.length, productNames, filterOptions, usedPrebuilt }
}

const CardFilterService = {
  /**
   * Processes raw card data (flattening, linking, stats) without fetching.
   * @param {Array<{content: Object, cardIdPrefix: string}>} rawFiles - List of raw file contents
   * @returns {Promise<Object>} The processed cards and filter options
   */
  processRawData: async (rawFiles) => {
    const fetchedCards = []
    idToCardMap.clear()
    const productOptionsMap = new Map()
    const traitsSet = new Set()
    const raritiesSet = new Set()
    const soulsSet = new Set()
    const levelsSet = new Set()
    const costsSet = new Set()
    const powersSet = new Set()

    if (!rawFiles || rawFiles.length === 0) {
      allCards = fetchedCards
      return {
        allCards: fetchedCards,
        productNames: [],
        traits: [],
        rarities: [],
        souls: [],
        levels: [],
        costs: [],
        powers: [],
      }
    }

    // 1. 建立基礎索引 (名稱 -> baseIds, baseId -> 所有 card.id)
    const nameToBaseIds = new Map()
    const baseIdToAllIds = new Map()
    const baseCards = []

    for (let f = 0; f < rawFiles.length; f++) {
      const file = rawFiles[f]
      const content = file?.content
      if (!content) continue

      for (const baseId in content) {
        const cardData = content[baseId]
        if (!cardData) continue
        const cardVersions = cardData.all_cards || []
        const ids = new Array(cardVersions.length)
        for (let i = 0; i < cardVersions.length; i++) {
          ids[i] = cardVersions[i].id
        }

        baseIdToAllIds.set(baseId, ids)
        if (cardData.name) {
          let nameSet = nameToBaseIds.get(cardData.name)
          if (!nameSet) {
            nameSet = new Set()
            nameToBaseIds.set(cardData.name, nameSet)
          }
          nameSet.add(baseId)
        }

        baseCards.push({ baseId, cardData, cardIdPrefix: file.cardIdPrefix })
      }
    }

    // 2. 在 Base Card 層級建立雙向連結
    const baseLinks = new Map()
    if (nameToBaseIds.size > 0) {
      const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const allNamesPattern = [...nameToBaseIds.keys()].map(escapeRegex).join('|')
      const nameMatcherRegex = new RegExp(`[「｢](${allNamesPattern})[」｣]`, 'g')

      for (let b = 0; b < baseCards.length; b++) {
        const { baseId, cardData } = baseCards[b]
        const effectText = cardData.effect || ''
        if (!effectText) continue

        const matches = effectText.matchAll(nameMatcherRegex)
        for (const match of matches) {
          const foundName = match[1]
          const sourceBaseIds = nameToBaseIds.get(foundName)
          if (sourceBaseIds) {
            for (const sourceBaseId of sourceBaseIds) {
              let baseSet = baseLinks.get(baseId)
              if (!baseSet) {
                baseSet = new Set()
                baseLinks.set(baseId, baseSet)
              }
              baseSet.add(sourceBaseId)

              let sourceSet = baseLinks.get(sourceBaseId)
              if (!sourceSet) {
                sourceSet = new Set()
                baseLinks.set(sourceBaseId, sourceSet)
              }
              sourceSet.add(baseId)
            }
          }
        }
      }
    }

    // 3. 展開卡片版本並直接注入 link 與 parallelCards
    for (let b = 0; b < baseCards.length; b++) {
      const { baseId, cardData, cardIdPrefix } = baseCards[b]
      if (cardData.product_name) {
        const [category, releaseDate] = getProductMeta(cardData.product_name, cardIdPrefix)
        const value = makeProductOptionValue(cardData.product_name, category)
        if (!productOptionsMap.has(value)) {
          productOptionsMap.set(value, {
            value,
            title: cardData.product_name,
            category,
            releaseDate,
          })
        }
      }
      if (cardData.trait && Array.isArray(cardData.trait)) {
        for (let i = 0; i < cardData.trait.length; i++) {
          traitsSet.add(cardData.trait[i])
        }
      }

      const levelValue = cardData.level === '-' ? 0 : cardData.level
      if (typeof levelValue === 'number') {
        levelsSet.add(levelValue)
      }

      const costValue = cardData.cost === '-' ? 0 : cardData.cost
      if (typeof costValue === 'number') {
        costsSet.add(costValue)
      }
      if (typeof cardData.power === 'number') {
        powersSet.add(cardData.power)
      }
      const soulValue = cardData.soul === '-' ? 0 : cardData.soul
      if (typeof soulValue === 'number') {
        soulsSet.add(soulValue)
      }

      const cardVersions = cardData.all_cards
      if (cardVersions && Array.isArray(cardVersions) && cardVersions.length > 0) {
        let minIdLength = Infinity
        for (let i = 0; i < cardVersions.length; i++) {
          const idLen = cardVersions[i].id ? cardVersions[i].id.length : 0
          if (idLen < minIdLength) minIdLength = idLen
        }
        if (minIdLength === Infinity) minIdLength = 0

        const isLowestList = new Array(cardVersions.length)
        const highRarityCardIds = []
        const lowestRarityCardIds = []

        for (let i = 0; i < cardVersions.length; i++) {
          const cardVersion = cardVersions[i]
          const id = cardVersion.id || ''
          const lastCharCode = id.charCodeAt(id.length - 1)
          const isLastCharUpper = lastCharCode >= 65 && lastCharCode <= 90
          const isShortestLength = id.length === minIdLength
          const isLowest = NON_LOWEST_RARITIES.has(cardVersion.rarity)
            ? false
            : isLastCharUpper
              ? false
              : isShortestLength

          isLowestList[i] = isLowest
          if (isLowest) {
            lowestRarityCardIds.push(id)
          } else {
            highRarityCardIds.push(id)
          }
        }

        const linkedBaseIds = baseLinks.get(baseId)
        const fullLinkedIds = []
        if (linkedBaseIds && linkedBaseIds.size > 0) {
          for (const bId of linkedBaseIds) {
            const ids = baseIdToAllIds.get(bId)
            if (ids) {
              for (let j = 0; j < ids.length; j++) {
                fullLinkedIds.push(ids[j])
              }
            }
          }
        }

        const { all_cards: _all_cards, ...baseCardData } = cardData

        for (let i = 0; i < cardVersions.length; i++) {
          const cardVersion = cardVersions[i]
          if (cardVersion.rarity) raritiesSet.add(cardVersion.rarity)
          const isLowest = isLowestList[i]

          const card = {
            ...baseCardData,
            ...cardVersion,
            baseId,
            cardIdPrefix,
            isLowestRarity: isLowest,
            link: fullLinkedIds,
            parallelCards: isLowest ? highRarityCardIds : lowestRarityCardIds,
          }

          fetchedCards.push(card)
          if (card.id) {
            idToCardMap.set(card.id, card)
          }
        }
      }
    }

    allCards = fetchedCards

    return {
      allCards: fetchedCards,
      productNames: [...productOptionsMap.values()].sort(compareProductOptions),
      traits: [...traitsSet],
      rarities: [...raritiesSet].sort(),
      souls: [...soulsSet].sort((a, b) => a - b),
      levels: [...levelsSet].sort((a, b) => a - b),
      costs: [...costsSet].sort((a, b) => a - b),
      powers: [...powersSet].sort((a, b) => a - b),
    }
  },

  /**
   * 初始化服務，接收全部卡片資料
   * @param {Array} cards - 所有的卡片資料
   * @param {object} options - 初始化選項
   * @param {string} options.version - 版本號
   * @param {string} options.game - 遊戲類型 (ws/wsr)
   * @param {Record<string, Uint8Array>} [options.prebuiltIndexBuffers] - 預先解壓的索引 UTF-8 二進位緩衝區
   */
  init: async (cards, options = {}) => {
    const { version, game, prebuiltIndexBuffers } = options
    allCards = cards || []
    idToCardMap.clear()
    for (let i = 0; i < allCards.length; i++) {
      const card = allCards[i]
      if (card && card.id) {
        idToCardMap.set(card.id, card)
      }
    }
    keywordResultsCache = null
    searchIndex = createNewIndex()

    // 載入預先建立的索引
    if (prebuiltIndexBuffers && Object.keys(prebuiltIndexBuffers).length > 0) {
      console.log(`Initializing FlexSearch for ${game} (v${version}) with pre-built indexes...`)
      console.time('Index Loading')

      try {
        importPrebuiltBuffers(prebuiltIndexBuffers)
        console.timeEnd('Index Loading')
        console.log(`✅ FlexSearch is ready for ${allCards.length} cards (Loaded from Pre-built).`)
        return true
      } catch (e) {
        console.error(
          '❌ Error loading pre-built indexes, falling back to client-side indexing:',
          e
        )
      }
    }

    // 若無 indexFiles 或下載失敗，則在前端建立
    console.time('Client-side Index Creation')
    addAllToIndex(allCards, searchIndex)
    console.timeEnd('Client-side Index Creation')
    console.log(`FlexSearch is ready for ${allCards.length} cards (Client-side built).`)
    return false
  },

  /**
   * Loads cached global card data directly from IndexedDB inside the worker,
   * avoiding main-thread deserialization and 60k+ object structured cloning.
   */
  initFromIndexedDB: async (options = {}) => {
    const { dbName, storeName, cacheKey } = options
    let db
    try {
      db = await openDB(dbName, storeName, 'key')
      const cachedData = (await loadData(db, storeName, cacheKey))?.data
      if (!cachedData || !Array.isArray(cachedData.cards)) {
        throw new Error('Local cache is empty.')
      }
      return await finalizeGlobalInit(cachedData.cards, cachedData.filterOptions, options)
    } finally {
      if (db) db.close()
    }
  },

  /**
   * Decodes transferred Brotli-decompressed UTF-8 JSON bytes inside the worker,
   * hydrates cards, caches to IndexedDB, and initializes FlexSearch off the main thread.
   */
  initFromRawBytes: async (rawBytes, options = {}) => {
    const { dbName, storeName, cacheKey } = options
    let filterOptions
    let hydratedCards
    {
      const rawPayload = JSON.parse(new TextDecoder().decode(rawBytes))
      rawBytes = null
      filterOptions = rawPayload.filterOptions
      hydratedCards = hydrateCards(rawPayload.cols, rawPayload.valueMaps, filterOptions)
    }

    let db
    try {
      db = await openDB(dbName, storeName, 'key')
      await saveData(db, storeName, {
        key: cacheKey,
        data: { filterOptions, cards: hydratedCards },
      })
      console.log('💾 Card data has been stored in the local database (IndexedDB)')
    } finally {
      if (db) db.close()
    }

    return await finalizeGlobalInit(hydratedCards, filterOptions, options)
  },

  /**
   * 按需匯入延遲載入的預先建立索引緩衝區（例如 effect.1.map）
   * @param {Record<string, Uint8Array>} buffers
   * @returns {boolean}
   */
  importIndexBuffers: (buffers) => {
    if (!searchIndex) return false
    try {
      console.time('Deferred Index Loading')
      const imported = importPrebuiltBuffers(buffers)
      console.timeEnd('Deferred Index Loading')
      return imported
    } catch (e) {
      console.error('❌ Error importing deferred pre-built index:', e)
      return false
    }
  },

  /**
   * 當延遲載入預建索引失敗時，在客戶端重建完整索引作為回退
   */
  rebuildClientIndex: () => {
    searchIndex = createNewIndex()
    addAllToIndex(allCards, searchIndex)
  },

  /**
   * 根據關鍵字搜尋卡片，並將結果暫存起來
   * @param {string} keyword - 用於搜尋的關鍵字
   * @param {string} searchMode - 搜尋模式 ('fuzzy' 或 'precise')
   * @param {string[]} searchTargets - 搜尋目標 ('id', 'name', 'effect')
   */
  searchByKeyword: (keyword, searchMode = 'precise', searchTargets = []) => {
    if (!keyword) {
      keywordResultsCache = allCards
      return
    }

    if (!searchIndex) {
      keywordResultsCache = allCards
      return
    }

    const effectiveTargets =
      searchTargets && searchTargets.length > 0 ? searchTargets : ['id', 'name', 'effect']

    const normalizedKeyword = normalizeSearchText(keyword)

    if (normalizedKeyword.length >= 2) {
      console.log(
        `Searching for "${keyword}" (normalized: "${normalizedKeyword}") with mode "${searchMode}" in ${allCards.length} items...`
      )
      console.time('search time')

      // FlexSearch 搜索，傳遞 index 參數限制搜索欄位
      const searchResults = searchIndex.search(normalizedKeyword, {
        limit: Infinity,
        index: effectiveTargets,
      })

      // 收集所有匹配索引
      const matchedIndices = new Set()
      for (let i = 0; i < searchResults.length; i++) {
        const fieldResult = searchResults[i]
        if (fieldResult && fieldResult.result) {
          const res = fieldResult.result
          for (let j = 0; j < res.length; j++) {
            matchedIndices.add(res[j])
          }
        }
      }

      // 取出卡片物件 (過濾無效 index 避免 undefined 導致後續 filter/sort 例外)
      const results = []
      for (const idx of matchedIndices) {
        const card = allCards[idx]
        if (card) results.push(card)
      }

      // precise 模式下用 includes 過濾
      let filteredResults = results
      if (searchMode === 'precise') {
        const checkName = effectiveTargets.includes('name')
        const checkId = effectiveTargets.includes('id')
        const checkEffect = effectiveTargets.includes('effect')

        filteredResults = results.filter((card) => {
          const inName =
            checkName && card.name && normalizeSearchText(card.name).includes(normalizedKeyword)
          const inId =
            checkId && card.id && normalizeSearchText(card.id).includes(normalizedKeyword)
          const inEffect =
            checkEffect &&
            card.effect &&
            normalizeSearchText(card.effect).includes(normalizedKeyword)
          return inName || inId || inEffect
        })
      }

      // 精確匹配排前面
      filteredResults.sort((a, b) => {
        const aName = normalizeSearchText(a.name)
        const aId = normalizeSearchText(a.id)
        const aEffect = normalizeSearchText(a.effect)
        const bName = normalizeSearchText(b.name)
        const bId = normalizeSearchText(b.id)
        const bEffect = normalizeSearchText(b.effect)

        const aExact =
          aName === normalizedKeyword ||
          aId === normalizedKeyword ||
          (aEffect && aEffect.includes(normalizedKeyword))
        const bExact =
          bName === normalizedKeyword ||
          bId === normalizedKeyword ||
          (bEffect && bEffect.includes(normalizedKeyword))
        if (aExact && !bExact) return -1
        if (!aExact && bExact) return 1
        return 0
      })

      console.timeEnd('search time')
      console.log(`Search found ${matchedIndices.size} potential matches.`)

      keywordResultsCache = filteredResults
    } else {
      keywordResultsCache = []
    }
  },

  /**
   * 根據屬性篩選已透過關鍵字搜尋的結果
   * @param {object} filters - 篩選條件物件
   * @param {number} [maxResults] - 最大回傳筆數（若指定則回傳 { items, totalCount } 避免跨執行緒複製全量卡片）
   * @returns {Array | { items: Array, totalCount: number }} 篩選後的卡片陣列或分頁結果
   */
  filterByAttributes: (filters, maxResults) => {
    let results = keywordResultsCache
    if (!results) results = allCards // Keyword search results cache is empty. Filtering all cards.

    const {
      selectedCardTypes = [],
      selectedColors = [],
      selectedProductName,
      selectedTraits = [],
      selectedLevels = [],
      selectedCosts = [],
      selectedRarities = [],
      showUniqueCards,
      selectedPowers = [],
      powerRange = [],
      showTriggerSoul,
      selectedSoul = [],
    } = filters || {}

    const hasCardTypes = selectedCardTypes.length > 0
    const cardTypesSet = hasCardTypes ? new Set(selectedCardTypes) : null

    const hasColors = selectedColors.length > 0
    const colorsSet = hasColors ? new Set(selectedColors) : null

    const hasTraits = selectedTraits.length > 0

    const mappedLevels = selectedLevels.length > 0 ? new Set(selectedLevels.map(toZero)) : null
    const mappedCosts = selectedCosts.length > 0 ? new Set(selectedCosts.map(toZero)) : null

    const hasRarities = selectedRarities.length > 0
    const raritiesSet = hasRarities ? new Set(selectedRarities) : null

    const mappedPowers = selectedPowers.length > 0 ? new Set(selectedPowers.map(toZero)) : null

    const [pMin = null, pMax = null] = powerRange
    const hasPowerRange = pMin !== null || pMax !== null
    const minPowerVal = pMin ?? -Infinity
    const maxPowerVal = pMax ?? Infinity

    const { productName: targetProductName, category: targetProductCategory } =
      parseProductOptionValue(selectedProductName)

    const mappedSoul = selectedSoul.length > 0 ? new Set(selectedSoul.map(toZero)) : null

    const matchesCard = (card) => {
      if (!card) return false
      if (showUniqueCards && !card.isLowestRarity) {
        return false
      }
      if (hasCardTypes && !cardTypesSet.has(card.type)) {
        return false
      }
      if (hasColors && !colorsSet.has(card.color)) {
        return false
      }
      if (targetProductName) {
        if (card.product_name !== targetProductName) return false
        if (
          targetProductCategory !== null &&
          getProductCategory(card.product_name, card.cardIdPrefix) !== targetProductCategory
        ) {
          return false
        }
      }
      if (
        hasTraits &&
        (!card.trait || !selectedTraits.some((trait) => card.trait.includes(trait)))
      ) {
        return false
      }
      if (mappedLevels && !mappedLevels.has(toZero(card.level))) return false
      if (mappedCosts && !mappedCosts.has(toZero(card.cost))) return false
      if (hasRarities && !raritiesSet.has(card.rarity)) return false
      if (mappedPowers && !mappedPowers.has(toZero(card.power))) return false
      if (
        hasPowerRange &&
        (typeof card.power !== 'number' || card.power < minPowerVal || card.power > maxPowerVal)
      ) {
        return false
      }

      if (showTriggerSoul && (!card.trigger_soul_count || card.trigger_soul_count < 1)) {
        return false
      }
      if (mappedSoul && !mappedSoul.has(toZero(card.soul))) return false
      return true
    }

    const hasLimit = Number.isFinite(maxResults) && maxResults > 0
    if (!hasLimit) {
      return results.filter(matchesCard)
    }

    const items = []
    let totalCount = 0
    for (let i = 0; i < results.length; i++) {
      const card = results[i]
      if (!matchesCard(card)) continue
      totalCount++
      if (items.length < maxResults) {
        items.push(card)
      }
    }
    return { items, totalCount }
  },

  /**
   * 依卡片 ID 取得單張卡片資料
   * @param {string} id - 卡片 ID
   * @returns {Object|null} 卡片物件或 null
   */
  getCardById: (id) => {
    if (!id) return null
    return idToCardMap.get(id) || null
  },
}

expose(CardFilterService)
