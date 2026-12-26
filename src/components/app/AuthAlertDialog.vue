<template>
  <UiDialog v-model="isVisible" :max-width="320">
    <UiCard rounded="2lg" class="p-2">
      <div class="px-4 pt-3 pb-2 text-h6 font-semibold">需要登入</div>
      <div class="px-4 py-2 text-body-2 text-medium-emphasis">该功能需要登入后才能使用。</div>
      <div class="flex items-center justify-end px-4 py-2">
        <UiBtn color="primary" variant="tonal" @click="isVisible = false">确定</UiBtn>
      </div>
    </UiCard>
  </UiDialog>
</template>

<script setup>
const isVisible = defineModel()
</script>
