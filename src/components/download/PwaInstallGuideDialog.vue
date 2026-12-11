<template>
  <v-dialog v-model="isOpen" max-width="440">
    <v-card class="rounded-2lg overflow-hidden" elevation="12">
      <!-- Centered Hero Header -->
      <div class="guide-hero text-center px-6 pt-7 pb-5">
        <v-avatar :color="guideConfig.color" variant="tonal" size="56" class="mb-3">
          <v-icon :icon="guideConfig.icon" size="30" />
        </v-avatar>
        <h3 class="text-h6 font-weight-bold text-high-emphasis">
          {{ guideConfig.title }}
        </h3>
        <p class="text-body-2 text-medium-emphasis mt-1 mb-0">
          {{ guideConfig.subtitle }}
        </p>
      </div>

      <!-- Connected Step Timeline -->
      <div class="px-6 pb-5">
        <div class="pa-4 rounded-xl border">
          <div v-for="(step, idx) in guideConfig.steps" :key="idx" class="d-flex ga-3">
            <div class="d-flex flex-column align-center flex-shrink-0">
              <v-avatar :color="guideConfig.color" variant="tonal" size="36">
                <v-icon :icon="step.icon" size="18" />
              </v-avatar>
              <div
                v-if="idx < guideConfig.steps.length - 1"
                class="step-connector rounded-pill my-1"
              />
            </div>

            <div class="flex-grow-1 pt-1" :class="{ 'pb-4': idx < guideConfig.steps.length - 1 }">
              <div class="d-flex align-baseline ga-2 mb-1">
                <span
                  class="text-caption font-weight-bold text-medium-emphasis flex-shrink-0 font-DINCond"
                >
                  0{{ idx + 1 }}
                </span>
                <span class="text-body-2 font-weight-bold text-high-emphasis">
                  {{ step.title }}
                </span>
              </div>
              <div
                v-if="step.desc"
                class="text-caption text-medium-emphasis"
                style="line-height: 1.5"
              >
                {{ step.desc }}
              </div>
            </div>
          </div>
        </div>

        <!-- Subtle Tip -->
        <div
          v-if="guideConfig.note"
          class="d-flex align-center ga-2 mt-3 px-3 py-2 rounded-lg border text-caption text-medium-emphasis"
        >
          <v-icon
            icon="i-mdi:lightbulb-on-outline"
            size="16"
            color="amber-darken-1"
            class="flex-shrink-0"
          />
          <span>{{ guideConfig.note }}</span>
        </div>

        <!-- Full-width Action -->
        <v-btn
          :color="guideConfig.color"
          variant="flat"
          size="large"
          rounded="pill"
          block
          class="mt-5 font-weight-bold"
          @click="isOpen = false"
        >
          我知道了
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { computed } from 'vue'

const isOpen = defineModel({ type: Boolean, default: false })

const props = defineProps({
  mode: {
    type: String,
    default: 'manual',
  },
  isIpad: {
    type: Boolean,
    default: false,
  },
})

const createIosGuide = (toolbarLabel) => ({
  title: '添加到主屏幕',
  subtitle: '受系统限制暂不支持一键添加，按以下 3 步即可完成',
  icon: 'i-mdi:apple-safari',
  color: 'light-blue-darken-1',
  steps: [
    {
      title: `点击${toolbarLabel}的「分享」按钮`,
      icon: 'i-mdi:export-variant',
      desc: '图标为带向上箭头的方框。',
    },
    {
      title: '下滑选择「添加到主屏幕」',
      icon: 'i-mdi:plus-box-outline',
      desc: '若未看到，可继续向下滚动或点底部的「编辑操作」。',
    },
    {
      title: '确认名称为 U-CLIMAX 并点击「添加」',
      icon: 'i-mdi:check-circle-outline',
      desc: '完成后即可像独立 App 一样从桌面全屏打开。',
    },
  ],
  note: '建议保持「以网页 App 方式打开」开启（iOS 17+ 默认开启）。',
})

const GUIDE_CONFIGS = {
  'ios': createIosGuide('底部工具栏'),
  'ipad': createIosGuide('顶部地址栏右侧'),
  'mac-safari': {
    title: 'Safari 添加到程序坞',
    subtitle: 'macOS Sonoma (Safari 17) 及以上版本支持独立 Web App',
    icon: 'i-mdi:dock-bottom',
    color: 'light-blue-darken-1',
    steps: [
      {
        title: '点击顶部菜单栏「文件」→「添加到程序坞」',
        desc: '也可点击 Safari 地址栏右侧的「分享」图标后选择。',
        icon: 'i-mdi:export-variant',
      },
      {
        title: '确认名称为 U-CLIMAX 并点击「添加」',
        icon: 'i-mdi:check-circle-outline',
        desc: '完成后即可从程序坞或启动台独立窗口启动。',
      },
    ],
  },
  'in-app': {
    title: '请在系统浏览器中打开',
    subtitle: '当前处于应用内置浏览器（微信 / QQ），无法直接安装 PWA',
    icon: 'i-mdi:compass-outline',
    color: 'amber-darken-2',
    steps: [
      {
        title: '点击页面右上角的菜单按钮',
        icon: 'i-mdi:dots-horizontal',
      },
      {
        title: '选择「在 Safari / 默认浏览器中打开」',
        icon: 'i-mdi:open-in-new',
      },
      {
        title: '跳转后再回到本页面点击安装即可',
        icon: 'i-mdi:check-circle-outline',
      },
    ],
  },
  'manual': {
    title: '手动安装 PWA 网页应用',
    subtitle: '当前浏览器暂未触发自动弹窗，可按以下方式手动安装',
    icon: 'i-mdi:monitor-arrow-down',
    color: 'teal-darken-1',
    steps: [
      {
        title: '桌面端 Chrome / Edge',
        icon: 'i-mdi:download-box-outline',
        desc: '点击地址栏右侧的「安装」图标，或在右上角菜单中选择「安装 U-CLIMAX」。',
      },
      {
        title: '移动端 Chrome / Edge',
        icon: 'i-mdi:dots-vertical',
        desc: '点击浏览器菜单按钮，选择「安装应用」或「添加到主屏幕」。',
      },
      {
        title: '若已安装过 PWA',
        icon: 'i-mdi:check-circle-outline',
        desc: '浏览器不会重复弹窗，可直接从桌面图标或应用列表启动。',
      },
    ],
    note: '桌面端 Firefox 暂不支持安装 PWA，建议使用 Chrome、Edge 或 Safari。',
  },
}

const guideConfig = computed(() => {
  const key = props.mode === 'ios' && props.isIpad ? 'ipad' : props.mode
  return GUIDE_CONFIGS[key] || GUIDE_CONFIGS.manual
})
</script>

<style scoped>
.guide-hero {
  background: linear-gradient(180deg, rgba(var(--v-theme-on-surface), 0.05) 0%, transparent 100%);
}

.step-connector {
  width: 2px;
  flex-grow: 1;
  min-height: 16px;
  background: rgba(var(--v-theme-on-surface), 0.12);
}
</style>
