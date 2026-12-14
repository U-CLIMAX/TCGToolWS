<template>
  <v-dialog v-model="model" max-width="760" content-class="hig-dialog-content" scrollable>
    <v-card class="hig-sheet" elevation="0">
      <!-- Header -->
      <header class="hig-header">
        <div>
          <h2 class="hig-title">充电须知</h2>
          <p class="hig-subtitle">赞助会员 <span class="hig-price">¥5 / 月</span> · 爱发电支付</p>
        </div>
        <button
          v-if="!generatedUrl"
          type="button"
          class="hig-close-btn"
          aria-label="关闭"
          @click="model = false"
        >
          <v-icon icon="i-mdi:close" size="16" />
        </button>
      </header>

      <!-- Body -->
      <v-card-text class="hig-body themed-scrollbar">
        <div class="hig-grid">
          <!-- Left Column: Inset Grouped Comparison List -->
          <section class="hig-column" aria-label="权益对比">
            <h3 class="hig-group-label">权益对比</h3>

            <div class="hig-group-card hig-perks-card">
              <div class="hig-perk-row hig-perk-head" aria-hidden="true">
                <span class="hig-perk-name">项目</span>
                <span class="hig-perk-free">一般用户</span>
                <span class="hig-perk-pro">赞助用户</span>
              </div>

              <div v-for="row in PERK_ROWS" :key="row.label" class="hig-perk-row">
                <span class="hig-perk-name">{{ row.label }}</span>
                <span
                  :class="['hig-perk-free', { 'hig-dash': !row.free }]"
                  :aria-label="row.free ? undefined : '不支持'"
                >
                  {{ row.free || '—' }}
                </span>
                <span class="hig-perk-pro">
                  <v-icon v-if="row.pro === true" icon="i-mdi:check" size="17" aria-label="支持" />
                  <template v-else>{{ row.pro }}</template>
                </span>
              </div>
            </div>
          </section>

          <!-- Right Column: Generated Link, Steps & Critical Callout -->
          <section class="hig-column" aria-label="充电流程与说明">
            <h3 class="hig-group-label">如何充电</h3>

            <!-- Generated Link Card (shown once generated) -->
            <div v-if="generatedUrl" class="hig-group-card hig-link-card">
              <div class="hig-link-status">
                <v-icon icon="i-mdi:check-circle" size="16" />
                <span>专属充电链接已就绪</span>
              </div>
              <div class="hig-link-controls">
                <input
                  :value="generatedUrl"
                  type="text"
                  readonly
                  aria-label="您的专属充电链接"
                  class="hig-link-input font-mono"
                  @focus="$event.target.select()"
                />
                <v-btn
                  variant="flat"
                  rounded="pill"
                  :elevation="0"
                  size="small"
                  :prepend-icon="copied ? 'i-mdi:check' : 'i-mdi:content-copy'"
                  :class="['hig-copy-btn', { 'is-copied': copied }]"
                  @click="handleCopyUrl"
                >
                  {{ copied ? '已复制' : '复制链接' }}
                </v-btn>
              </div>
            </div>

            <!-- 3-Step Grouped List -->
            <ol class="hig-group-card hig-steps-card">
              <li v-for="(step, idx) in SPONSOR_STEPS" :key="step.title" class="hig-step-row">
                <span class="hig-step-badge" aria-hidden="true">{{ idx + 1 }}</span>
                <div>
                  <div class="hig-step-title">{{ step.title }}</div>
                  <div class="hig-step-desc">{{ step.desc }}</div>
                </div>
              </li>
            </ol>

            <!-- Inline Critical Notice -->
            <div class="hig-callout" role="alert">
              <v-icon icon="i-mdi:alert-circle" size="16" class="hig-callout-icon" />
              <p class="hig-callout-text">
                <strong>请勿使用历史记录、书签或他人转发的链接</strong
                >，否则系统无法识别您的账号并自动开通权限。
              </p>
            </div>

            <!-- Mobile-only Support Footnote (scrolls with body to keep sticky footer compact) -->
            <p class="hig-footnote hig-footnote--mobile">
              多次刷新仍未生效？请附「账号 ID」与爱发电「订单号」联系
              <a href="mailto:issues@uclimax.cn" class="hig-link">issues@uclimax.cn</a>
            </p>
          </section>
        </div>
      </v-card-text>

      <!-- Footer: Support Footnote (Desktop) + Primary Action -->
      <footer class="hig-footer">
        <p class="hig-footnote hig-footnote--desktop">
          多次刷新仍未生效？请附「账号 ID」与爱发电「订单号」联系
          <a href="mailto:issues@uclimax.cn" class="hig-link">issues@uclimax.cn</a>
        </p>

        <v-btn
          variant="flat"
          rounded="pill"
          :elevation="0"
          :loading="!generatedUrl && isGenerating"
          class="hig-primary-btn"
          @click="generatedUrl ? (model = false) : handleGenerateUrl()"
        >
          {{ generatedUrl ? '完成' : '生成充电链接' }}
        </v-btn>
      </footer>
    </v-card>
  </v-dialog>

  <!-- Auth Alert Dialog -->
  <AuthAlertDialog v-model="isAuthAlertOpen" />
</template>

<script>
const PERK_ROWS = [
  { label: '卡组存储 / 分享', free: '20 副', pro: '无限制' },
  { label: '编辑卡组上限', free: '50 张', pro: '无限制' },
  { label: '价格更新频率', free: '24 小时', pro: '3 小时' },
  { label: '开发平台 API', free: '100 次/日', pro: '5,000 次/日' },
  { label: '卡组历史记录', free: null, pro: true },
  { label: '起手调度模拟器', free: null, pro: true },
]

const SPONSOR_STEPS = [
  {
    title: '生成并复制专属链接',
    desc: '点击下方按钮获取绑定账号的链接。',
  },
  {
    title: '前往爱发电完成支付',
    desc: '在浏览器打开链接，按指引完成充电。',
  },
  {
    title: '刷新网页更新身份',
    desc: '完成后刷新生效，延迟请稍候 1 分钟。',
  },
]
</script>

<script setup>
import { onUnmounted, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useSnackbar } from '@/composables/useSnackbar'
import { writeText } from '@/utils/clipboard'

const model = defineModel({ type: Boolean, default: false })

const authStore = useAuthStore()
const { triggerSnackbar } = useSnackbar()

const isAuthAlertOpen = ref(false)
const isGenerating = ref(false)
const generatedUrl = ref('')
const copied = ref(false)

let copyResetTimer = null

const clearCopyTimer = () => {
  if (copyResetTimer !== null) {
    clearTimeout(copyResetTimer)
    copyResetTimer = null
  }
}

// Reset generated link and copy feedback state whenever the sheet closes
watch(model, (val) => {
  if (!val) {
    generatedUrl.value = ''
    copied.value = false
    clearCopyTimer()
  }
})

onUnmounted(clearCopyTimer)

const handleGenerateUrl = async () => {
  if (!authStore.isAuthenticated) {
    isAuthAlertOpen.value = true
    return
  }
  isGenerating.value = true
  try {
    generatedUrl.value = await authStore.initiatePayment()
    triggerSnackbar('充电链接已生成，请点击复制')
  } catch (err) {
    console.error(err)
    triggerSnackbar(err?.message || '生成充电链接失败', 'error')
  } finally {
    isGenerating.value = false
  }
}

const handleCopyUrl = async () => {
  if (!generatedUrl.value) return
  try {
    await writeText(generatedUrl.value)
    copied.value = true
    clearCopyTimer()
    copyResetTimer = setTimeout(() => {
      copied.value = false
      copyResetTimer = null
    }, 2000)
    triggerSnackbar('充电链接已复制至剪贴板')
  } catch (err) {
    console.error('无法复制链接:', err)
    triggerSnackbar('复制失败，请手动复制。', 'error')
  }
}
</script>

<style scoped>
/* Apple HIG Semantic Tokens — Light */
.hig-sheet {
  --hig-bg: #ffffff;
  --hig-bg-grouped: #f5f5f7;
  --hig-fill: rgba(120, 120, 128, 0.12);
  --hig-fill-hover: rgba(120, 120, 128, 0.18);
  --hig-separator: rgba(60, 60, 67, 0.12);
  --hig-rim: rgba(0, 0, 0, 0.06);
  --hig-group-rim: rgba(0, 0, 0, 0.03);
  --hig-shadow: 0 24px 60px rgba(0, 0, 0, 0.14), 0 4px 16px rgba(0, 0, 0, 0.06);

  --hig-label: #1d1d1f;
  --hig-label-secondary: #6e6e73;
  --hig-label-tertiary: #86868b;

  --hig-tint: #0071e3;
  --hig-tint-hover: #0077ed;
  --hig-tint-soft: rgba(0, 113, 227, 0.11);

  --hig-green: #248a3d;
  --hig-red: #d70015;
  --hig-red-soft: rgba(255, 59, 48, 0.07);

  background-color: var(--hig-bg) !important;
  color: var(--hig-label);
  border: 1px solid var(--hig-rim);
  border-radius: 24px !important;
  box-shadow: var(--hig-shadow) !important;
  overflow: hidden;
  -webkit-font-smoothing: antialiased;
}

/* Apple HIG Semantic Tokens — Dark (Elevated Sheet) */
.hig-sheet.v-theme--dark {
  --hig-bg: #1c1c1e;
  --hig-bg-grouped: #2c2c2e;
  --hig-fill: rgba(120, 120, 128, 0.24);
  --hig-fill-hover: rgba(120, 120, 128, 0.34);
  --hig-separator: rgba(84, 84, 88, 0.42);
  --hig-rim: rgba(255, 255, 255, 0.1);
  --hig-group-rim: rgba(255, 255, 255, 0.04);
  --hig-shadow: 0 28px 70px rgba(0, 0, 0, 0.52), 0 6px 20px rgba(0, 0, 0, 0.32);

  --hig-label: #f5f5f7;
  --hig-label-secondary: #98989d;
  --hig-label-tertiary: #8e8e93;

  --hig-tint: #0a84ff;
  --hig-tint-hover: #3395ff;
  --hig-tint-soft: rgba(10, 132, 255, 0.18);

  --hig-green: #30d158;
  --hig-red: #ff453a;
  --hig-red-soft: rgba(255, 69, 58, 0.13);
}

/* Header */
.hig-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 26px 28px 14px;
}

.hig-title {
  margin: 0;
  font-size: 1.375rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.25;
}

.hig-subtitle {
  margin: 4px 0 0;
  font-size: 0.84375rem;
  line-height: 1.4;
  color: var(--hig-label-secondary);
}

.hig-price {
  font-weight: 600;
  color: var(--hig-label);
  font-variant-numeric: tabular-nums;
}

.hig-close-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--hig-fill);
  color: var(--hig-label-secondary);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.hig-close-btn:hover {
  background: var(--hig-fill-hover);
  color: var(--hig-label);
}

/* Body & Two-Column Grid */
.hig-body {
  padding: 6px 28px 20px !important;
}

.hig-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.06fr) minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.hig-column {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hig-group-label {
  margin: 0 0 -2px;
  padding-left: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--hig-label-secondary);
}

/* Inset Grouped Surface */
.hig-group-card {
  background: var(--hig-bg-grouped);
  border-radius: 16px;
  box-shadow: inset 0 0 0 1px var(--hig-group-rim);
}

/* Perks Comparison List */
.hig-perks-card {
  padding: 4px 16px;
  font-variant-numeric: tabular-nums;
}

.hig-perk-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 72px 86px;
  align-items: center;
  gap: 10px;
  min-height: 43px;
  border-bottom: 1px solid var(--hig-separator);
}

.hig-perk-row:last-child {
  border-bottom: none;
}

.hig-perk-name {
  font-size: 0.84375rem;
  font-weight: 500;
}

.hig-perk-free,
.hig-perk-pro {
  text-align: right;
  font-size: 0.8125rem;
  white-space: nowrap;
}

.hig-perk-free {
  color: var(--hig-label-secondary);
}

.hig-perk-pro {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  font-weight: 600;
  color: var(--hig-tint);
}

.hig-dash {
  color: var(--hig-label-tertiary);
}

.hig-perk-head {
  min-height: 34px;
}

.hig-perk-head > span {
  font-size: 0.75rem;
  font-weight: 600;
}

.hig-perk-head .hig-perk-name {
  color: var(--hig-label-tertiary);
}

/* Generated Link Card */
.hig-link-card {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.hig-link-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--hig-green);
}

.hig-link-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hig-link-input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--hig-separator);
  border-radius: 10px;
  background: var(--hig-bg);
  color: var(--hig-label);
  font-size: 0.75rem;
  outline: none;
}

.hig-link-input:focus {
  border-color: var(--hig-tint);
}

/* 3-Step Grouped List */
.hig-steps-card {
  list-style: none;
  margin: 0;
  padding: 4px 16px;
}

.hig-step-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 17px 0;
  border-bottom: 1px solid var(--hig-separator);
}

.hig-step-row:last-child {
  border-bottom: none;
}

.hig-step-badge {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--hig-tint-soft);
  color: var(--hig-tint);
  font-size: 0.75rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
  margin-top: 1px;
}

.hig-step-title {
  font-size: 0.84375rem;
  font-weight: 600;
  line-height: 1.35;
}

.hig-step-desc {
  margin-top: 2px;
  font-size: 0.78125rem;
  line-height: 1.45;
  color: var(--hig-label-secondary);
}

/* Inline Critical Callout */
.hig-callout {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--hig-red-soft);
}

.hig-callout-icon {
  color: var(--hig-red);
  flex-shrink: 0;
  margin-top: 2px;
}

.hig-callout-text {
  margin: 0;
  font-size: 0.78125rem;
  line-height: 1.5;
}

.hig-callout-text strong {
  color: var(--hig-red);
  font-weight: 600;
}

/* Footer & Tinted Buttons */
.hig-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 28px 22px;
  border-top: 1px solid var(--hig-separator);
}

.hig-footnote {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--hig-label-tertiary);
}

.hig-footnote--mobile {
  display: none;
}

.hig-link {
  color: var(--hig-tint);
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.hig-link:hover {
  text-decoration: underline;
}

.hig-primary-btn,
.hig-copy-btn {
  flex-shrink: 0;
  font-weight: 600 !important;
  background-color: var(--hig-tint) !important;
  color: #ffffff !important;
  text-transform: none !important;
}

.hig-primary-btn {
  height: 38px !important;
  padding: 0 20px !important;
  font-size: 0.875rem !important;
  letter-spacing: -0.01em !important;
}

.hig-primary-btn:hover,
.hig-copy-btn:hover {
  background-color: var(--hig-tint-hover) !important;
}

.hig-copy-btn {
  height: 36px !important;
  padding: 0 14px !important;
  font-size: 0.8125rem !important;
  letter-spacing: 0 !important;
}

.hig-copy-btn.is-copied {
  background-color: var(--hig-green) !important;
}

/* Responsive: Compact Mobile Sheet */
@media (max-width: 720px) {
  :global(.hig-dialog-content) {
    margin: 12px !important;
    width: calc(100% - 24px) !important;
    max-height: calc(100% - 24px) !important;
  }

  .hig-sheet {
    border-radius: 22px !important;
  }

  .hig-header {
    padding: 18px 16px 10px;
  }

  .hig-title {
    font-size: 1.25rem;
  }

  .hig-subtitle {
    font-size: 0.8125rem;
  }

  .hig-body {
    padding: 4px 16px 16px !important;
  }

  .hig-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .hig-perks-card {
    padding: 2px 12px;
  }

  .hig-perk-row {
    grid-template-columns: minmax(0, 1fr) 62px 74px;
    gap: 10px;
    min-height: 39px;
  }

  .hig-perk-name {
    font-size: 0.8125rem;
  }

  .hig-perk-free,
  .hig-perk-pro {
    font-size: 0.78125rem;
  }

  .hig-perk-head {
    min-height: 32px;
  }

  .hig-perk-head > span {
    font-size: 0.71875rem;
  }

  .hig-steps-card {
    padding: 2px 14px;
  }

  .hig-step-row {
    padding: 12px 0;
  }

  .hig-link-controls {
    flex-direction: column;
    align-items: stretch;
  }

  .hig-copy-btn,
  .hig-primary-btn {
    width: 100%;
  }

  .hig-footnote--desktop {
    display: none;
  }

  .hig-footnote--mobile {
    display: block;
    padding: 0 4px;
  }

  .hig-footer {
    padding: 12px 16px 16px;
  }

  .hig-primary-btn {
    height: 44px !important;
  }
}
</style>
