<template>
  <v-container fluid class="open-api-view pa-0 h-100 d-flex flex-column">
    <div
      class="open-api-scroll h-100 overflow-y-auto themed-scrollbar"
      :style="smAndUp ? { '--sb-margin-top': '27px' } : undefined"
    >
      <div class="open-api-shell" :class="{ 'open-api-shell--mobile': !smAndUp }">
        <!-- Top Overview Card: Platform Identity + Today's Quota -->
        <header class="oa-card oa-hero" :class="cardSurfaceClass">
          <div class="oa-hero-brand">
            <v-icon
              :icon="apiIcon"
              color="light-blue-accent-3"
              :size="smAndUp ? 77 : 56"
              class="oa-brand-icon"
              aria-hidden="true"
            />
            <div class="oa-brand-copy">
              <h1 class="oa-title">U-CLIMAX 开发平台</h1>
              <div class="oa-base-row">
                <span class="oa-muted">Base URL:</span>
                <code class="oa-url-pill">{{ publicApiBaseUrl }}</code>
                <button
                  type="button"
                  class="oa-pill-btn"
                  @click="copyText(publicApiBaseUrl, 'Base URL 已复制')"
                >
                  复制
                </button>
              </div>
              <p class="oa-meta-line">认证：Bearer / X-API-Key · 每日 00:00 (UTC+8) 重置</p>
            </div>
          </div>

          <div class="oa-hero-quota">
            <span class="oa-muted">今日额度</span>

            <div class="oa-quota-nums">
              <div class="oa-quota-count">
                <strong>{{ formattedUsed }}</strong>
                <span class="font-DINCond"
                  >/ {{ quota.unlimited ? '无限制' : formattedLimit }}</span
                >
              </div>
              <span class="oa-quota-pct">{{ quotaPercentText }}</span>
            </div>

            <div
              class="oa-progress"
              role="progressbar"
              :aria-valuenow="quotaPercentNum"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div class="oa-progress-fill" :style="{ width: `${quotaPercentNum}%` }" />
            </div>

            <p class="oa-meta-line">
              <template v-if="quota.unlimited">
                无限制配额 · 今日已消耗 {{ formattedUsed }} 点
              </template>
              <template v-else>
                剩余 {{ formattedRemaining }} 点 · 下次重置 {{ resetCountdown }} (UTC+8)
              </template>
            </p>
          </div>
        </header>

        <!-- Main Grid (Desktop: Left Docs + Right Key & Specs; Mobile: Key -> Specs -> Docs) -->
        <div class="oa-grid">
          <!-- Left Primary Column: Quick Start & Independent Multi-Expand Accordions -->
          <section class="oa-card oa-docs" :class="cardSurfaceClass" aria-label="开放接口文档">
            <div class="oa-docs-eyebrow">
              <span class="oa-docs-logo" aria-hidden="true" />
              · 使用文档与代码示例
            </div>
            <h2 class="oa-section-title">快速上手</h2>

            <div class="oa-callout">
              <p class="oa-callout-text">
                调用时需在请求头携带 API Key（支持 <code>Authorization: Bearer</code> 或
                <code>X-API-Key</code>）：
              </p>
              <div class="oa-header-pill themed-scrollbar scrollbar-gutter-auto">
                <code>Authorization: Bearer &lt;YOUR_API_KEY&gt;</code>
              </div>
              <p class="oa-caption">
                限流响应头：X-RateLimit-Limit · X-RateLimit-Remaining · X-RateLimit-Reset
              </p>
            </div>

            <h3 class="oa-list-heading">接口清单</h3>

            <div class="oa-accordion">
              <article
                v-for="ep in OPEN_API_ENDPOINTS"
                :key="ep.id"
                class="oa-ep"
                :class="{ 'oa-ep--open': openEndpoints[ep.id] }"
              >
                <button
                  type="button"
                  class="oa-ep-trigger"
                  :aria-expanded="Boolean(openEndpoints[ep.id])"
                  @click="openEndpoints[ep.id] = !openEndpoints[ep.id]"
                >
                  <span class="oa-ep-method">{{ ep.method }}</span>
                  <code class="oa-ep-path">{{ ep.path }}</code>
                  <span class="oa-ep-summary">{{ ep.summary }}</span>
                  <v-icon
                    :icon="openEndpoints[ep.id] ? 'i-mdi:chevron-up' : 'i-mdi:chevron-down'"
                    size="18"
                    class="oa-ep-chevron"
                  />
                </button>

                <!-- Lazy-mounted body: unmounted when collapsed to minimize DOM -->
                <div v-if="openEndpoints[ep.id]" class="oa-ep-body">
                  <div class="oa-subhead">请求参数</div>
                  <div class="oa-table-wrap themed-scrollbar scrollbar-gutter-auto">
                    <table class="oa-table">
                      <thead>
                        <tr>
                          <th>参数名</th>
                          <th>类型</th>
                          <th>必填</th>
                          <th>说明</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="param in ep.params" :key="param.name">
                          <td>
                            <code>{{ param.name }}</code>
                          </td>
                          <td class="oa-muted">{{ param.type }}</td>
                          <td>
                            <span
                              class="oa-req-tag"
                              :class="param.required ? 'oa-req-tag--yes' : 'oa-req-tag--no'"
                            >
                              {{ param.required ? '必填' : '选填' }}
                            </span>
                          </td>
                          <td class="oa-muted">
                            <span>{{ param.desc }}</span>
                            <button
                              v-if="param.name === 'series'"
                              type="button"
                              class="oa-pill-btn oa-pill-btn--inline"
                              @click="openSeriesDialog"
                            >
                              查看对照表
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div class="oa-subhead">返回字段</div>
                  <div class="oa-table-wrap themed-scrollbar scrollbar-gutter-auto">
                    <table class="oa-table">
                      <thead>
                        <tr>
                          <th>字段</th>
                          <th>类型</th>
                          <th>说明</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="field in ep.responseFields" :key="field.name">
                          <td>
                            <code>{{ field.name }}</code>
                          </td>
                          <td class="oa-muted">{{ field.type }}</td>
                          <td class="oa-muted">{{ field.desc }}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div class="oa-code-bar">
                    <div class="oa-code-bar-left">
                      <span class="oa-subhead oa-subhead--inline">代码示例</span>
                      <div class="oa-seg" role="tablist" aria-label="代码语言切换">
                        <button
                          v-for="tab in CODE_LANGS"
                          :key="tab.value"
                          type="button"
                          role="tab"
                          :aria-selected="activeLang === tab.value"
                          class="oa-seg-btn"
                          :class="{ 'oa-seg-btn--active': activeLang === tab.value }"
                          @click="activeLang = tab.value"
                        >
                          {{ tab.label }}
                        </button>
                      </div>
                    </div>

                    <div class="oa-code-bar-actions">
                      <button
                        type="button"
                        class="oa-pill-btn"
                        :class="{ 'oa-pill-btn--primary-soft': playgroundOpen[ep.id] }"
                        @click="playgroundOpen[ep.id] = !playgroundOpen[ep.id]"
                      >
                        {{ playgroundOpen[ep.id] ? '收起试用' : '在线试用' }}
                      </button>
                      <button
                        type="button"
                        class="oa-pill-btn"
                        @click="copyText(getSnippet(ep), '代码示例已复制')"
                      >
                        复制代码
                      </button>
                    </div>
                  </div>

                  <pre
                    class="oa-code-block themed-scrollbar scrollbar-gutter-auto"
                  ><code>{{ getSnippet(ep) }}</code></pre>

                  <!-- Lazy-mounted Try-It Playground (never autofilled) -->
                  <div v-if="playgroundOpen[ep.id]" class="oa-playground">
                    <div class="oa-pg-head">
                      <strong>在线试用</strong>
                    </div>

                    <label class="oa-pg-field oa-pg-field--full">
                      <span>API Key</span>
                      <input
                        v-model="playgroundKey"
                        type="text"
                        name="open-api-test-key"
                        autocomplete="off"
                        autocapitalize="off"
                        autocorrect="off"
                        spellcheck="false"
                        data-1p-ignore
                        data-lpignore="true"
                        class="oa-input"
                        placeholder="请粘贴你保存的 API Key"
                      />
                    </label>

                    <div class="oa-pg-params">
                      <label v-for="param in ep.params" :key="param.name" class="oa-pg-field">
                        <span>
                          {{ param.name }}
                          <em v-if="param.required" class="oa-pg-req">*</em>
                        </span>
                        <select
                          v-if="param.options"
                          v-model="playgroundParams[ep.id][param.name]"
                          class="oa-input"
                        >
                          <option v-for="opt in param.options" :key="opt.value" :value="opt.value">
                            {{ opt.label }}
                          </option>
                        </select>
                        <input
                          v-else
                          v-model="playgroundParams[ep.id][param.name]"
                          type="text"
                          autocomplete="off"
                          class="oa-input"
                          :placeholder="param.placeholder || ''"
                        />
                      </label>
                    </div>

                    <div class="oa-pg-actions">
                      <v-btn
                        color="primary"
                        rounded="pill"
                        size="small"
                        class="text-none"
                        :loading="Boolean(playgroundLoading[ep.id])"
                        @click="runPlayground(ep)"
                      >
                        发送请求
                      </v-btn>
                      <span v-if="playgroundResult[ep.id]" class="oa-pg-status">
                        <span
                          class="oa-status-badge"
                          :class="
                            playgroundResult[ep.id].ok
                              ? 'oa-status-badge--ok'
                              : 'oa-status-badge--err'
                          "
                        >
                          HTTP {{ playgroundResult[ep.id].status }}
                        </span>
                        <span class="oa-caption">{{ playgroundResult[ep.id].durationMs }} ms</span>
                        <span v-if="playgroundResult[ep.id].remaining !== null" class="oa-caption">
                          剩余：{{ playgroundResult[ep.id].remaining }}
                        </span>
                      </span>
                    </div>

                    <pre
                      v-if="playgroundResult[ep.id]"
                      class="oa-code-block oa-code-block--response themed-scrollbar"
                    ><code>{{ playgroundResult[ep.id].body }}</code></pre>
                  </div>
                </div>
              </article>
            </div>
          </section>

          <!-- Right Card 1: API Key Management (strict one-time display, zero residual storage) -->
          <section class="oa-card oa-key-card" :class="cardSurfaceClass" aria-label="API Key 管理">
            <!-- State 1: Newly generated (one-time full key display; purged immediately on dismiss) -->
            <template v-if="keyCardState === 'created' && oneTimeRawKey">
              <div class="oa-card-top">
                <span class="oa-micro-label">KEY_AUTH</span>
                <span class="oa-state-pill oa-state-pill--active">● 新密钥已就绪</span>
              </div>
              <h2 class="oa-card-title">新 API Key 已生成</h2>

              <div class="oa-new-key-box">
                <p class="oa-new-key-warn">请立即复制保存，关闭后将永久无法再次查看：</p>
                <div class="oa-new-key-value">
                  <code>{{ oneTimeRawKey }}</code>
                </div>
              </div>

              <div class="oa-btn-pair mt-4">
                <v-btn
                  variant="tonal"
                  rounded="pill"
                  class="oa-btn-half text-none"
                  @click="copyText(oneTimeRawKey, 'API Key 已复制')"
                >
                  复制密钥
                </v-btn>
                <v-btn
                  color="primary"
                  rounded="pill"
                  class="oa-btn-half text-none"
                  @click="dismissNewKey"
                >
                  我已保存
                </v-btn>
              </div>
            </template>

            <!-- State 2: Inline confirmation for regenerating key -->
            <template v-else-if="keyCardState === 'confirm'">
              <div class="oa-card-top">
                <span class="oa-micro-label">KEY_AUTH · 二次确认</span>
              </div>
              <h2 class="oa-card-title">确认重新生成 Key?</h2>
              <p class="oa-confirm-desc">
                重新生成后，旧密钥将立即失效，已接入的服务需同步更换新密钥。
              </p>

              <div class="oa-btn-pair mt-5">
                <v-btn
                  variant="tonal"
                  rounded="pill"
                  class="oa-btn-half text-none"
                  :disabled="keyMutating"
                  @click="keyCardState = 'default'"
                >
                  取消
                </v-btn>
                <v-btn
                  color="primary"
                  rounded="pill"
                  class="oa-btn-half text-none"
                  :loading="keyMutating"
                  @click="generateKey"
                >
                  确认重新生成
                </v-btn>
              </div>
            </template>

            <!-- State 3: Empty (No key generated yet) -->
            <template v-else-if="!keyInfo.hasKey">
              <div class="oa-card-top">
                <span class="oa-micro-label">KEY_AUTH</span>
                <span class="oa-state-pill oa-state-pill--empty">未生成</span>
              </div>
              <h2 class="oa-card-title">API Key 管理</h2>

              <div class="oa-key-field oa-key-field--empty">
                {{ keyLoading ? '正在加载密钥状态...' : '尚未生成 API Key' }}
              </div>

              <v-btn
                block
                color="primary"
                rounded="pill"
                size="large"
                class="mt-4 text-none"
                :loading="keyMutating"
                :disabled="keyLoading"
                @click="generateKey"
              >
                + 生成 API Key
              </v-btn>
            </template>

            <!-- State 4: Active / Disabled Key Management (masked only, no eye/copy buttons) -->
            <template v-else>
              <div class="oa-card-top">
                <span class="oa-micro-label">KEY_AUTH</span>
                <span
                  class="oa-state-pill"
                  :class="keyInfo.isActive ? 'oa-state-pill--active' : 'oa-state-pill--disabled'"
                >
                  ● {{ keyInfo.isActive ? '已启用' : '已停用' }}
                </span>
              </div>
              <h2 class="oa-card-title">API Key 管理</h2>

              <div class="oa-key-field">
                <code class="oa-key-text">{{ keyInfo.maskedKey }}</code>
              </div>

              <p class="oa-key-hint">密钥仅在生成时完整显示一次，请妥善保管。</p>

              <div class="oa-btn-pair mt-4">
                <v-btn
                  color="primary"
                  rounded="pill"
                  class="oa-btn-half text-none"
                  :disabled="keyMutating"
                  @click="keyCardState = 'confirm'"
                >
                  重新生成 Key
                </v-btn>
                <v-btn
                  variant="tonal"
                  rounded="pill"
                  class="oa-btn-half text-none"
                  :loading="keyMutating"
                  @click="toggleKeyActive"
                >
                  {{ keyInfo.isActive ? '停用密钥' : '启用密钥' }}
                </v-btn>
              </div>
            </template>
          </section>

          <!-- Right Card 2: Quick Reference Specs -->
          <section
            class="oa-card oa-specs-card"
            :class="cardSurfaceClass"
            aria-label="调用规范速览"
          >
            <span class="oa-micro-label">QUICK_REF</span>
            <h2 class="oa-card-title">调用规范速览</h2>

            <dl class="oa-specs-list">
              <div>
                <dt>请求协议</dt>
                <dd>HTTPS</dd>
              </div>
              <div>
                <dt>数据格式</dt>
                <dd>application/json</dd>
              </div>
              <div>
                <dt>每日限额</dt>
                <dd>{{ quota.unlimited ? '无限制' : `${formattedLimit} 点 / 日` }}</dd>
              </div>
              <div>
                <dt>速率限制</dt>
                <dd>{{ quota.burstLimit ? `${quota.burstLimit} 次 / 分钟` : '无限制' }}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>

    <v-dialog v-model="seriesDialogOpen" max-width="640">
      <v-card v-if="seriesDialogOpen" class="rounded-2lg pa-5">
        <div class="d-flex align-center justify-space-between ga-2 mb-3">
          <h3 class="text-subtitle-1 font-weight-bold ma-0">系列 ID 对照表 (JSON)</h3>
          <v-btn
            icon="i-mdi:close"
            variant="text"
            size="small"
            density="comfortable"
            aria-label="关闭"
            @click="seriesDialogOpen = false"
          />
        </div>

        <div class="d-flex ga-1 mb-3">
          <v-btn
            v-for="tab in SERIES_GAME_TABS"
            :key="tab.value"
            size="x-small"
            rounded="pill"
            class="text-none"
            :variant="seriesDialogGame === tab.value ? 'tonal' : 'text'"
            :color="seriesDialogGame === tab.value ? 'primary' : undefined"
            @click="seriesDialogGame = tab.value"
          >
            {{ tab.label }}
          </v-btn>
        </div>

        <div class="oa-series-pre-wrap">
          <v-btn
            icon="i-mdi:content-copy"
            size="small"
            density="comfortable"
            variant="text"
            class="oa-series-copy"
            aria-label="复制 JSON"
            :disabled="!seriesJsonText"
            @click="copyText(seriesJsonText, '系列 ID 对照表已复制')"
          />
          <pre
            class="oa-series-pre themed-scrollbar"
          ><code>{{ seriesMapLoading ? '正在加载系列对照表...' : seriesJsonText }}</code></pre>
        </div>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<script setup>
import { ref, shallowRef, reactive, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import { useSeoMeta } from '@unhead/vue'
import { useAuthStore } from '@/stores/auth'
import { useUIStore } from '@/stores/ui'
import { useSnackbar } from '@/composables/useSnackbar'
import { apiFetch, getWebsiteUrl } from '@/utils/api'
import { writeText } from '@/utils/clipboard'
import apiIcon from '@/assets/ui/api.svg'
import {
  OPEN_API_ENDPOINTS,
  buildCodeSnippet,
  buildPlaygroundRequestPath,
} from '@/maps/open-api-endpoints.js'

definePage({
  name: 'OpenApi',
  meta: {
    group: 'toolbox',
    requiresAuth: true,
  },
})

useSeoMeta({
  title: '开发平台 | U-CLIMAX',
  description: 'U-CLIMAX 开发平台开放 API 接口。',
})

const CODE_LANGS = [
  { label: 'cURL', value: 'curl' },
  { label: 'JavaScript', value: 'js' },
  { label: 'Python', value: 'python' },
]

const SERIES_GAME_TABS = [
  { label: '全部', value: 'all' },
  { label: 'WS', value: 'ws' },
  { label: 'WSR', value: 'wsr' },
  { label: 'WSC', value: 'wsc' },
]

const router = useRouter()
const { smAndUp } = useDisplay()
const authStore = useAuthStore()
const uiStore = useUIStore()
const { triggerSnackbar } = useSnackbar()

const publicApiBaseUrl = computed(() => `${getWebsiteUrl()}/api/v1`)
const cardSurfaceClass = computed(() => (uiStore.backgroundImage ? 'oa-card--glass' : undefined))

// --- Key & Quota State ---
const keyLoading = ref(false)
const keyMutating = ref(false)
const keyCardState = ref('default') // 'default' | 'confirm' | 'created'
const oneTimeRawKey = ref('') // Strictly one-time display; purged immediately on dismiss or unmount

const keyInfo = ref({
  hasKey: false,
  maskedKey: null,
  isActive: false,
})

const isUnlimitedRole = authStore.userRole === 2 || authStore.userRole === 4
const quota = ref({
  used: 0,
  limit: isUnlimitedRole ? null : authStore.userRole === 1 ? 5000 : 100,
  remaining: isUnlimitedRole ? null : authStore.userRole === 1 ? 5000 : 100,
  unlimited: isUnlimitedRole,
  resetAt: 0,
  burstLimit: isUnlimitedRole ? null : 60,
})

// --- Docs & Independent Multi-Expand Playground State ---
const openEndpoints = reactive({})
const activeLang = ref('curl')
const playgroundKey = ref('')
const playgroundOpen = reactive({})
const playgroundLoading = reactive({})
const playgroundResult = reactive({})
const playgroundParams = reactive(
  Object.fromEntries(OPEN_API_ENDPOINTS.map((ep) => [ep.id, { ...ep.defaultParams }]))
)

// --- Series ID Reference Dialog (lazy-loaded seriesMap & memoized JSON by game tab) ---
const seriesDialogOpen = ref(false)
const seriesDialogGame = ref('all')
const seriesMapData = shallowRef(null)
const seriesMapLoading = ref(false)
const seriesJsonCache = new Map()

const openSeriesDialog = async () => {
  seriesDialogOpen.value = true
  if (seriesMapData.value || seriesMapLoading.value) return
  seriesMapLoading.value = true
  try {
    const { seriesMap } = await import('@/maps/series-map.js')
    seriesMapData.value = seriesMap
  } catch (err) {
    console.error('Failed to load series map:', err)
    triggerSnackbar('系列对照表加载失败，请重试', 'error')
    seriesDialogOpen.value = false
  } finally {
    seriesMapLoading.value = false
  }
}

const seriesJsonText = computed(() => {
  if (!seriesDialogOpen.value || !seriesMapData.value) return ''
  const game = seriesDialogGame.value
  const cached = seriesJsonCache.get(game)
  if (cached) return cached

  const result = {}
  for (const [id, info] of Object.entries(seriesMapData.value)) {
    if (game === 'all' || info.game === game) {
      result[id] = info.name.replace(/^\[cn\]/, '')
    }
  }
  const formatted = JSON.stringify(result, null, 2)
  seriesJsonCache.set(game, formatted)
  return formatted
})

// --- Countdown Clock (only runs when quota is finite) ---
const nowSec = ref(Math.floor(Date.now() / 1000))
let countdownTimer = null

const syncCountdownTimer = () => {
  if (quota.value.unlimited) {
    if (countdownTimer !== null) {
      clearInterval(countdownTimer)
      countdownTimer = null
    }
  } else if (countdownTimer === null) {
    nowSec.value = Math.floor(Date.now() / 1000)
    countdownTimer = window.setInterval(() => {
      nowSec.value = Math.floor(Date.now() / 1000)
    }, 1000)
  }
}

const formattedUsed = computed(() => quota.value.used.toLocaleString('en-US'))
const formattedLimit = computed(() =>
  quota.value.limit !== null ? quota.value.limit.toLocaleString('en-US') : '无限制'
)
const formattedRemaining = computed(() =>
  quota.value.remaining !== null ? quota.value.remaining.toLocaleString('en-US') : '无限制'
)

const quotaPercentNum = computed(() => {
  if (quota.value.unlimited || !quota.value.limit) return 0
  return Math.min(100, Number(((quota.value.used / quota.value.limit) * 100).toFixed(1)))
})

const quotaPercentText = computed(() =>
  quota.value.unlimited ? '∞' : `${quotaPercentNum.value.toFixed(1)}%`
)

const resetCountdown = computed(() => {
  const diff = Math.max(0, (quota.value.resetAt || 0) - nowSec.value)
  if (!quota.value.resetAt) return '00:00:00'
  const h = String(Math.floor(diff / 3600)).padStart(2, '0')
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0')
  const s = String(diff % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
})

// --- Helpers & Actions ---
const getSnippet = (ep) => {
  const { path, error } = buildPlaygroundRequestPath(ep, playgroundParams[ep.id])
  return buildCodeSnippet(activeLang.value, publicApiBaseUrl.value, error ? ep.samplePath : path)
}

const copyText = async (text, successMsg) => {
  if (!text) return
  try {
    await writeText(text)
    triggerSnackbar(successMsg, 'success')
  } catch {
    triggerSnackbar('复制失败，请手动复制', 'error')
  }
}

const fetchKeyStatus = async () => {
  if (!authStore.token) return
  keyLoading.value = true
  try {
    const res = await apiFetch('/api/developer/key', {
      headers: { Authorization: `Bearer ${authStore.token}` },
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.error || '获取 API Key 状态失败')
    }
    const data = await res.json()
    keyInfo.value = {
      hasKey: Boolean(data.key?.hasKey),
      maskedKey: data.key?.maskedKey || null,
      isActive: Boolean(data.key?.isActive),
    }
    quota.value = data.quota
    syncCountdownTimer()
  } catch (err) {
    triggerSnackbar(err.message || '加载失败', 'error')
  } finally {
    keyLoading.value = false
  }
}

const generateKey = async () => {
  if (!authStore.token) return
  keyMutating.value = true
  try {
    const res = await apiFetch('/api/developer/key', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authStore.token}` },
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.error || '生成 API Key 失败')
    }
    const data = await res.json()
    keyInfo.value = {
      hasKey: true,
      maskedKey: data.key.maskedKey,
      isActive: true,
    }
    oneTimeRawKey.value = data.apiKey
    keyCardState.value = 'created'
    triggerSnackbar('新 API Key 已生成，请及时复制保存', 'success')
  } catch (err) {
    triggerSnackbar(err.message || '操作失败', 'error')
  } finally {
    keyMutating.value = false
  }
}

const dismissNewKey = () => {
  oneTimeRawKey.value = ''
  keyCardState.value = 'default'
}

const toggleKeyActive = async () => {
  if (!authStore.token || !keyInfo.value.hasKey) return
  const nextState = !keyInfo.value.isActive
  keyMutating.value = true
  try {
    const res = await apiFetch('/api/developer/key', {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${authStore.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ isActive: nextState }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.error || '更新密钥状态失败')
    }
    keyInfo.value.isActive = nextState
    triggerSnackbar(nextState ? 'API Key 已重新启用' : 'API Key 已停用', 'success')
  } catch (err) {
    triggerSnackbar(err.message || '操作失败', 'error')
  } finally {
    keyMutating.value = false
  }
}

const runPlayground = async (ep) => {
  const apiKey = playgroundKey.value.trim()
  if (!apiKey) {
    triggerSnackbar('请先粘贴你保存的 API Key', 'warning')
    return
  }

  const { path, error } = buildPlaygroundRequestPath(ep, playgroundParams[ep.id])
  if (error) {
    triggerSnackbar(error, 'warning')
    return
  }

  playgroundLoading[ep.id] = true
  const start = performance.now()
  try {
    const res = await apiFetch(`/api/v1${path}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    })
    const durationMs = Math.round(performance.now() - start)
    const rawText = await res.text()
    let formattedBody = rawText
    try {
      formattedBody = JSON.stringify(JSON.parse(rawText), null, 2)
    } catch {
      // keep raw text if non-JSON
    }

    const remainingHeader = res.headers.get('X-RateLimit-Remaining')
    const limitHeader = res.headers.get('X-RateLimit-Limit')
    const resetHeader = res.headers.get('X-RateLimit-Reset')

    playgroundResult[ep.id] = {
      ok: res.ok,
      status: res.status,
      durationMs,
      remaining: remainingHeader,
      body: formattedBody,
    }

    // Live-sync top quota widget from response headers
    if (remainingHeader !== null && remainingHeader !== 'unlimited' && limitHeader) {
      const lim = parseInt(limitHeader, 10)
      const rem = parseInt(remainingHeader, 10)
      if (Number.isFinite(lim) && Number.isFinite(rem)) {
        quota.value.limit = lim
        quota.value.remaining = rem
        quota.value.used = Math.max(0, lim - rem)
      }
    } else if (remainingHeader === 'unlimited') {
      if (ep.id === 'cards') {
        const uniqueIds = new Set()
        for (const part of playgroundParams[ep.id].id.split(',')) {
          const norm = part.trim().toUpperCase()
          if (norm) uniqueIds.add(norm)
        }
        quota.value.used += uniqueIds.size
      } else {
        quota.value.used += 1
      }
    }
    if (resetHeader) {
      const resetNum = parseInt(resetHeader, 10)
      if (Number.isFinite(resetNum)) quota.value.resetAt = resetNum
    }
  } catch (err) {
    playgroundResult[ep.id] = {
      ok: false,
      status: 0,
      durationMs: Math.round(performance.now() - start),
      remaining: null,
      body: err.message || '请求发送失败',
    }
  } finally {
    playgroundLoading[ep.id] = false
  }
}

// Redirect back to Home immediately if user logs out while viewing this auth-only page
watch(
  () => authStore.isAuthenticated,
  (loggedIn) => {
    if (!loggedIn) {
      oneTimeRawKey.value = ''
      playgroundKey.value = ''
      router.replace({ name: 'Home' })
    }
  }
)

onMounted(() => {
  fetchKeyStatus()
  syncCountdownTimer()
})

onUnmounted(() => {
  oneTimeRawKey.value = ''
  playgroundKey.value = ''
  seriesJsonCache.clear()
  if (countdownTimer !== null) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
})
</script>

<style scoped>
/* Theme Tokens */
.v-theme--light .open-api-view {
  --oa-surface: #ffffff;
  --oa-surface-soft: #f4f6fa;
  --oa-surface-open: linear-gradient(180deg, #f3f7ff 0%, #f8faff 100%);
  --oa-border: rgba(15, 23, 42, 0.08);
  --oa-border-open: rgba(0, 132, 255, 0.22);
  --oa-shadow: 0 4px 24px rgba(15, 23, 42, 0.05);
  --oa-text: #111827;
  --oa-muted: #64748b;
  --oa-code-bg: #11151d;
  --oa-code-text: #e2e8f0;
  --oa-accent: #0084ff;
  --oa-accent-soft: rgba(0, 132, 255, 0.1);
}

.v-theme--dark .open-api-view {
  --oa-surface: #1e212b;
  --oa-surface-soft: #262a36;
  --oa-surface-open: linear-gradient(180deg, rgba(0, 132, 255, 0.12) 0%, #222634 100%);
  --oa-border: rgba(255, 255, 255, 0.08);
  --oa-border-open: rgba(56, 161, 255, 0.35);
  --oa-shadow: 0 6px 28px rgba(0, 0, 0, 0.28);
  --oa-text: #f1f5f9;
  --oa-muted: #94a3b8;
  --oa-code-bg: #0c0f15;
  --oa-code-text: #e2e8f0;
  --oa-accent: #2f9bff;
  --oa-accent-soft: rgba(47, 155, 255, 0.16);
}

.open-api-shell {
  max-width: 1200px;
  margin: 0 auto;
  padding: 28px 20px 56px;
  color: var(--oa-text);
}

.open-api-shell--mobile {
  padding: 16px 12px 24px;
}

/* Shared Card */
.oa-card {
  background: var(--oa-surface);
  border: 1px solid var(--oa-border);
  border-radius: 24px;
  box-shadow: var(--oa-shadow);
  min-width: 0;
  max-width: 100%;
}

.oa-card--glass {
  background: color-mix(in srgb, var(--oa-surface) 84%, transparent);
  backdrop-filter: blur(16px);
}

/* Top Hero Banner */
.oa-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 24px;
  padding: 24px 28px;
  margin-bottom: 32px;
  align-items: center;
}

.oa-hero-brand {
  display: flex;
  align-items: center;
  gap: 18px;
  min-width: 0;
}

.oa-brand-icon {
  flex-shrink: 0;
}

.oa-brand-copy {
  min-width: 0;
}

.oa-title {
  font-size: 1.5rem;
  font-weight: 800;
  line-height: 1.25;
  margin: 0 0 6px;
  letter-spacing: -0.02em;
}

.oa-base-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 0.85rem;
  margin-bottom: 4px;
}

.oa-url-pill {
  background: var(--oa-surface-soft);
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.8rem;
  word-break: break-all;
}

.oa-meta-line {
  margin: 0;
  font-size: 0.78rem;
  color: var(--oa-muted);
}

.oa-hero-quota {
  padding-left: 24px;
  border-left: 1px solid var(--oa-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.oa-quota-nums {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.oa-quota-count strong,
.oa-quota-pct {
  font-family: 'DINCond-Black', sans-serif;
  font-weight: 400;
}

.oa-quota-count strong {
  font-size: 1.85rem;
  letter-spacing: -0.01em;
  margin-right: 4px;
}

.oa-quota-count span {
  font-size: 0.95rem;
  color: var(--oa-muted);
}

.oa-quota-pct {
  font-size: 1.05rem;
  color: var(--oa-accent);
}

.oa-progress {
  height: 7px;
  border-radius: 999px;
  background: var(--oa-surface-soft);
  overflow: hidden;
}

.oa-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #0084ff, #38bdf8);
  transition: width 0.35s ease;
}

/* Main Grid (visual spacing hierarchy: hero 32px > columns 24px > right sidebar cards 16px) */
.oa-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.85fr) minmax(300px, 1fr);
  grid-template-rows: auto 1fr;
  grid-template-areas:
    'docs key'
    'docs specs';
  column-gap: 24px;
  row-gap: 16px;
  align-items: start;
}

.oa-docs {
  grid-area: docs;
  padding: 22px 26px;
  align-self: stretch;
}

.oa-key-card {
  grid-area: key;
  padding: 22px 24px;
}

.oa-specs-card {
  grid-area: specs;
  padding: 22px 24px;
}

/* Docs Section */
.oa-docs-eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--oa-accent);
  line-height: 1;
}

.oa-docs-logo {
  display: inline-block;
  height: 16px;
  aspect-ratio: 1099 / 227;
  flex-shrink: 0;
  background-color: currentColor;
  -webkit-mask: url('@/assets/ui/title-default.webp') center / contain no-repeat;
  mask: url('@/assets/ui/title-default.webp') center / contain no-repeat;
}

.oa-section-title {
  font-size: 1.2rem;
  font-weight: 800;
  margin: 0 0 12px;
}

.oa-callout {
  background: var(--oa-surface-soft);
  border-radius: 18px;
  padding: 16px 18px;
  margin-bottom: 18px;
}

.oa-callout-text {
  margin: 0 0 10px;
  font-size: 0.86rem;
  line-height: 1.55;
}

.oa-header-pill {
  background: var(--oa-surface);
  border: 1px solid var(--oa-border);
  border-radius: 12px;
  padding: 8px 14px;
  font-size: 0.82rem;
  margin-bottom: 10px;
  overflow-x: auto;
  white-space: nowrap;
}

.oa-list-heading {
  font-size: 0.98rem;
  font-weight: 700;
  margin: 0 0 12px;
}

/* Accordion */
.oa-accordion {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.oa-ep {
  background: var(--oa-surface-soft);
  border: 1px solid transparent;
  border-radius: 18px;
  transition:
    border-color 0.2s ease,
    background 0.2s ease;
}

.oa-ep--open {
  background: var(--oa-surface-open);
  border-color: var(--oa-border-open);
}

.oa-ep-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 16px;
  background: transparent;
  border: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.oa-ep-method {
  min-width: 44px;
  height: 22px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--oa-accent);
  color: #ffffff;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.oa-ep-path {
  font-weight: 700;
  font-size: 0.88rem;
  flex-shrink: 0;
}

.oa-ep-summary {
  font-size: 0.82rem;
  color: var(--oa-muted);
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.oa-ep-chevron {
  color: var(--oa-muted);
  flex-shrink: 0;
}

.oa-ep-body {
  padding: 4px 18px 18px;
}

.oa-subhead {
  font-size: 0.8rem;
  font-weight: 700;
  margin: 4px 0 8px;
}

.oa-subhead--inline {
  margin: 0;
}

/* Parameter & Response Tables */
.oa-table-wrap {
  overflow-x: auto;
  margin-bottom: 16px;
}

.oa-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.82rem;
}

.oa-table th {
  text-align: left;
  font-weight: 600;
  color: var(--oa-muted);
  padding: 6px 8px;
  border-bottom: 1px solid var(--oa-border);
  white-space: nowrap;
}

.oa-table td {
  padding: 8px;
  border-bottom: 1px solid var(--oa-border);
  vertical-align: top;
}

.oa-table tr:last-child td {
  border-bottom: none;
}

.oa-req-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
  white-space: nowrap;
}

.oa-req-tag--yes {
  background: var(--oa-accent-soft);
  color: var(--oa-accent);
}

.oa-req-tag--no {
  background: var(--oa-surface);
  color: var(--oa-muted);
  border: 1px solid var(--oa-border);
}

/* Code Toolbar & Block */
.oa-code-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 10px;
}

.oa-code-bar-left,
.oa-code-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.oa-seg {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: var(--oa-surface);
  border: 1px solid var(--oa-border);
}

.oa-seg-btn {
  border: none;
  background: transparent;
  color: var(--oa-muted);
  font-size: 0.76rem;
  font-weight: 600;
  padding: 4px 12px;
  border-radius: 999px;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.oa-seg-btn--active {
  background: var(--oa-accent-soft);
  color: var(--oa-accent);
}

.oa-pill-btn {
  border: 1px solid var(--oa-border);
  background: var(--oa-surface);
  color: var(--oa-text);
  font-size: 0.76rem;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 999px;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.oa-pill-btn:hover {
  border-color: var(--oa-accent);
  color: var(--oa-accent);
}

.oa-pill-btn--primary-soft {
  background: var(--oa-accent-soft);
  border-color: transparent;
  color: var(--oa-accent);
}

.oa-pill-btn--inline {
  margin-left: 8px;
  padding: 2px 10px;
  font-size: 0.72rem;
  vertical-align: middle;
}

.oa-code-block,
.oa-series-pre {
  margin: 0;
  padding: 14px 16px;
  border-radius: 14px;
  background: var(--oa-code-bg, #11151d);
  color: var(--oa-code-text, #e2e8f0);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.78rem;
  line-height: 1.6;
  overflow-x: auto;
}

.oa-series-pre-wrap {
  position: relative;
}

.oa-series-copy {
  position: absolute;
  top: 8px;
  right: 12px;
  z-index: 1;
  color: #94a3b8;
}

.oa-series-copy:hover {
  color: #f8fafc;
}

.oa-series-pre {
  max-height: 60vh;
  overflow: auto;
}

.oa-code-block--response {
  margin-top: 12px;
  max-height: 320px;
  overflow: auto;
}

/* Inline Playground */
.oa-playground {
  margin-top: 14px;
  padding: 14px 16px;
  border-radius: 14px;
  background: var(--oa-surface);
  border: 1px solid var(--oa-border);
}

.oa-pg-head {
  font-size: 0.84rem;
  margin-bottom: 10px;
}

.oa-pg-params {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 10px;
}

.oa-pg-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.76rem;
  color: var(--oa-muted);
}

.oa-pg-field--full {
  width: 100%;
}

.oa-pg-req {
  color: #ef4444;
  font-style: normal;
}

.oa-input {
  width: 100%;
  padding: 7px 11px;
  border-radius: 10px;
  border: 1px solid var(--oa-border);
  background: var(--oa-surface-soft);
  color: var(--oa-text);
  font-size: 0.82rem;
  outline: none;
}

.oa-input:focus {
  border-color: var(--oa-accent);
}

.oa-pg-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
}

.oa-pg-status {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.oa-status-badge {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
}

.oa-status-badge--ok {
  background: rgba(16, 185, 129, 0.14);
  color: #10b981;
}

.oa-status-badge--err {
  background: rgba(239, 68, 68, 0.14);
  color: #ef4444;
}

/* Right Cards */
.oa-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.oa-micro-label {
  display: block;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--oa-muted);
  margin-bottom: 4px;
}

.oa-card-title {
  font-size: 1.08rem;
  font-weight: 800;
  margin: 0 0 14px;
}

.oa-state-pill {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  white-space: nowrap;
}

.oa-state-pill--active {
  background: var(--oa-accent-soft);
  color: var(--oa-accent);
}

.oa-state-pill--empty {
  background: var(--oa-surface-soft);
  color: var(--oa-muted);
}

.oa-state-pill--disabled {
  background: rgba(245, 158, 11, 0.14);
  color: #d97706;
}

.oa-key-field {
  display: flex;
  align-items: center;
  padding: 11px 14px;
  border-radius: 14px;
  background: var(--oa-surface-soft);
  font-size: 0.84rem;
}

.oa-key-field--empty {
  color: var(--oa-muted);
  justify-content: center;
  padding: 14px;
}

.oa-key-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.oa-key-hint {
  margin: 10px 0 0;
  font-size: 0.78rem;
  color: var(--oa-muted);
}

.oa-confirm-desc {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.6;
  color: var(--oa-muted);
}

.oa-new-key-box {
  background: var(--oa-accent-soft);
  border-radius: 16px;
  padding: 12px 14px;
}

.oa-new-key-warn {
  margin: 0 0 8px;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--oa-accent);
}

.oa-new-key-value {
  background: var(--oa-surface);
  border-radius: 10px;
  padding: 9px 12px;
  font-size: 0.78rem;
  word-break: break-all;
}

.oa-btn-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.oa-btn-half {
  width: 100%;
  min-width: 0;
}

/* Specs DL */
.oa-specs-list {
  margin: 0;
  display: flex;
  flex-direction: column;
}

.oa-specs-list > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--oa-border);
  font-size: 0.84rem;
}

.oa-specs-list > div:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.oa-specs-list dt {
  color: var(--oa-muted);
}

.oa-specs-list dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
}

.oa-muted {
  color: var(--oa-muted);
}

.oa-caption {
  margin: 0;
  font-size: 0.74rem;
  color: var(--oa-muted);
}

/* Responsive Breakpoints */
@media (max-width: 1023.98px) {
  .oa-hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
    padding: 20px;
    margin-bottom: 24px;
  }

  .oa-hero-quota {
    padding-left: 0;
    padding-top: 16px;
    border-left: none;
    border-top: 1px solid var(--oa-border);
  }

  .oa-grid {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto;
    grid-template-areas:
      'key'
      'specs'
      'docs';
  }
}

@media (max-width: 599.98px) {
  .oa-card {
    border-radius: 20px;
  }

  .oa-docs,
  .oa-key-card,
  .oa-specs-card {
    padding: 18px 16px;
  }

  .oa-title {
    font-size: 1.25rem;
  }

  .oa-ep-trigger {
    flex-wrap: wrap;
    row-gap: 6px;
  }

  .oa-ep-summary {
    flex-basis: 100%;
    white-space: normal;
    order: 4;
  }

  .oa-ep-chevron {
    margin-left: auto;
  }

  .oa-pg-params {
    grid-template-columns: 1fr;
  }
}
</style>
