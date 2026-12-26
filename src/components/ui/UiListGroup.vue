<template>
  <div class="flex flex-col">
    <slot name="activator" :props="activatorProps" :is-open="isOpen" />
    <div class="ui-expand" :class="{ 'ui-expand--open': isOpen }">
      <div class="overflow-hidden min-h-0">
        <div class="pl-5 pt-0.5 flex flex-col gap-0.5">
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, inject, ref } from 'vue'

const LIST_KEY = Symbol.for('ui-list')

const props = defineProps({
  value: {
    type: [String, Number],
    default: '',
  },
  expandIcon: {
    type: String,
    default: 'i-mdi:chevron-down',
  },
  collapseIcon: {
    type: String,
    default: 'i-mdi:chevron-up',
  },
})

const listCtx = inject(LIST_KEY, null)
const localOpen = ref(false)

const isOpen = computed(() => {
  if (listCtx?.hasControlledOpened?.value) {
    return listCtx.isGroupOpen(props.value)
  }
  return localOpen.value
})

const toggle = (e) => {
  e?.stopPropagation()
  if (listCtx?.hasControlledOpened?.value) {
    listCtx.toggleGroup(props.value)
  } else {
    localOpen.value = !localOpen.value
  }
}

const activatorProps = computed(() => ({
  onClick: toggle,
  appendIcon: isOpen.value ? props.collapseIcon : props.expandIcon,
  link: true,
  plainActive: true,
}))
</script>
