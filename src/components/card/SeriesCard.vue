<template>
  <RouterLink
    :to="{ name: 'SeriesDetail', params: { seriesId: seriesData.id } }"
    class="series-card flex flex-col flex-1 overflow-visible"
    :class="[{ compact: isCompact }]"
  >
    <div class="image-wrapper relative" :class="isCompact ? 'mb-1 rounded-2lg' : 'mb-2 rounded-xl'">
      <CardImage
        :src="seriesIconUrl"
        :blur="IS_TAURI_BUILD ? '' : `/series-icons/blur/${encodeURIComponent(seriesData.id)}.webp`"
        aspect-ratio="1"
        :rounded="isCompact ? '2lg' : 'xl'"
        class="series-image preload-img"
      />

      <!-- Compact 模式下 Hover 時顯示的資訊覆蓋層 -->
      <div v-if="isCompact" class="hover-overlay rounded-2lg flex items-end">
        <div class="p-2 w-full">
          <div class="text-caption text-white truncate mb-1">
            <UiIcon size="x-small" class="mr-1" icon="i-mdi:layers-outline" />
            {{ displayPrefixes }}
          </div>
          <div class="text-caption text-white">
            {{ seriesData.latestReleaseDate }}
          </div>
        </div>
      </div>
    </div>

    <!-- pill-content -->
    <div
      v-if="!isCompact"
      class="pill-content flex flex-col px-6 py-1 mt-auto rounded-pill ui-border"
      :class="{ 'glass-card': hasBackgroundImage, 'bg-surface': !hasBackgroundImage }"
    >
      <div class="pill-sub-content flex items-center mb-1">
        <div class="flex items-center flex-1 text-medium-emphasis overflow-hidden min-w-0">
          <UiIcon size="x-small" class="mr-1 shrink-0" icon="i-mdi:layers-outline" />
          <div class="truncate pr-px font-DINCond font-normal">
            {{ displayPrefixes }}
          </div>
        </div>
        <div class="text-medium-emphasis ml-2 shrink-0 font-DINCond font-normal">
          {{ seriesData.latestReleaseDate }}
        </div>
      </div>
      <div class="truncate font-medium text-subtitle-2">
        {{ seriesName }}
      </div>
    </div>

    <!-- Compact 模式下的簡易名稱 -->
    <div v-else class="truncate font-medium text-caption text-center px-0.5">
      {{ seriesName }}
    </div>
  </RouterLink>
</template>

<script setup>
import { computed } from 'vue'
import { useUIStore } from '@/stores/ui'
import { IS_TAURI_BUILD, resolveDataUrl } from '@/utils/assetUrl'
import { getTauriDataOrigin, hasLocalSeriesIcon } from '@/utils/remoteData'

const props = defineProps({
  seriesName: {
    type: String,
    required: true,
  },
  seriesData: {
    type: Object,
    required: true,
  },
  isCompact: {
    type: Boolean,
    default: false,
  },
})

const uiStore = useUIStore()
const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)

const displayPrefixes = computed(
  () =>
    props.seriesData.displayPrefixes ??
    props.seriesData.prefixes.map((p) => p.replace('[cn]', '')).join(', ')
)

const seriesIconUrl = computed(() => {
  const encoded = encodeURIComponent(props.seriesData.id)
  if (!IS_TAURI_BUILD) return `/series-icons/original/${encoded}.webp`
  if (hasLocalSeriesIcon(props.seriesData.id)) {
    return resolveDataUrl(`series-icons/original/${encoded}.webp`)
  }
  return `${getTauriDataOrigin()}/series-icons/original/${encoded}.webp`
})
</script>

<style scoped>
.series-card {
  width: 100%;
  min-width: 0;
  text-decoration: none;
  color: inherit;
  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  text-rendering: geometricPrecision;
  backface-visibility: hidden;
  box-shadow: none !important;
}

.series-card:not(.compact) {
  contain: layout style;
}

.image-wrapper {
  flex: 0 0 auto;
  aspect-ratio: 1;
  overflow: hidden;
  box-shadow: none !important;
}

.pill-content {
  box-shadow: none !important;
}

.series-image {
  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

/* === Standard Mode Hover === */
@media (hover: hover) {
  .series-card:not(.compact):hover {
    transform: translateY(-4px);
  }

  /* === Compact Mode Hover === */
  .series-card.compact:hover {
    transform: translateY(-4px);
  }

  .series-card.compact:hover .series-image {
    transform: scale(1.06);
  }

  .series-card.compact:hover .hover-overlay {
    opacity: 1;
  }
}

.hover-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.75) 100%);
  opacity: 0;
  transition: opacity 0.25s ease;
  z-index: 2;
}

.series-card.compact:hover .hover-overlay {
  opacity: 1;
}

.pill-sub-content {
  font-size: 0.7rem;
  min-width: 0;
}

@media (max-width: 959.98px) {
  .pill-sub-content {
    font-size: 0.6rem;
  }
}

@media (max-width: 599.98px) {
  .pill-sub-content {
    font-size: 0.5rem;
  }
}
</style>
