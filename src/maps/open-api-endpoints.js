/**
 * Static metadata, parameter definitions, response field schemas, and snippet generators
 * for the 4 public /api/v1/* endpoints. Kept outside Vue reactivity for minimal overhead.
 */

const SERIES_ID_DESC = '系列 ID，如 5hy'

const GAME_TYPE_OPTIONS = [
  { value: '', label: '全部（不限）' },
  { value: 'ws', label: 'ws' },
  { value: 'wsr', label: 'wsr' },
  { value: 'wsc', label: 'wsc' },
]

const buildQueryString = (params) => {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    const val = v == null ? '' : String(v).trim()
    if (val) qs.set(k, val)
  }
  const str = qs.toString()
  return str ? `?${str}` : ''
}

export const OPEN_API_ENDPOINTS = [
  {
    id: 'my-decks',
    method: 'GET',
    path: '/api/v1/decks',
    summary: '获取我的云端卡组列表',
    defaultParams: {
      game_type: 'ws',
      limit: '10',
      series: '',
      tags: '',
      cursor: '',
    },
    params: [
      {
        name: 'game_type',
        type: 'string',
        required: false,
        desc: '游戏类型：ws / wsr / wsc',
        options: GAME_TYPE_OPTIONS,
      },
      {
        name: 'series',
        type: 'string',
        required: false,
        desc: SERIES_ID_DESC,
        placeholder: '如 5hy',
      },
      {
        name: 'tags',
        type: 'string',
        required: false,
        desc: '标签筛选，逗号分隔，如 赛场向,娱乐',
        placeholder: '如 赛场向,娱乐',
      },
      {
        name: 'limit',
        type: 'number',
        required: false,
        desc: '每页数量（1–20，默认 20）',
        placeholder: '20',
      },
      {
        name: 'cursor',
        type: 'string',
        required: false,
        desc: '分页游标（取自 pagination.next_cursor）',
        placeholder: '分页游标',
      },
    ],
    responseFields: [
      { name: 'data', type: 'object[]', desc: '卡组列表' },
      { name: 'data[].key', type: 'string', desc: '卡组分享代码' },
      { name: 'data[].deck_name', type: 'string', desc: '卡组名称' },
      { name: 'data[].series_id', type: 'string', desc: '所属系列 ID' },
      { name: 'data[].game_type', type: 'string', desc: '游戏类型（ws / wsr / wsc）' },
      { name: 'data[].cover_card_id', type: 'string | null', desc: '封面卡号' },
      { name: 'data[].tags', type: 'string[]', desc: '卡组标签列表' },
      { name: 'pagination.limit', type: 'number', desc: '当前页上限' },
      {
        name: 'pagination.next_cursor',
        type: 'string | null',
        desc: '下一页游标（无更多时为 null）',
      },
      { name: 'pagination.has_more', type: 'boolean', desc: '是否存在下一页' },
    ],
    samplePath: '/decks?game_type=ws&limit=10',
  },
  {
    id: 'gallery-decks',
    method: 'GET',
    path: '/api/v1/gallery/decks',
    summary: '获取卡组广场列表',
    defaultParams: {
      game_type: 'ws',
      series: '',
      sort: 'newest',
      limit: '10',
      cursor: '',
    },
    params: [
      {
        name: 'game_type',
        type: 'string',
        required: false,
        desc: '游戏类型：ws / wsr / wsc',
        options: GAME_TYPE_OPTIONS,
      },
      {
        name: 'series',
        type: 'string',
        required: false,
        desc: SERIES_ID_DESC,
        placeholder: '如 5hy',
      },
      {
        name: 'sort',
        type: 'string',
        required: false,
        desc: '排序：newest（最新）/ rating_desc（评分高→低）',
        options: [
          { value: 'newest', label: 'newest（最新）' },
          { value: 'rating_desc', label: 'rating_desc（评分高→低）' },
        ],
      },
      {
        name: 'limit',
        type: 'number',
        required: false,
        desc: '每页数量（1–20，默认 20）',
        placeholder: '20',
      },
      {
        name: 'cursor',
        type: 'string',
        required: false,
        desc: '分页游标（取自 pagination.next_cursor）',
        placeholder: '分页游标',
      },
    ],
    responseFields: [
      { name: 'data', type: 'object[]', desc: '广场卡组列表' },
      { name: 'data[].key', type: 'string', desc: '卡组分享代码' },
      { name: 'data[].deck_name', type: 'string', desc: '卡组名称' },
      { name: 'data[].series_id', type: 'string', desc: '所属系列 ID' },
      { name: 'data[].game_type', type: 'string', desc: '游戏类型（ws / wsr / wsc）' },
      { name: 'data[].cover_card_id', type: 'string | null', desc: '封面卡号' },
      { name: 'data[].climax_card_ids', type: 'string[]', desc: '高潮卡号列表' },
      { name: 'data[].rating_avg', type: 'number', desc: '平均评分' },
      { name: 'data[].rating_count', type: 'number', desc: '评分人数' },
      { name: 'data[].tournament_type', type: 'string | null', desc: '赛事类型' },
      { name: 'data[].participant_count', type: 'string | null', desc: '参赛人数规模' },
      { name: 'data[].placement', type: 'string | null', desc: '赛事名次' },
      { name: 'data[].article_link', type: 'string | null', desc: '攻略文章链接' },
      { name: 'pagination', type: 'object', desc: '分页信息（limit / next_cursor / has_more）' },
    ],
    samplePath: '/gallery/decks?game_type=ws&sort=newest&limit=10',
  },
  {
    id: 'deck-detail',
    method: 'GET',
    path: '/api/v1/decks/:key',
    summary: '通过分享代码获取卡组详情',
    defaultParams: {
      key: '',
    },
    params: [
      {
        name: 'key',
        type: 'string',
        required: true,
        desc: '路径参数：卡组分享代码',
        placeholder: '输入分享代码 key',
      },
    ],
    responseFields: [
      { name: 'data.key', type: 'string', desc: '卡组分享代码' },
      { name: 'data.deck_name', type: 'string', desc: '卡组名称' },
      { name: 'data.series_id', type: 'string', desc: '所属系列 ID' },
      { name: 'data.game_type', type: 'string', desc: '游戏类型（ws / wsr / wsc）' },
      { name: 'data.cover_card_id', type: 'string | null', desc: '封面卡号' },
      { name: 'data.total_cards', type: 'number', desc: '卡组总张数' },
      { name: 'data.cards', type: 'object[]', desc: '卡片构成列表' },
      { name: 'data.cards[].id', type: 'string', desc: '卡号' },
      { name: 'data.cards[].quantity', type: 'number', desc: '投入数量' },
    ],
    samplePath: '/decks/gal9K2mP7xQ1',
  },
  {
    id: 'cards',
    method: 'GET',
    path: '/api/v1/cards',
    summary: '查询单卡或批量卡片效果',
    defaultParams: {
      id: '5HY/W101-001',
      ids: '',
    },
    params: [
      {
        name: 'id',
        type: 'string',
        required: false,
        desc: '卡号, 如 5HY/W101-001OFR',
        placeholder: '如 5HY/W101-001',
      },
      {
        name: 'ids',
        type: 'string',
        required: false,
        desc: '批量卡号，逗号分隔（单次最多 15 张，计 1 次额度）',
        placeholder: '如 5HY/W101-001,OS01/R01-001,BD/WZ01-126',
      },
    ],
    responseFields: [
      {
        name: 'data',
        type: 'object | object[]',
        desc: '单卡查询返回卡片对象；批量查询返回卡片对象数组',
      },
      { name: 'not_found', type: 'string[]', desc: '仅批量查询返回，未命中的卡号列表' },
      { name: 'id', type: 'string', desc: '卡号' },
      { name: 'rarity', type: 'string | null', desc: '稀有度' },
      { name: 'game', type: 'string', desc: '自动识别的游戏类型（ws / wsr / wsc）' },
      { name: 'name', type: 'string', desc: '卡名' },
      { name: 'product_name', type: 'string', desc: '所属商品名称' },
      { name: 'type', type: 'string', desc: '卡片种类（角色卡 / 事件卡 / 高潮卡）' },
      { name: 'level', type: 'number | string', desc: '等级' },
      { name: 'power', type: 'number | string', desc: '战斗力' },
      { name: 'cost', type: 'number | string', desc: '费用' },
      { name: 'trait', type: 'string[]', desc: '特征列表' },
      { name: 'color', type: 'string', desc: '颜色' },
      { name: 'soul', type: 'number | string', desc: '灵魂值' },
      { name: 'trigger_soul_count', type: 'number', desc: '触发灵魂数' },
      {
        name: 'effect',
        type: 'string',
        desc: '纯文本效果（换行符 \\n，触发图标转为 [choice] 等标记）',
      },
      { name: 'link', type: 'string[]', desc: '关联卡号列表' },
    ],
    samplePath: '/cards?id=5HY/W101-001',
  },
]

/**
 * Build an actual request path (relative to /api/v1) from playground form values.
 * @param {typeof OPEN_API_ENDPOINTS[number]} endpoint
 * @param {Record<string, string>} values
 * @returns {{ path: string, error: string | null }}
 */
export const buildPlaygroundRequestPath = (endpoint, values) => {
  if (endpoint.id === 'deck-detail') {
    const key = values.key?.trim()
    if (!key) return { path: '', error: '请输入卡组分享代码 key' }
    return { path: `/decks/${encodeURIComponent(key)}`, error: null }
  }

  if (endpoint.id === 'cards') {
    const id = values.id?.trim()
    const ids = values.ids?.trim()
    if (!id && !ids) return { path: '', error: '请填写 id 或 ids 参数' }
    const query = ids ? { ids } : { id }
    return { path: `/cards${buildQueryString(query)}`, error: null }
  }

  const basePath = endpoint.path.replace(/^\/api\/v1/, '')
  return { path: `${basePath}${buildQueryString(values)}`, error: null }
}

/**
 * Generate code snippets for cURL, JavaScript (fetch), and Python (requests).
 * Never embeds real API keys; always uses `<YOUR_API_KEY>` placeholder.
 * @param {'curl' | 'js' | 'python'} lang
 * @param {string} baseUrl
 * @param {string} requestPath
 * @returns {string}
 */
export const buildCodeSnippet = (lang, baseUrl, requestPath) => {
  const url = `${baseUrl}${requestPath}`

  if (lang === 'js') {
    return `const res = await fetch("${url}", {\n  headers: {\n    "Authorization": "Bearer <YOUR_API_KEY>",\n    "Accept": "application/json"\n  }\n})\nconst json = await res.json()\nconsole.log(json)`
  }

  if (lang === 'python') {
    return `import requests\n\nres = requests.get(\n    "${url}",\n    headers={\n        "Authorization": "Bearer <YOUR_API_KEY>",\n        "Accept": "application/json",\n    },\n    timeout=10,\n)\nprint(res.json())`
  }

  return `curl -X GET \\\n  "${url}" \\\n  -H "Authorization: Bearer <YOUR_API_KEY>" \\\n  -H "Accept: application/json"`
}
