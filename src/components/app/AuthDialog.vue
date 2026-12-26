<template>
  <UiDialog v-model="dialog" :max-width="400" persistent>
    <UiCard rounded="2lg" class="overflow-hidden">
      <UiProgressLinear v-if="loading || resending" indeterminate color="primary" :height="3" />

      <!-- View 1: Credentials Input -->
      <template v-if="step === 'credentials'">
        <div class="flex items-center px-5 pt-4 pb-2">
          <div class="flex items-center flex-1 min-w-0">
            <span class="text-h6 font-semibold">{{ isLoginMode ? '登录' : '注册' }}</span>
            <UiChip
              v-if="isLoginMode && isTauri && appVersion"
              size="x-small"
              variant="tonal"
              class="ml-2 font-normal"
            >
              v{{ appVersion }}
            </UiChip>
          </div>
          <div class="flex items-center gap-0.5 shrink-0">
            <template v-if="isLoginMode">
              <UiBtn
                icon="i-mdi:cog"
                variant="text"
                :disabled="loading"
                @click="handleSettingsClick"
              />
              <UiBtn
                v-if="smAndUp"
                icon
                variant="text"
                :disabled="loading"
                title="最近公告"
                @click="handleNoticesClick"
              >
                <UiBadge
                  :model-value="noticeStore.hasNew"
                  color="error"
                  dot
                  :offset-x="2"
                  :offset-y="2"
                >
                  <UiIcon icon="i-mdi:bell" />
                </UiBadge>
              </UiBtn>
            </template>
            <UiBtn icon="i-mdi:close" variant="text" :disabled="loading" @click="dialog = false" />
          </div>
        </div>

        <div class="px-5 py-3">
          <UiAlert v-if="!authStore.isOnline" type="warning" density="compact" class="mb-4">
            当前处于离线状态，请连接网络后再进行操作
          </UiAlert>
          <UiAlert v-if="error" type="error" density="compact" class="mb-4">{{ error }}</UiAlert>
          <UiForm
            ref="credentialsForm"
            v-model="isFormValid"
            @submit.prevent="handleCredentialSubmit"
          >
            <UiInput
              v-model="email"
              label="邮箱"
              type="email"
              variant="outlined"
              :readonly="loading || !authStore.isOnline"
              :rules="emailRules"
              class="mb-2"
            />

            <UiInput
              v-model="password"
              :append-inner-icon="password_visible ? 'i-mdi:eye-off' : 'i-mdi:eye'"
              :type="password_visible ? 'text' : 'password'"
              label="密码"
              variant="outlined"
              :readonly="loading || !authStore.isOnline"
              :autocomplete="isLoginMode ? 'on' : 'off'"
              :rules="isLoginMode ? [] : passwordRules"
              class="mb-2"
              @click:append-inner="password_visible = !password_visible"
            />

            <div v-if="isLoginMode" class="flex justify-between items-center mb-4">
              <UiCheckbox v-model="authStore.rememberMe" label="保持登录" />
              <UiBtn
                variant="text"
                size="small"
                :to="{ name: 'ForgotPassword' }"
                @click="dialog = false"
              >
                忘记密码?
              </UiBtn>
            </div>

            <UiInput
              v-if="!isLoginMode"
              v-model="passwordConfirm"
              label="确定密码"
              type="password"
              variant="outlined"
              :readonly="loading || !authStore.isOnline"
              autocomplete="off"
              :rules="passwordConfirmRules"
              class="mb-2"
            />

            <UiBtn
              v-if="!isLoginMode"
              type="submit"
              block
              color="primary"
              size="large"
              :loading="loading"
              :disabled="
                !isFormValid ||
                !email.trim() ||
                password.length < 8 ||
                password !== passwordConfirm ||
                isRegisterCoolingDown ||
                !authStore.isOnline
              "
            >
              {{ `发送验证码 ${registerCooldownText}` }}
            </UiBtn>
            <UiBtn
              v-else
              type="submit"
              block
              color="primary"
              size="large"
              :loading="loading"
              :disabled="!authStore.isOnline || !email.trim() || password.length < 8"
            >
              登录
            </UiBtn>
          </UiForm>
        </div>

        <div class="flex justify-center px-4 pb-3 pt-1">
          <UiBtn variant="text" :disabled="loading" @click="toggleMode">
            {{ isLoginMode ? '还没有帐号？点此注册' : '已有帐号？点此登入' }}
          </UiBtn>
        </div>
      </template>

      <!-- View 2: Verification Code Input -->
      <template v-if="step === 'verification'">
        <div class="flex items-center justify-between px-5 pt-4 pb-2">
          <span class="text-h6 font-semibold">输入验证码</span>
          <UiBtn icon="i-mdi:close" variant="text" :disabled="loading" @click="dialog = false" />
        </div>

        <div class="px-5 py-3">
          <UiAlert v-if="!authStore.isOnline" type="warning" density="compact" class="mb-4">
            当前处于离线状态，请连接网络后再进行操作
          </UiAlert>
          <UiAlert v-if="error" type="error" density="compact" class="mb-4">{{ error }}</UiAlert>
          <UiAlert v-if="successMessage" type="success" density="compact" class="mb-4">{{
            successMessage
          }}</UiAlert>
          <p class="text-body-2 mb-4">
            我们已将 6 位数验证码发送到 <strong>{{ email }}</strong>
          </p>

          <UiForm @submit.prevent="handleVerificationSubmit">
            <UiOtpInput v-model="verificationCode" :length="6" class="mb-4" />
            <UiBtn
              type="submit"
              block
              color="primary"
              size="large"
              :loading="loading"
              :disabled="!isVerificationCodeReady || !authStore.isOnline"
            >
              验证并注册
            </UiBtn>
          </UiForm>
        </div>

        <div class="flex justify-between px-4 pb-3 pt-1">
          <UiBtn variant="text" :disabled="loading" @click="step = 'credentials'">返回</UiBtn>
          <UiBtn
            variant="text"
            :loading="resending"
            :disabled="isResendCoolingDown || !authStore.isOnline"
            @click="handleResendCode"
          >
            {{ resendButtonText }}
          </UiBtn>
        </div>
      </template>
    </UiCard>
  </UiDialog>
  <SettingsDialog v-model="isSettingsModalOpen" />
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useDisplay } from '@/composables/useDisplay'
import { isTauri } from '@/utils/isTauri'
import { useAuthStore } from '@/stores/auth'
import { useNoticeStore } from '@/stores/notice'
import { useSnackbar } from '@/composables/useSnackbar'
import { useCooldown } from '@/composables/useCooldown'

const emit = defineEmits(['open-notices'])

const authStore = useAuthStore()
const noticeStore = useNoticeStore()
const { smAndUp } = useDisplay()
const { triggerSnackbar } = useSnackbar()

// 为不同按钮的冷却逻辑创建独立的实例
const {
  isCoolingDown: isRegisterCoolingDown,
  cooldownText: registerCooldownText,
  startCooldown: startRegisterCooldown,
} = useCooldown(60)

const {
  isCoolingDown: isResendCoolingDown,
  cooldownText: resendCooldownText,
  startCooldown: startResendCooldown,
} = useCooldown(60)

// --- Component State ---
const dialog = ref(false)
const isSettingsModalOpen = ref(false)
const step = ref('credentials') // 'credentials' or 'verification'
const mode = ref('login') // 'login' or 'register'
const appVersion = ref('')

onMounted(async () => {
  if (isTauri) {
    try {
      const { getVersion } = await import('@tauri-apps/api/app')
      appVersion.value = await getVersion()
    } catch (err) {
      console.warn('获取客户端版本失败:', err)
    }
  }
})

// --- Form Data ---
const email = ref('')
const password = ref('')
const passwordConfirm = ref('')
const verificationCode = ref('')
const credentialsForm = ref(null)
const isFormValid = ref(true)
const password_visible = ref(false)

// Validation Rules
const emailRules = [
  (v) => !!v || '请输入邮箱',
  (v) => {
    const pattern =
      /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
    return pattern.test(v) || '无效的邮箱格式'
  },
]
const passwordRules = [
  (v) => !!v || '请输入密码',
  (v) => (v && v.length >= 8) || '密码长度至少为 8 个字符',
]
const passwordConfirmRules = [
  (v) => !!v || '请再次输入密码',
  (v) => v === password.value || '两次输入的密码不一致',
]

// --- UI Feedback State ---
const loading = ref(false) // 主要提交按钮的 loading
const resending = ref(false) // “重新发送”按钮的 loading
const error = ref(null)
const successMessage = ref(null)

// --- Computed Properties ---
const isLoginMode = computed(() => mode.value === 'login')

const isVerificationCodeReady = computed(() => {
  return verificationCode.value?.length === 6
})

const resendButtonText = computed(() => {
  return isResendCoolingDown.value ? `重新发送 ${resendCooldownText.value}` : '重新发送'
})

// --- Core Logic Handlers ---
const handleCredentialSubmit = async () => {
  error.value = null

  if (!authStore.isOnline) {
    error.value = '当前处于离线状态，请检查网络连接'
    return
  }

  if (!isLoginMode.value) {
    const { valid } = await credentialsForm.value.validate()
    if (!valid) return
  }

  loading.value = true
  try {
    if (isLoginMode.value) {
      await authStore.login(email.value, password.value)
      dialog.value = false
      triggerSnackbar('登录成功！')
    } else {
      const result = await authStore.sendVerificationCode(email.value, password.value)
      successMessage.value = result.message
      step.value = 'verification'
      startRegisterCooldown()
      startResendCooldown()
    }
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

const handleVerificationSubmit = async () => {
  error.value = null
  if (!authStore.isOnline) {
    error.value = '当前处于离线状态，请检查网络连接'
    return
  }
  loading.value = true
  try {
    const result = await authStore.verifyAndRegister(email.value, verificationCode.value)
    successMessage.value = null
    mode.value = 'login'
    step.value = 'credentials'
    triggerSnackbar(`${result.message} 请使用新帐号登录`)
    verificationCode.value = ''
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

const handleResendCode = async () => {
  if (!authStore.isOnline) {
    error.value = '当前处于离线状态，请检查网络连接'
    return
  }
  resending.value = true
  error.value = null
  successMessage.value = null
  try {
    const result = await authStore.sendVerificationCode(email.value, password.value)
    triggerSnackbar(result.message, 'success')
    startResendCooldown()
  } catch (e) {
    error.value = e.message
  } finally {
    resending.value = false
  }
}

const handleSettingsClick = () => {
  dialog.value = false
  isSettingsModalOpen.value = true
}

const handleNoticesClick = () => {
  dialog.value = false
  emit('open-notices')
}

// --- Helper Functions ---
const resetState = () => {
  step.value = 'credentials'
  mode.value = 'login'
  email.value = ''
  password.value = ''
  passwordConfirm.value = ''
  verificationCode.value = ''
  error.value = null
  successMessage.value = null
  loading.value = false
  resending.value = false
}

const toggleMode = () => {
  mode.value = isLoginMode.value ? 'register' : 'login'
  password.value = ''
  passwordConfirm.value = ''
  error.value = null
  successMessage.value = null
}

const open = () => {
  resetState()
  dialog.value = true
}
defineExpose({ open })
</script>
