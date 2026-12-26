<template>
  <div class="releases-view h-full flex flex-col">
    <div
      ref="scrollContainerRef"
      class="releases-scroll h-full overflow-y-auto themed-scrollbar"
      :style="{ '--sb-margin-top': '27px' }"
    >
      <div
        class="mx-auto w-full md:max-w-[900px] lg:max-w-[1200px] xl:max-w-[1800px]"
        :class="smAndUp ? 'mt-8 pb-12 px-4' : 'p-4 pb-10'"
      >
        <div class="px-3">
          <div class="flex items-center" :class="smAndUp ? 'gap-4 mb-8' : 'gap-3 mb-4'">
            <UiAvatar
              color="light-blue-accent-3"
              :size="smAndUp ? 77 : 56"
              class="rounded-circle shadow-sm p-2"
            >
              <UiIcon :icon="calendarIcon" :size="smAndUp ? 56 : 40" />
            </UiAvatar>
            <div>
              <h1 :class="smAndUp ? 'text-h4' : 'text-h5'" class="font-bold mb-1">发售时间</h1>
              <div class="text-caption text-medium-emphasis -mt-1">已确定发售时间系列</div>
            </div>
          </div>

          <div
            class="h-[3px] bg-[rgba(var(--ui-border-color),var(--ui-border-opacity))]"
            :class="smAndUp ? 'mb-6' : 'mb-4'"
            :style="{ width: smAndUp ? '60%' : '100%' }"
          />

          <div v-if="!smAndUp" class="mb-5">
            <InsetTabs
              v-model="activeMobileGame"
              :options="RELEASE_GAME_OPTIONS"
              :color="activeMobileGame === 'wsr' ? 'ws-rose' : 'primary'"
              :grow="false"
            />
          </div>

          <div
            v-if="!isLoading && errorMessage"
            class="text-center text-medium-emphasis py-16 px-4"
          >
            <div class="text-body-1 mb-3">{{ errorMessage }}</div>
            <UiBtn
              variant="tonal"
              color="primary"
              rounded="pill"
              size="small"
              @click="fetchReleases"
            >
              重新加载
            </UiBtn>
          </div>

          <!-- Desktop: Two stacked draggable horizontal timelines (Row 1 WS, Row 2 WSR) -->
          <template v-else-if="!isLoading && smAndUp">
            <section
              v-for="section in DESKTOP_SECTIONS"
              :key="section.game"
              class="release-section mb-10"
            >
              <h2 class="text-subtitle-1 font-bold text-medium-emphasis mb-4">
                {{ section.title }}
              </h2>

              <div
                v-if="groupsByGame[section.game].length === 0"
                class="text-center text-medium-emphasis py-8"
              >
                暂无已确定发售时间的商品
              </div>

              <div
                v-else
                class="timeline-track"
                :class="{ 'is-dragging': draggingGame === section.game }"
                @pointerdown="onTrackPointerDown($event, section.game)"
                @pointermove="onTrackPointerMove"
                @pointerup="onTrackPointerEnd"
                @pointercancel="onTrackPointerEnd"
                @click.capture="onTrackClickCapture"
              >
                <div
                  v-for="group in groupsByGame[section.game]"
                  :key="group.date"
                  class="date-group"
                >
                  <div class="date-group-cards">
                    <a
                      v-for="item in group.items"
                      :key="item.id"
                      :href="item.url || undefined"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="release-card"
                      :class="section.cardClass"
                      draggable="false"
                    >
                      <div class="release-thumb">
                        <img
                          v-if="item.imageUrl"
                          :src="item.imageUrl"
                          :alt="item.name"
                          loading="lazy"
                          decoding="async"
                          draggable="false"
                        />
                        <span v-else class="text-caption text-grey">暂无图片</span>
                      </div>

                      <div class="release-name" :title="item.name">{{ item.name }}</div>
                      <span v-if="item.categoryLabel" class="release-tag">{{
                        item.categoryLabel
                      }}</span>
                    </a>
                  </div>

                  <div class="date-group-axis">
                    <span class="axis-dot" aria-hidden="true" />
                    <time class="release-date font-DINCond" :datetime="group.date">
                      <span class="date-year">{{ group.year }}.</span>{{ group.monthDay }}
                    </time>
                    <span v-if="group.items.length > 1" class="axis-dot" aria-hidden="true" />
                    <span class="axis-line" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </section>
          </template>

          <!-- Mobile: Single vertical timeline switched by InsetTabs (grouped by date) -->
          <template v-else-if="!isLoading">
            <div
              v-if="groupsByGame[activeMobileGame].length === 0"
              class="text-center text-medium-emphasis py-12"
            >
              暂无已确定发售时间的商品
            </div>

            <div v-else class="mobile-timeline">
              <div
                v-for="group in groupsByGame[activeMobileGame]"
                :key="group.date"
                class="mobile-group"
              >
                <time class="mobile-date font-DINCond" :datetime="group.date">
                  <span class="date-year">{{ group.year }}.</span>{{ group.monthDay }}
                </time>

                <div class="mobile-rail" aria-hidden="true">
                  <span class="axis-dot" />
                  <span class="mobile-rail-line" />
                </div>

                <div class="mobile-cards">
                  <a
                    v-for="item in group.items"
                    :key="item.id"
                    :href="item.url || undefined"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="mobile-card"
                    :class="activeMobileGame === 'wsr' ? 'mobile-card--wsr' : 'mobile-card--ws'"
                  >
                    <div class="release-thumb">
                      <img
                        v-if="item.imageUrl"
                        :src="item.imageUrl"
                        :alt="item.name"
                        loading="lazy"
                        decoding="async"
                      />
                      <span v-else class="text-caption text-grey">暂无图片</span>
                    </div>
                    <div class="mobile-name">{{ item.name }}</div>
                    <span v-if="item.categoryLabel" class="release-tag">{{
                      item.categoryLabel
                    }}</span>
                  </a>
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>

    <BackToTopButton :scroll-container="scrollContainerRef" />
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { useSeoMeta, useHead } from '@unhead/vue'
import { useDisplay } from '@/composables/useDisplay'
import { useUIStore } from '@/stores/ui'
import calendarIcon from '@/assets/ui/calendar.svg'
import { apiFetch, getApiBaseUrl, getWebsiteUrl } from '@/utils/api'
import { GAME_TYPE_OPTIONS } from '@/maps/game-types'
import { PRODUCT_CATEGORIES } from '@/maps/product-category-map'

definePage({
  name: 'Releases',
  meta: { group: 'toolbox' },
})

useSeoMeta({
  title: '发售时间 | U-CLIMAX',
  description: '最新 Weiβ Schwarz (WS / WSR) 已确定发售时间商品一览。',
  ogTitle: '发售时间 | U-CLIMAX',
  ogDescription: '最新 Weiβ Schwarz (WS / WSR) 已确定发售时间商品一览。',
})

useHead({
  link: [{ rel: 'canonical', href: `${getWebsiteUrl()}/releases` }],
})

const RELEASE_GAME_OPTIONS = GAME_TYPE_OPTIONS.filter((opt) => opt.value !== 'wsc')
const DESKTOP_SECTIONS = [
  { game: 'ws', title: 'Weiβ Schwarz', cardClass: 'release-card--ws' },
  { game: 'wsr', title: 'Weiβ Schwarz Rose', cardClass: 'release-card--wsr' },
]

const { smAndUp } = useDisplay()
const uiStore = useUIStore()

const scrollContainerRef = ref(null)
const isLoading = ref(true)
const errorMessage = ref('')
const groupsByGame = shallowRef({ ws: [], wsr: [] })
const activeMobileGame = ref('ws')

const formatAndGroupByDate = (list, apiBase) => {
  if (!list?.length) return []
  const groups = []

  for (const item of list) {
    const formatted = {
      id: item.id,
      name: item.name,
      categoryLabel: PRODUCT_CATEGORIES[item.category] || '',
      url: item.url,
      imageUrl: item.imageKey
        ? `${apiBase}/api/releases/image/${encodeURIComponent(item.imageKey)}`
        : '',
    }

    const last = groups[groups.length - 1]
    if (last?.date === item.date) {
      last.items.push(formatted)
    } else {
      const date = item.date
      groups.push({
        date,
        year: date.slice(0, 4),
        monthDay: `${date.slice(5, 7)}.${date.slice(8, 10)}`,
        items: [formatted],
      })
    }
  }

  return groups
}

let fetchController = null

const fetchReleases = async () => {
  fetchController?.abort()
  const controller = new AbortController()
  fetchController = controller
  isLoading.value = true
  uiStore.setLoading(true, { mode: 'page' })
  errorMessage.value = ''

  try {
    const res = await apiFetch('/api/releases', { signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const apiBase = getApiBaseUrl()
    groupsByGame.value = {
      ws: formatAndGroupByDate(data.ws, apiBase),
      wsr: formatAndGroupByDate(data.wsr, apiBase),
    }
  } catch (err) {
    if (err?.name === 'AbortError') return
    errorMessage.value = !navigator.onLine
      ? '当前处于离线状态，无法获取发售时间信息'
      : '获取发售时间失败，请稍后重试'
  } finally {
    if (!controller.signal.aborted) {
      isLoading.value = false
      uiStore.setLoading(false, { mode: 'page' })
    }
  }
}

// Mouse drag-to-scroll for desktop horizontal timelines
const DRAG_THRESHOLD_PX = 5
const draggingGame = ref('')
let dragEl = null
let dragPointerId = null
let dragStartX = 0
let dragStartScrollLeft = 0
let dragMoved = false
let suppressNextClick = false

const onTrackPointerDown = (e, game) => {
  if (e.pointerType !== 'mouse' || e.button !== 0) return
  dragEl = e.currentTarget
  dragPointerId = e.pointerId
  dragStartX = e.clientX
  dragStartScrollLeft = dragEl.scrollLeft
  dragMoved = false
  suppressNextClick = false
  draggingGame.value = game
}

const onTrackPointerMove = (e) => {
  if (!dragEl || e.pointerId !== dragPointerId) return
  const dx = e.clientX - dragStartX
  if (!dragMoved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
    dragMoved = true
    suppressNextClick = true
    dragEl.setPointerCapture(dragPointerId)
  }
  if (dragMoved) {
    dragEl.scrollLeft = dragStartScrollLeft - dx
  }
}

const onTrackPointerEnd = (e) => {
  if (!dragEl || e.pointerId !== dragPointerId) return
  if (dragMoved && dragEl.hasPointerCapture(dragPointerId)) {
    dragEl.releasePointerCapture(dragPointerId)
  }
  dragEl = null
  dragPointerId = null
  dragMoved = false
  draggingGame.value = ''
}

const onTrackClickCapture = (e) => {
  if (suppressNextClick) {
    e.preventDefault()
    e.stopPropagation()
    suppressNextClick = false
  }
}

onMounted(fetchReleases)

onUnmounted(() => {
  fetchController?.abort()
  fetchController = null
  dragEl = null
  dragPointerId = null
  uiStore.setLoading(false, { mode: 'page' })
})
</script>

<style scoped>
[data-theme='light'] .releases-view {
  background-color: rgba(243, 241, 241, 0.7);
}

[data-theme='dark'] .releases-view {
  background-color: rgba(44, 43, 43, 0.7);
}

.releases-scroll {
  container-type: inline-size;
  overflow-x: hidden;
}

/* Desktop horizontal draggable timeline: left-aligned with v-container, full-bleed to viewport edges */
.timeline-track {
  display: flex;
  gap: 128px;
  overflow-x: auto;
  overflow-y: hidden;
  margin-inline: calc(50% - 50cqw);
  padding: 6px 48px 16px calc(50cqw - 50% + 2px);
  cursor: grab;
  user-select: none;
  scrollbar-width: none;
  -webkit-mask-image: linear-gradient(
    to right,
    transparent 0,
    #000 36px,
    #000 calc(100% - 48px),
    transparent 100%
  );
  mask-image: linear-gradient(
    to right,
    transparent 0,
    #000 36px,
    #000 calc(100% - 48px),
    transparent 100%
  );
}

.timeline-track::-webkit-scrollbar {
  display: none;
}

.timeline-track.is-dragging {
  cursor: grabbing;
}

.date-group {
  flex: none;
  display: flex;
  flex-direction: column;
}

.date-group-cards {
  display: flex;
  gap: 22px;
}

.release-card,
.mobile-card {
  display: flex;
  flex-direction: column;
  text-decoration: none;
  color: inherit;
}

.release-card--ws {
  width: 184px;
}

.release-card--wsr {
  width: 300px;
}

.release-thumb {
  width: 100%;
  border-radius: 22px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.release-card--ws .release-thumb,
.mobile-card--ws .release-thumb {
  aspect-ratio: 1 / 1;
  padding: 12px;
  background-color: #ffffff;
  border: 1px solid rgba(0, 0, 0, 0.06);
}

.release-card--wsr .release-thumb,
.mobile-card--wsr .release-thumb {
  aspect-ratio: 16 / 9;
}

.mobile-card--wsr .release-thumb {
  border-radius: 16px;
}

.release-card:hover .release-thumb {
  transform: translateY(-3px);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.14);
}

.release-thumb img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
}

.release-card--wsr .release-thumb img,
.mobile-card--wsr .release-thumb img {
  object-fit: cover;
}

.release-name {
  margin-top: 10px;
  font-size: 14px;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.release-tag {
  align-self: flex-start;
  margin-top: 6px;
  min-width: 76px;
  padding: 2px 14px;
  border-radius: 999px;
  background-color: #2196f3;
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.5;
  text-align: center;
}

/* Shared timeline axis */
.date-group-axis {
  display: flex;
  align-items: center;
  margin-top: 16px;
  margin-right: -116px;
}

.date-group:last-child .date-group-axis {
  margin-right: 0;
}

.axis-dot {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background-color: #2196f3;
  border: 4px solid #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.14);
  flex: none;
}

.release-date,
.mobile-date {
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}

.release-date {
  font-size: 28px;
  margin: 0 18px;
}

.date-year {
  font-size: 0.6em;
  font-weight: 600;
  opacity: 0.85;
}

.axis-line,
.mobile-rail-line {
  flex: 1;
  background-color: rgba(128, 128, 128, 0.34);
  border-radius: 1px;
}

.axis-line {
  height: 2px;
  margin-left: 12px;
}

.date-group:last-child .axis-line {
  opacity: 0.35;
}

/* Mobile vertical timeline (left date, center rail, right stacked cards) */
.mobile-timeline {
  padding-bottom: 72px;
}

.mobile-group {
  display: grid;
  grid-template-columns: 92px 16px minmax(0, 1fr);
  column-gap: 14px;
  padding-bottom: 28px;
}

.mobile-group:last-child {
  padding-bottom: 0;
}

.mobile-date {
  text-align: right;
  font-size: 25px;
  padding-top: 8px;
}

.mobile-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 12px;
}

.mobile-rail-line {
  width: 2px;
  margin-top: 12px;
  margin-bottom: -18px;
}

.mobile-group:last-child .mobile-rail-line {
  margin-bottom: 0;
  opacity: 0.35;
}

.mobile-cards {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.mobile-card--ws {
  max-width: 176px;
}

.mobile-card--wsr {
  max-width: 224px;
}

.mobile-name {
  margin-top: 8px;
  font-size: 13px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
