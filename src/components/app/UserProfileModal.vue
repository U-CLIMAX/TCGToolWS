<template>
  <UiDialog v-model="isDialogOpen" :max-width="400">
    <UiCard class="profile-modal-card">
      <!-- Header -->
      <div class="flex items-center px-5 py-4 profile-modal-header">
        <UiIcon icon="i-mdi:account" :size="42" class="mr-3 text-high-emphasis" />
        <span class="text-h6 font-bold text-high-emphasis">账号资料</span>
        <div class="flex-1" />
        <UiBtn
          v-if="smAndUp"
          icon
          variant="flat"
          color="surface"
          rounded="circle"
          title="最近公告"
          @click="emit('open-notices')"
        >
          <UiBadge :model-value="noticeStore.hasNew" color="error" dot :offset-x="2" :offset-y="2">
            <UiIcon icon="i-mdi:bell" color="primary" :size="24" />
          </UiBadge>
        </UiBtn>
      </div>

      <UiDivider class="profile-divider" />

      <!-- Body -->
      <div class="profile-modal-body px-6 py-5 flex flex-col gap-4">
        <!-- 账号ID -->
        <div>
          <div class="text-subtitle-1 font-bold text-high-emphasis">账号ID</div>
          <div
            v-if="userStatus?.id"
            class="flex items-center text-body-2 font-medium text-medium-emphasis break-all"
          >
            <span>{{ userStatus.id }}</span>
            <UiBtn
              icon="i-mdi:content-copy"
              variant="text"
              size="x-small"
              class="ml-1 shrink-0"
              title="复制 ID"
              @click.stop="copyUserId(userStatus.id)"
            />
          </div>
        </div>

        <!-- 账号身份 -->
        <div class="flex items-center justify-between gap-2">
          <div>
            <div class="text-subtitle-1 font-bold text-high-emphasis">账号身份</div>
            <div class="text-body-2 font-medium text-medium-emphasis">
              {{ userRoleText }}
            </div>
          </div>
          <UiBtn
            v-if="canSponsor"
            variant="tonal"
            :color="theme === 'dark' ? 'yellow-accent-4' : 'amber-darken-2'"
            rounded="pill"
            size="small"
            prepend-icon="i-mdi:heart"
            class="font-bold shrink-0"
            @click="isSponsorNoticeOpen = true"
          >
            赞助
          </UiBtn>
        </div>

        <!-- Premium 到期日 -->
        <div v-if="userStatus?.role === 1 && userStatus?.premium_expire_time">
          <div class="text-subtitle-1 font-bold text-high-emphasis">Premium 到期日</div>
          <div class="text-body-2 font-medium text-medium-emphasis">
            {{ formattedExpireTime }}
          </div>
        </div>

        <!-- 客户端版本 -->
        <div v-if="isTauri">
          <div class="text-subtitle-1 font-bold text-high-emphasis">客户端版本</div>
          <div class="flex items-center text-body-2 font-medium text-medium-emphasis">
            <span>{{ appVersionDisplay }}</span>
            <UiChip
              v-if="hasClientUpdate"
              color="warning"
              size="small"
              class="ml-2 font-bold"
              variant="tonal"
              prepend-icon="i-mdi:arrow-up-bold-circle"
              clickable
              @click.stop="handleClientUpdateClick"
            >
              新版本 v{{ clientUpdateVersion }}
            </UiChip>
          </div>
        </div>

        <!-- 功能按钮组 -->
        <div class="flex flex-col items-start gap-2 mt-1">
          <UiBtn
            variant="flat"
            color="surface"
            rounded="pill"
            class="text-primary font-bold text-body-2 px-5"
            prepend-icon="i-mdi:cog"
            @click="handleSettingsClick"
          >
            网站设置
          </UiBtn>
          <UiBtn
            variant="flat"
            color="surface"
            rounded="pill"
            class="text-error font-bold text-body-2 px-5"
            prepend-icon="i-mdi:arrow-top-right"
            @click="handleLogout"
          >
            退出登录
          </UiBtn>
        </div>
      </div>

      <!-- Footer -->
      <div class="bg-surface px-5 py-4 flex justify-end">
        <UiBtn
          color="primary"
          variant="flat"
          rounded="pill"
          class="px-6 font-bold text-body-2"
          @click="isDialogOpen = false"
        >
          关闭
        </UiBtn>
      </div>
    </UiCard>
    <SponsorNoticeDialog v-if="canSponsor" v-model="isSponsorNoticeOpen" />
  </UiDialog>
  <SettingsModal v-model="isSettingsModalOpen" />
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useDisplay } from '@/composables/useDisplay'
import { isTauri } from '@/utils/isTauri'
import { useAuthStore } from '@/stores/auth'
import { useNoticeStore } from '@/stores/notice'
import { useUIStore } from '@/stores/ui'
import { useSnackbar } from '@/composables/useSnackbar'
import { writeText } from '@/utils/clipboard'

const props = defineProps({
  modelValue: {
    type: Boolean,
    required: true,
  },
})

const emit = defineEmits(['update:modelValue', 'logout', 'open-notices'])
const router = useRouter()
const { smAndUp } = useDisplay()
const uiStore = useUIStore()
const { theme } = storeToRefs(uiStore)

const hasClientUpdate = ref(false)
const clientUpdateVersion = ref('')
const localAppVersion = ref('')

const isSponsorNoticeOpen = ref(false)
const isSettingsModalOpen = ref(false)
const appVersion = ref('')
let stopUpdateWatch = null

onMounted(async () => {
  if (isTauri) {
    try {
      const { useClientUpdate } = await import('@/composables/useClientUpdate')
      const update = useClientUpdate()
      // Sync reactive client update status from lazily loaded Tauri composable
      stopUpdateWatch = watchEffect(() => {
        hasClientUpdate.value = update.hasClientUpdate.value
        clientUpdateVersion.value = update.clientUpdateVersion.value
        localAppVersion.value = update.localAppVersion.value
        if (update.localAppVersion.value) {
          appVersion.value = update.localAppVersion.value
        }
      })
      if (!update.localAppVersion.value) {
        const { getVersion } = await import('@tauri-apps/api/app')
        const ver = await getVersion()
        appVersion.value = ver
        localAppVersion.value = ver
      }
    } catch (err) {
      console.warn('获取客户端版本或更新失败:', err)
    }
  }
})

onUnmounted(() => {
  stopUpdateWatch?.()
})

const appVersionDisplay = computed(() => {
  if (appVersion.value || localAppVersion.value) {
    return `v${appVersion.value || localAppVersion.value}`
  }
  return 'v2.0.1'
})

const handleClientUpdateClick = () => {
  isDialogOpen.value = false
  router.push({ name: 'Download' })
}

const handleLogout = () => {
  emit('update:modelValue', false) // Close the modal
  emit('logout')
}

const authStore = useAuthStore()
const noticeStore = useNoticeStore()
const { userStatus } = storeToRefs(authStore)
const { triggerSnackbar } = useSnackbar()

const handleSettingsClick = () => {
  isDialogOpen.value = false
  isSettingsModalOpen.value = true
}

const isDialogOpen = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const roleMap = {
  0: '一般用戶',
  1: 'Premium',
  2: '開發者',
  4: '合作夥伴',
}

const canSponsor = computed(() => userStatus.value?.role === 0 || userStatus.value?.role === 1)

const userRoleText = computed(() => {
  if (!userStatus.value) return ''
  return roleMap[userStatus.value.role] || '未知角色'
})

const formattedExpireTime = computed(() => {
  if (!userStatus.value || !userStatus.value.premium_expire_time) return ''
  const date = new Date(userStatus.value.premium_expire_time * 1000)
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
})

const copyUserId = async (id) => {
  try {
    await writeText(id)
    triggerSnackbar('使用者 ID 已复制！')
  } catch (err) {
    console.error('无法复制 ID:', err)
    triggerSnackbar('复制失败，请手动复制。', 'error')
  }
}
</script>

<style scoped>
.profile-modal-card {
  border-radius: 28px !important;
  overflow: hidden;
}

.profile-modal-header,
.profile-modal-body {
  background-color: #efefef;
}

:global([data-theme='dark']) .profile-modal-header,
:global([data-theme='dark']) .profile-modal-body {
  background-color: #1e1e22;
}

.profile-divider {
  background-color: #cccccc !important;
}

:global([data-theme='dark']) .profile-divider {
  background-color: rgba(255, 255, 255, 0.15) !important;
}
</style>
