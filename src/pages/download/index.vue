<template>
  <v-container fluid class="download-view pa-0 h-100 d-flex flex-column">
    <div class="h-100 overflow-y-auto themed-scrollbar" :style="{ '--sb-margin-top': '27px' }">
      <v-container
        class="download-content mx-auto"
        :class="smAndUp ? 'pt-10 pb-12 px-6' : 'download-content--mobile pt-6 px-4'"
      >
        <!-- Centered Hero Stage -->
        <div class="text-center mb-8 mb-sm-10">
          <div class="hero-emblem mx-auto mb-5 d-flex align-center justify-center">
            <img src="/icons/icon-192x192.png" alt="U-CLIMAX" class="hero-emblem-img" />
          </div>

          <h1
            :class="smAndUp ? 'text-h3' : 'text-h4'"
            class="font-weight-bold text-high-emphasis mb-2"
          >
            获取 U-CLIMAX
          </h1>
          <p class="text-body-1 text-medium-emphasis mx-auto mb-0" style="max-width: 580px">
            免安装且轻量的网页应用，或支持云端同步与按需离线的原生客户端，按需自由选择
          </p>
        </div>

        <!-- Flagship Two-Column Comparison & Action Stage -->
        <v-row class="mb-6" justify="center">
          <!-- PWA Web App Card (Web only) -->
          <v-col v-if="!isTauri" cols="12" md="6" class="d-flex">
            <v-card
              class="edition-card edition-card--pwa w-100 rounded-2lg d-flex flex-column pa-6"
              :class="{ 'glass-card': hasBackgroundImage }"
              elevation="2"
            >
              <!-- Card Header -->
              <div class="d-flex align-start justify-space-between ga-3 mb-5">
                <div class="d-flex align-center ga-3">
                  <v-avatar color="teal-darken-1" variant="tonal" size="48" class="rounded-xl">
                    <v-icon icon="i-mdi:web" size="26" />
                  </v-avatar>
                  <div>
                    <div class="text-h6 font-weight-bold">PWA 网页应用</div>
                    <div class="text-caption text-medium-emphasis">免下载安装包 · 全平台通用</div>
                  </div>
                </div>
                <v-chip
                  :color="isInstalled ? 'success' : 'teal'"
                  size="small"
                  variant="tonal"
                  rounded="pill"
                  class="font-weight-bold flex-shrink-0"
                >
                  {{ isInstalled ? '已安装' : '即时更新' }}
                </v-chip>
              </div>

              <!-- Highlights -->
              <div class="d-flex flex-column ga-4 mb-6">
                <div
                  v-for="item in PWA_HIGHLIGHTS"
                  :key="item.title"
                  class="d-flex align-start ga-3"
                >
                  <v-avatar color="teal-darken-1" variant="tonal" size="34" class="flex-shrink-0">
                    <v-icon :icon="item.icon" size="18" />
                  </v-avatar>
                  <div>
                    <div class="text-body-2 font-weight-bold">{{ item.title }}</div>
                    <div class="text-caption text-medium-emphasis">{{ item.desc }}</div>
                  </div>
                </div>
              </div>

              <!-- Bottom Action -->
              <div class="mt-auto pt-2">
                <v-btn
                  :color="pwaButtonConfig.color"
                  :variant="isInstalled ? 'tonal' : 'flat'"
                  :disabled="isInstalled"
                  :loading="isInstalling"
                  :prepend-icon="pwaButtonConfig.icon"
                  height="46"
                  rounded="pill"
                  block
                  class="text-none font-weight-bold"
                  @click="handlePwaInstall"
                >
                  {{ pwaButtonConfig.text }}
                </v-btn>
              </div>
            </v-card>
          </v-col>

          <!-- Native Client Card -->
          <v-col cols="12" :md="isTauri ? 8 : 6" class="d-flex">
            <v-card
              class="edition-card edition-card--native w-100 rounded-2lg d-flex flex-column pa-6"
              :class="{ 'glass-card': hasBackgroundImage }"
              elevation="2"
            >
              <!-- Card Header -->
              <div class="d-flex align-start justify-space-between ga-3 mb-5">
                <div class="d-flex align-center ga-3">
                  <v-avatar
                    color="light-blue-darken-1"
                    variant="tonal"
                    size="48"
                    class="rounded-xl"
                  >
                    <v-icon icon="i-mdi:devices" size="26" />
                  </v-avatar>
                  <div>
                    <div class="text-h6 font-weight-bold">原生客户端</div>
                    <div class="text-caption text-medium-emphasis">
                      Windows 10/11 · Android 7.0+
                    </div>
                  </div>
                </div>
                <v-chip
                  color="light-blue"
                  size="small"
                  variant="tonal"
                  rounded="pill"
                  class="font-weight-bold flex-shrink-0"
                >
                  按需离线 · 云同步
                </v-chip>
              </div>

              <!-- Highlights -->
              <div class="d-flex flex-column ga-4 mb-6">
                <div
                  v-for="item in NATIVE_HIGHLIGHTS"
                  :key="item.title"
                  class="d-flex align-start ga-3"
                >
                  <v-avatar
                    color="light-blue-darken-1"
                    variant="tonal"
                    size="34"
                    class="flex-shrink-0"
                  >
                    <v-icon :icon="item.icon" size="18" />
                  </v-avatar>
                  <div>
                    <div class="text-body-2 font-weight-bold">{{ item.title }}</div>
                    <div class="text-caption text-medium-emphasis">{{ item.desc }}</div>
                  </div>
                </div>
              </div>

              <!-- Bottom Download Channels -->
              <div class="mt-auto pt-2 d-flex flex-column flex-sm-row align-sm-center ga-2">
                <v-btn
                  height="46"
                  variant="flat"
                  rounded="pill"
                  class="gitcode-btn flex-grow-1 text-none font-weight-bold px-5"
                  @click="openUrl('https://gitcode.com/zhuang39/TCGToolWS/releases')"
                >
                  <template #prepend>
                    <v-icon :icon="gitcodeIcon" size="18" class="gitcode-btn-icon" />
                  </template>
                  <span>GitCode 下载</span>
                  <span class="rec-badge font-weight-bold ml-2 px-2 rounded-pill"> 推荐 </span>
                </v-btn>

                <v-btn
                  variant="text"
                  height="46"
                  rounded="pill"
                  class="border text-none font-weight-medium px-4 flex-shrink-0"
                  prepend-icon="i-mdi:github"
                  @click="openUrl('https://github.com/U-CLIMAX/TCGToolWS/releases')"
                >
                  GitHub
                  <v-icon icon="i-mdi:open-in-new" size="14" class="ml-1 opacity-60" />
                </v-btn>
              </div>
            </v-card>
          </v-col>
        </v-row>

        <!-- Compact Installation Tips Panel -->
        <v-card class="rounded-2lg border pa-5" :class="{ 'glass-card': hasBackgroundImage }" flat>
          <div class="d-flex align-center ga-2 mb-4">
            <v-icon icon="i-mdi:information-outline" color="primary" size="18" />
            <span class="text-subtitle-2 font-weight-bold">安装与使用说明</span>
          </div>

          <v-row>
            <v-col v-for="tip in INSTALL_TIPS" :key="tip.title" cols="12" md="4">
              <div class="d-flex align-center ga-2 mb-1">
                <v-icon :icon="tip.icon" :color="tip.color" size="18" />
                <span class="text-body-2 font-weight-bold">{{ tip.title }}</span>
              </div>
              <p class="text-caption text-medium-emphasis mb-0" style="line-height: 1.6">
                {{ tip.desc }}
              </p>
            </v-col>
          </v-row>
        </v-card>
      </v-container>
    </div>

    <PwaInstallGuideDialog
      v-if="!isTauri"
      v-model="isPwaGuideOpen"
      :mode="platform.guideMode"
      :is-ipad="platform.isIpad"
    />
  </v-container>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'
import { useSeoMeta, useHead } from '@unhead/vue'
import { getWebsiteUrl } from '@/utils/api'
import { isTauri } from '@/utils/isTauri'
import { useUIStore } from '@/stores/ui'
import { useSnackbar } from '@/composables/useSnackbar'
import { usePwaInstall } from '@/composables/usePwaInstall'
import PwaInstallGuideDialog from '@/components/download/PwaInstallGuideDialog.vue'
import gitcodeIcon from '@/assets/ui/gitcode.svg'

definePage({
  name: 'Download',
})

useSeoMeta({
  title: '获取 U-CLIMAX | 应用下载与安装',
  description: '安装 U-CLIMAX PWA 网页应用或下载 Windows、Android 原生客户端。',
  ogTitle: '获取 U-CLIMAX | 应用下载与安装',
  ogDescription: '安装 U-CLIMAX PWA 网页应用或下载 Windows、Android 原生客户端。',
})

const siteUrl = getWebsiteUrl()

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/download` }],
})

const { smAndUp } = useDisplay()
const uiStore = useUIStore()
const { triggerSnackbar } = useSnackbar()
const { isInstalled, isInstalling, canOneClickInstall, platform, promptInstall } = usePwaInstall()

const isPwaGuideOpen = ref(false)
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)

const PWA_HIGHLIGHTS = [
  {
    icon: 'i-mdi:lightning-bolt',
    title: '随网页端即时更新',
    desc: '新功能与界面优化上线即可体验，无需下载安装客户端版本。',
  },
  {
    icon: 'i-mdi:application-outline',
    title: '桌面独立窗口运行',
    desc: '添加到桌面后全屏启动，操作体验接近原生应用。',
  },
  {
    icon: 'i-mdi:feather',
    title: '轻量化零负担',
    desc: '免下载大型安装包，几乎不占用本地存储空间。',
  },
]

const NATIVE_HIGHLIGHTS = [
  {
    icon: 'i-mdi:cloud-sync-outline',
    title: '卡表云端同步',
    desc: '新卡表、禁卡表与卡图修正均与网页端同步获取，仅新增功能或修复问题时才需更新客户端。',
  },
  {
    icon: 'i-mdi:cloud-download-outline',
    title: '按需离线下载，无网零流量秒开',
    desc: '可按系列手动离线保存卡表与卡图，或下载全域搜索索引；日常在线浏览不额外占用本地空间。',
  },
  {
    icon: 'i-mdi:harddisk',
    title: '清晰的空间管理与变动提醒',
    desc: '已离线系列或搜索库有资料更新时会自动提醒，可在「设定」中直观查看空间占用、按需更新或清理。',
  },
]

const INSTALL_TIPS = [
  {
    icon: 'i-mdi:microsoft-windows',
    color: 'blue-darken-1',
    title: 'Windows 端 (.exe)',
    desc: '下载后直接运行安装即可。如遇 Windows SmartScreen 提示，点击「更多信息」并选择「仍要运行」。',
  },
  {
    icon: 'i-mdi:android',
    color: 'green-darken-1',
    title: 'Android 端 (.apk)',
    desc: '在手机上打开安装包，若系统提示未知来源应用安装权限，前往设置允许即可继续安装。',
  },
  {
    icon: 'i-mdi:cloud-download-outline',
    color: 'light-blue-darken-1',
    title: '离线下载与管理',
    desc: '客户端默认在线加载以节省空间；如需离线使用，可在系列页或全域搜索页点击右上角下载按钮，并在「设定」中统一管理。',
  },
]

const PWA_GUIDE_BUTTONS = {
  'ios': {
    text: '添加到主屏幕',
    icon: 'i-mdi:apple-safari',
    color: 'light-blue-darken-1',
  },
  'mac-safari': {
    text: '添加到程序坞',
    icon: 'i-mdi:dock-bottom',
    color: 'light-blue-darken-1',
  },
  'in-app': {
    text: '请使用系统浏览器打开',
    icon: 'i-mdi:compass-outline',
    color: 'amber-darken-2',
  },
  'manual': {
    text: '查看手动安装方法',
    icon: 'i-mdi:monitor-arrow-down',
    color: 'teal-darken-1',
  },
}

const pwaButtonConfig = computed(() => {
  if (isInstalled.value) {
    return {
      text: '当前已通过 PWA 运行',
      icon: 'i-mdi:check-circle-outline',
      color: 'success',
    }
  }

  if (canOneClickInstall.value) {
    return {
      text: '一键安装 PWA 到桌面',
      icon: 'i-mdi:download-box-outline',
      color: 'teal-darken-1',
    }
  }

  return PWA_GUIDE_BUTTONS[platform.guideMode] || PWA_GUIDE_BUTTONS.manual
})

const handlePwaInstall = async () => {
  const status = await promptInstall()
  if (status === 'installed') {
    triggerSnackbar('U-CLIMAX PWA 安装成功！', 'success')
  } else if (status === 'guide') {
    isPwaGuideOpen.value = true
  }
}

const openUrl = (url) => {
  const a = document.createElement('a')
  a.href = url
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  document.body.appendChild(a)
  a.click()
  a.remove()
}
</script>

<style scoped>
.v-theme--light .download-view {
  background-color: rgba(243, 241, 241, 0.7);
}

.v-theme--dark .download-view {
  background-color: rgba(44, 43, 43, 0.7);
}

.download-content {
  max-width: 960px;
}

.download-content--mobile {
  padding-bottom: 80px;
}

.hero-emblem {
  width: 76px;
  height: 76px;
  border-radius: 22px;
  background: rgba(var(--v-theme-surface), 0.85);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.1);
  box-shadow:
    0 12px 32px rgba(0, 188, 212, 0.18),
    0 4px 12px rgba(0, 0, 0, 0.12);
}

.hero-emblem-img {
  width: 46px;
  height: 46px;
  object-fit: contain;
}

.edition-card {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  transition:
    transform 0.22s ease,
    border-color 0.22s ease,
    box-shadow 0.22s ease;
}

.edition-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16) !important;
}

.edition-card--pwa {
  background-image: radial-gradient(ellipse at top, rgba(0, 150, 136, 0.12) 0%, transparent 62%);
}

.edition-card--pwa:hover {
  border-color: rgba(0, 150, 136, 0.45);
}

.edition-card--native {
  background-image: radial-gradient(ellipse at top, rgba(3, 169, 244, 0.12) 0%, transparent 62%);
}

.edition-card--native:hover {
  border-color: rgba(3, 169, 244, 0.45);
}

.v-theme--light .gitcode-btn {
  background-color: #18181b;
  color: #ffffff;
}

.v-theme--light .gitcode-btn-icon {
  filter: brightness(0) invert(1);
}

.v-theme--dark .gitcode-btn {
  background-color: #f4f4f5;
  color: #18181b;
}

.gitcode-btn .rec-badge {
  font-size: 0.7rem;
  line-height: 1.5;
  background: rgba(255, 255, 255, 0.16);
}

.v-theme--dark .gitcode-btn .rec-badge {
  background: rgba(24, 24, 27, 0.1);
}
</style>
