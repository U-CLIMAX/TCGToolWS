<template>
  <div class="min-h-full flex items-center justify-center p-4">
    <div class="w-full max-w-[420px]">
      <UiCard rounded="lg" :elevation="8">
        <div class="bg-primary text-white px-5 py-4 text-h6 font-semibold">重置密码</div>
        <div class="p-5">
          <UiAlert
            v-if="message"
            :type="error ? 'error' : 'success'"
            density="compact"
            class="mb-4"
          >
            {{ message }}
          </UiAlert>
          <UiForm ref="form" v-model="isFormValid" @submit.prevent="handleSubmit">
            <p v-if="!token || invalidToken" class="text-error text-body-2">
              无效的重置链接，请返回首页重新申请。
            </p>
            <template v-else-if="!success">
              <UiInput
                v-model="password"
                :append-inner-icon="password_visible ? 'i-mdi:eye-off' : 'i-mdi:eye'"
                :type="password_visible ? 'text' : 'password'"
                label="新密码"
                variant="outlined"
                :readonly="loading"
                autocomplete="new-password"
                :rules="passwordRules"
                class="mb-2"
                @click:append-inner="password_visible = !password_visible"
              />
              <UiInput
                v-model="passwordConfirm"
                label="确定新密码"
                type="password"
                variant="outlined"
                :readonly="loading"
                autocomplete="new-password"
                :rules="passwordConfirmRules"
                class="mb-2"
              />
              <UiBtn
                type="submit"
                block
                color="primary"
                size="large"
                :loading="loading"
                :disabled="!isFormValid || password.length < 8 || password !== passwordConfirm"
              >
                确定重置
              </UiBtn>
            </template>
          </UiForm>
        </div>
        <div class="flex justify-end px-4 pb-3">
          <UiBtn variant="text" color="primary" @click="goToHome">返回首页</UiBtn>
        </div>
      </UiCard>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useSeoMeta, useHead } from '@unhead/vue'
import { getWebsiteUrl } from '@/utils/api'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'vue-router'
import { useSnackbar } from '@/composables/useSnackbar'

definePage({
  name: 'ResetPassword',
  props: (route) => ({ token: route.query.token }),
  meta: { requiresGuest: true },
})

const siteUrl = getWebsiteUrl()

useSeoMeta({
  title: '重置密码 | U-CLIMAX',
  description: '重置您的 U-CLIMAX 账户密码。',
  robots: 'noindex, nofollow',
  ogTitle: '重置密码 | U-CLIMAX',
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/reset-password` }],
})

const props = defineProps({
  token: {
    type: String,
    required: true,
  },
})

const password = ref('')
const passwordConfirm = ref('')
const loading = ref(false)
const message = ref('')
const error = ref(false)
const success = ref(false)
const invalidToken = ref(false)
const form = ref(null)
const isFormValid = ref(true)
const password_visible = ref(false)

const passwordRules = [
  (v) => !!v || '请输入密码',
  (v) => (v && v.length >= 8) || '密码长度至少为 8 个字符',
]
const passwordConfirmRules = [
  (v) => !!v || '请再次输入密码',
  (v) => v === password.value || '两次输入的密码不一致',
]

const authStore = useAuthStore()
const router = useRouter()
const { triggerSnackbar } = useSnackbar()

onMounted(() => {
  if (!props.token) {
    invalidToken.value = true
  }
})

const handleSubmit = async () => {
  const { valid } = await form.value.validate()
  if (!valid) return

  loading.value = true
  message.value = ''
  error.value = false
  try {
    const response = await authStore.resetPassword(props.token, password.value)
    message.value = response.message
    success.value = true
    triggerSnackbar(response.message, 'success')
  } catch (e) {
    message.value = e.message
    error.value = true
  } finally {
    loading.value = false
  }
}

const goToHome = () => {
  router.push({ name: 'Home' })
}
</script>
