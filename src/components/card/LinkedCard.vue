<template>
  <div
    class="linked-card rounded-lg"
    v-ui-tooltip:top-center="{
      text: card.name,
      disabled: isTouch,
    }"
    @click="handleCardClick"
  >
    <div class="relative">
      <div
        v-if="card.rarity"
        :class="['rarity-label', { 'rarity-label--high': !card.isLowestRarity }]"
      >
        {{ card.rarity }}
      </div>
      <CardImage :card="card" rounded="lg" class="preload-img" />
    </div>
    <div class="py-1 px-2 w-full">
      <div class="text-caption text-grey truncate">{{ card.id }}</div>
      <div class="text-subtitle-2 font-bold truncate h-6">
        <span>{{ card.name }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useDevice } from '@/composables/useDevice'

const props = defineProps({
  card: { type: Object, required: true },
})

const emit = defineEmits(['show-details'])

const { isTouch } = useDevice()

const handleCardClick = () => {
  emit('show-details', {
    card: props.card,
    price: props.card.price,
  })
}
</script>

<style scoped>
.linked-card {
  cursor: pointer;
  background-color: rgba(var(--ui-on-surface), var(--ui-activated-opacity, 0.12));
  overflow: hidden;
  transition:
    transform 0.2s ease-in-out,
    background-color 0.2s ease-in-out;
}

.linked-card:hover {
  transform: translateY(-4px);
  background-color: rgba(var(--ui-on-surface), 0.18);
}

.rarity-label {
  position: absolute;
  bottom: 4px;
  right: 4px;
  padding: 2px 8px;
  border-radius: 7px;
  font-size: 0.7rem;
  font-weight: bold;
  z-index: 2;
  color: white;
  background-color: rgba(var(--ui-primary), 0.85);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
}

.rarity-label--high {
  background-color: rgba(18, 18, 22, 0.78);
  color: #d4af6a;
  font-weight: 600;
  letter-spacing: 0.03em;
  border: 1px solid rgba(212, 175, 106, 0.3);
  text-shadow: 0 0 6px rgba(212, 175, 106, 0.25);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
}
</style>
