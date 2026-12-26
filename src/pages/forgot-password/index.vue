<template>
  <div class="min-h-full flex items-center justify-center p-4">
    <div class="w-full max-w-[420px]">
      <UiCard rounded="lg" :elevation="8">
        <div class="bg-primary text-white px-5 py-4 text-h6 font-semibold">忘记密码</div>
        <div class="p-5">
          <p class="mb-4 text-body-2">请输入您的注册邮箱，我们将向您发送密码重置链接。</p>
          <UiAlert
            v-if="message"
            :type="error ? 'error' : 'success'"
            density="compact"
            class="mb-4"
          >
            {{ message }}
          </UiAlert>
          <UiForm ref="form" v-model="isFormValid" @submit.prevent="handleSubmit">
            <UiInput
              v-model="email"
              label="邮箱"
              prepend-inner-icon="i-mdi:email"
              type="email"
              variant="outlined"
              :readonly="loading"
              :rules="emailRules"
              class="mb-2"
            />
            <UiBtn
              type="submit"
              block
              color="primary"
              size="large"
              :loading="loading"
              :disabled="!isFormValid || !email.trim() || isCoolingDown"
            >
              发送重置链接 {{ cooldownText }}
            </UiBtn>
          </UiForm>
        </div>
        <div class="flex justify-end px-4 pb-3">
          <UiBtn variant="text" :to="{ name: 'Home' }" color="primary">返回首页</UiBtn>
        </div>
      </UiCard>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useSeoMeta, useHead } from '@unhead/vue'
import { getWebsiteUrl } from '@/utils/api'
import { useAuthStore } from '@/stores/auth'
import { useCooldown } from '@/composables/useCooldown'

definePage({
  name: 'ForgotPassword',
  meta: { requiresGuest: true },
})

const siteUrl = getWebsiteUrl()

useSeoMeta({
  title: '忘记密码 | U-CLIMAX',
  description: '重置您的 U-CLIMAX 账户密码。',
  robots: 'noindex, nofollow',
  ogTitle: '忘记密码 | U-CLIMAX',
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/forgot-password` }],
})

const { isCoolingDown, cooldownText, startCooldown } = useCooldown()

const email = ref('')
const loading = ref(false)
const message = ref('')
const error = ref(false)
const authStore = useAuthStore()
const form = ref(null)
const isFormValid = ref(true)

const emailRules = [
  (v) => !!v || '请输入邮箱',
  (v) => {
    const pattern =
      /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
    return pattern.test(v) || '无效的邮箱格式'
  },
]

const handleSubmit = async () => {
  const { valid } = await form.value.validate()
  if (!valid) return

  loading.value = true
  message.value = ''
  error.value = false
  try {
    const response = await authStore.forgotPassword(email.value)
    message.value = response.message

    startCooldown()
  } catch (e) {
    message.value = e.message
    error.value = true
  } finally {
    loading.value = false
  }
}
</script>
