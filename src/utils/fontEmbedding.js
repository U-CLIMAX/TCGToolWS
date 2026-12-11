/**
 * 按需加载 LXGW WenKai Lite 字体样式表（仅在卡片详情与导出时加载，避免阻塞首屏）
 */
let wenkaiLoadPromise = null

export const ensureWenkaiFontLoaded = () => {
  if (!wenkaiLoadPromise) {
    wenkaiLoadPromise = import('@/assets/styles/fonts/LXGWWenKaiLite/fonts.css')
  }
  return wenkaiLoadPromise
}

/**
 * 缓存已解析的 @font-face 规则与预排序区间索引，将字符匹配复杂度降至 O(M log K)
 * @type {{ rules: Array<{ url: string, unicodeRange: string }>, intervals: Array<[number, number, number]> } | null}
 */
let cachedWenkaiIndex = null

/**
 * 缓存已转为 Base64 的字体文件，全局单例，避免重复网络请求与编码转换
 * Map<fontUrl, base64DataUrl>
 */
const fontBase64Cache = new Map()
const MAX_FONT_CACHE = 40

/**
 * 解析 unicode-range 字符串并写入区间列表
 * @param {string} rangeStr
 * @param {number} ruleIdx
 * @param {Array<[number, number, number]>} intervals
 */
const appendUnicodeRanges = (rangeStr, ruleIdx, intervals) => {
  if (!rangeStr) return
  for (const part of rangeStr.split(',')) {
    const clean = part.trim().replace(/^U\+/i, '')
    const dashIdx = clean.indexOf('-')
    if (dashIdx !== -1) {
      intervals.push([
        parseInt(clean.slice(0, dashIdx), 16),
        parseInt(clean.slice(dashIdx + 1), 16),
        ruleIdx,
      ])
    } else {
      const val = parseInt(clean, 16)
      intervals.push([val, val, ruleIdx])
    }
  }
}

/**
 * 提取并索引当前页面已载入的 LXGW WenKai Lite 字体规则
 */
const getWenkaiFontIndex = () => {
  if (cachedWenkaiIndex !== null) return cachedWenkaiIndex
  const rules = []
  const intervals = []

  if (typeof document !== 'undefined') {
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule instanceof CSSFontFaceRule && rule.style?.fontFamily?.includes('WenKai')) {
            const src = rule.style.getPropertyValue('src')
            const unicodeRange = rule.style.getPropertyValue('unicode-range')
            const urlMatch = src ? src.match(/url\(["']?([^"')]+)["']?\)/) : null
            if (urlMatch && unicodeRange) {
              const ruleIdx = rules.length
              rules.push({ url: urlMatch[1], unicodeRange })
              appendUnicodeRanges(unicodeRange, ruleIdx, intervals)
            }
          }
        }
      } catch {
        // 跨域样式表跳过
      }
    }
  }

  if (rules.length === 0) return { rules, intervals }

  intervals.sort((a, b) => a[0] - b[0])
  cachedWenkaiIndex = { rules, intervals }
  return cachedWenkaiIndex
}

/**
 * 二分查找码点所属的字体分包规则索引，时间复杂度 O(log K)
 * @param {Array<[number, number, number]>} intervals
 * @param {number} cp
 * @returns {number}
 */
const findRuleIndexByCodePoint = (intervals, cp) => {
  let lo = 0
  let hi = intervals.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1
    const [start, end, ruleIdx] = intervals[mid]
    if (cp < start) {
      hi = mid - 1
    } else if (cp > end) {
      lo = mid + 1
    } else {
      return ruleIdx
    }
  }
  return -1
}

/**
 * 将指定字体 URL 转换为 Base64 Data URL (带全局 LRU 内存缓存)
 * @param {string} url
 * @returns {Promise<string|null>}
 */
export const fetchFontAsBase64 = async (url) => {
  if (!url) return null
  if (fontBase64Cache.has(url)) {
    const val = fontBase64Cache.get(url)
    fontBase64Cache.delete(url)
    fontBase64Cache.set(url, val)
    return val
  }

  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const blob = await res.blob()
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
    if (!dataUrl) return null

    if (fontBase64Cache.size >= MAX_FONT_CACHE) {
      const oldestKey = fontBase64Cache.keys().next().value
      if (oldestKey) fontBase64Cache.delete(oldestKey)
    }

    fontBase64Cache.set(url, dataUrl)
    return dataUrl
  } catch (error) {
    console.warn('[fontEmbedding] 载入字体失败:', url, error)
    return null
  }
}

/**
 * 根据输入的文本字符集，动态筛选并内联命中的 LXGW WenKai Lite 字体分包为 Base64 @font-face CSS
 *
 * @param {string} text - 目标文本
 * @returns {Promise<string>}
 */
export const getMatchedWenkaiFontCss = async (text) => {
  if (!text || typeof text !== 'string') return ''
  await ensureWenkaiFontLoaded()

  const { rules, intervals } = getWenkaiFontIndex()
  if (!rules.length) return ''

  const matchedRuleIndices = new Set()
  const seenCodePoints = new Set()
  for (const char of text) {
    const cp = char.codePointAt(0)
    if (seenCodePoints.has(cp)) continue
    seenCodePoints.add(cp)
    const ruleIdx = findRuleIndexByCodePoint(intervals, cp)
    if (ruleIdx !== -1) matchedRuleIndices.add(ruleIdx)
  }

  if (matchedRuleIndices.size === 0) return ''

  const fontFaceCssList = await Promise.all(
    Array.from(matchedRuleIndices, async (ruleIdx) => {
      const rule = rules[ruleIdx]
      const dataUrl = await fetchFontAsBase64(rule.url)
      if (!dataUrl) return ''
      return `@font-face {
        font-family: 'LXGW WenKai Lite';
        src: url('${dataUrl}') format('woff2');
        font-style: normal;
        font-weight: 400;
        unicode-range: ${rule.unicodeRange};
      }`
    })
  )

  return fontFaceCssList.filter(Boolean).join('\n')
}
