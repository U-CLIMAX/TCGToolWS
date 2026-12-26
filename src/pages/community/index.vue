<template>
  <div class="community-view h-full flex flex-col">
    <VirtualGrid
      ref="virtualGridRef"
      :items="gridItems"
      item-key="id"
      :resolve-grid="resolveCommunityGrid"
      :estimate-row-height="estimateCommunityRowHeight"
      content-class="mx-auto w-full md:max-w-[900px] lg:max-w-[1200px] xl:max-w-[1800px] pt-4 px-3"
      :grid-class="{ 'filtering-fade': isFiltering }"
      class="h-full themed-scrollbar py-4"
      :style="{ '--sb-margin-top': '27px' }"
    >
      <template #before>
        <!-- Header Area -->
        <div
          class="mx-auto w-full md:max-w-[900px] lg:max-w-[1200px] xl:max-w-[1800px] shrink-0 px-3"
          :class="{ 'mt-4': smAndUp }"
        >
          <div
            class="header-section flex items-center"
            :class="smAndUp ? 'gap-4 mb-8' : 'gap-3 mb-4'"
          >
            <UiAvatar
              color="light-blue-accent-3"
              :size="smAndUp ? 77 : 56"
              class="rounded-circle shadow-sm p-2"
            >
              <UiIcon :icon="crowdIcon" :size="smAndUp ? 56 : 40" />
            </UiAvatar>
            <div>
              <h1 :class="smAndUp ? 'text-h4' : 'text-h5'" class="font-bold mb-1">
                WS 玩家社群查询
              </h1>
              <p :class="smAndUp ? 'text-subtitle-1' : 'text-body-2'">
                查看 ws 玩家与店家交流群信息
              </p>
              <div class="text-caption text-medium-emphasis -mt-1 opacity-80">
                数据来源：银龙的TCG上位搬运
              </div>
            </div>
          </div>

          <!-- Search & Filter -->
          <div class="w-full py-4">
            <div class="grid grid-cols-12 mb-4">
              <div class="col-span-12 sm:col-span-6 xl:col-span-3">
                <UiInput
                  v-model="filters.search"
                  placeholder="搜索群聊名称"
                  variant="outlined"
                  rounded="pill"
                  color="primary"
                  hide-details
                  clearable
                  @update:model-value="handleSearch"
                >
                  <template #prepend-inner>
                    <UiIcon color="primary" icon="i-mdi:magnify" :size="20" />
                  </template>
                </UiInput>
              </div>
            </div>

            <div class="grid grid-cols-12 items-center gap-2">
              <div class="col-span-12 sm:col-span-5 md:col-span-3 xl:col-span-2">
                <div
                  class="flex items-center border-2 border-solid border-[rgba(var(--ui-primary),var(--ui-border-opacity))] rounded-pill p-2"
                >
                  <div class="flex items-center px-6 shrink-0 gap-2">
                    <UiIcon
                      icon="i-mdi:map-marker-outline"
                      :size="20"
                      class="text-medium-emphasis"
                    />
                    <span class="text-body-1 text-medium-emphasis">省市</span>
                  </div>

                  <div class="flex-1 min-w-0">
                    <UiCombobox
                      v-model="filters.province"
                      :items="provinces"
                      placeholder="全国"
                      variant="solo"
                      bg-color="primary"
                      rounded="pill"
                      density="compact"
                      hide-details
                      clearable
                      :menu-class="uiStore.menuClass"
                      @update:model-value="handleProvinceChange"
                    />
                  </div>
                </div>
              </div>

              <div class="col-span-12 sm:col-span-3 md:col-span-2 xl:col-span-1">
                <UiCombobox
                  v-model="filters.city"
                  :items="cities"
                  placeholder="城市"
                  variant="solo-filled"
                  :bg-color="isDark ? 'grey-lighten-2' : 'grey-lighten-3'"
                  rounded="pill"
                  density="compact"
                  hide-details
                  clearable
                  :disabled="!filters.province || cities.length === 0"
                  :menu-class="uiStore.menuClass"
                  @update:model-value="handleCityChange"
                />
              </div>

              <div class="col-span-12 sm:col-span-3 md:col-span-2 xl:col-span-1">
                <UiCombobox
                  v-model="filters.district"
                  :items="districts"
                  placeholder="区域"
                  variant="solo-filled"
                  :bg-color="isDark ? 'grey-lighten-4' : 'grey-lighten-3'"
                  rounded="pill"
                  density="compact"
                  hide-details
                  clearable
                  :disabled="
                    !filters.province ||
                    (cities.length > 0 && !filters.city) ||
                    districts.length === 0
                  "
                  :menu-class="uiStore.menuClass"
                  @update:model-value="handleSearch"
                />
              </div>
            </div>
          </div>
        </div>
      </template>

      <template #default="{ item }">
        <!-- 问卷调查卡片 (始终在首位) -->
        <div
          v-if="item.__isSurvey"
          class="h-40 relative overflow-hidden survey-card w-full rounded-xl"
        >
          <div class="p-5 flex flex-col h-full relative z-1">
            <div class="flex justify-between items-start mb-1">
              <div>
                <div class="text-h6 font-bold text-white mb-1">填写问卷</div>
                <div class="text-white text-body-2">用于上传群组信息</div>
              </div>
              <UiIcon color="white" :size="13" class="pt-3" icon="i-mdi:arrow-collapse-up" />
            </div>

            <div class="mt-auto flex justify-between items-end">
              <div class="text-caption text-white pr-3 my-auto">
                各地区TCG社群团体联系方式收集表
              </div>
              <UiBtn
                variant="elevated"
                rounded="pill"
                color="white"
                size="small"
                class="!px-3"
                @click.prevent="openSurvey"
              >
                <UiIcon color="primary" :size="28" icon="i-mdi:arrow-right-thin" />
              </UiBtn>
            </div>
          </div>
        </div>

        <!-- 社区卡片 -->
        <div
          v-else
          class="community-card bg-surface relative overflow-hidden w-full rounded-xl"
          :class="{ 'glass-card': hasBackgroundImage }"
        >
          <i
            :class="[
              item.contactIcon,
              'bg-watermark-icon',
              isDark ? 'text-grey-darken-1' : 'text-grey-lighten-1',
            ]"
            aria-hidden="true"
          />

          <div class="p-4 flex flex-col h-full relative z-1">
            <div class="flex gap-2 mb-2">
              <span class="community-chip">{{ item.province }}</span>
              <span v-if="item.district" class="community-chip">{{ item.district }}</span>
            </div>

            <div class="mb-6">
              <div
                class="text-subtitle-1 font-bold text-medium-emphasis pr-4"
                style="line-height: 1.2"
              >
                {{ item.name }}
              </div>
            </div>

            <div class="rounded-lg p-2 mt-auto flex items-center relative community-contact-bar">
              <div class="flex-1 overflow-hidden px-1">
                <div class="text-caption text-medium-emphasis" style="font-size: 10px !important">
                  {{ item.contactLabel }}
                </div>
                <div class="text-h6 truncate text-medium-emphasis font-DINCond">
                  {{ item.contactInfo }}
                </div>
              </div>
              <button
                type="button"
                class="community-copy-btn"
                title="复制联系方式"
                aria-label="复制联系方式"
                @click="copyContact(item.contactInfo)"
              >
                <i class="i-mdi:content-copy text-[16px]" />
              </button>
            </div>
          </div>
        </div>
      </template>

      <template #after>
        <div v-if="filteredAllItems.length === 0" class="text-center text-medium-emphasis mt-10">
          暂无符合条件的社区信息
        </div>
      </template>
    </VirtualGrid>

    <BackToTopButton :scroll-container="scrollContainer" />
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { useDisplay } from '@/composables/useDisplay'
import { useTheme } from '@/composables/useTheme'
import { useSeoMeta, useHead } from '@unhead/vue'
import { getWebsiteUrl } from '@/utils/api'
import { useUIStore } from '@/stores/ui'
import { useSnackbar } from '@/composables/useSnackbar'
import { writeText } from '@/utils/clipboard'
import rawCSV from '@/assets/community/ws.csv?raw'

import crowdIcon from '@/assets/ui/crowd.svg'

definePage({
  name: 'Community',
  meta: { group: 'toolbox' },
})

useSeoMeta({
  title: '玩家社群 | U-CLIMAX',
  description: '加入 Weiβ Schwarz 玩家社群与各地卡牌交流群，交流构筑心得。',
  ogTitle: '玩家社群 | U-CLIMAX',
  ogDescription: '加入 Weiβ Schwarz 玩家社群与各地卡牌交流群，交流构筑心得。',
})

const siteUrl = getWebsiteUrl()

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/community` }],
})

const SURVEY_URL = 'https://docs.qq.com/form/page/DYUtZZ0V0dU9mcWtB'
const SURVEY_ITEM = Object.freeze({ __isSurvey: true, id: '__survey__' })

const getContactIcon = (type) => {
  if (type.includes('QQ')) return 'i-mdi:qqchat'
  if (type.includes('微信')) return 'i-mdi:wechat'
  return 'i-mdi:account-box-outline'
}

const getContactLabel = (type) => {
  if (type.includes('QQ')) return 'QQ 群号'
  if (type.includes('微信')) return '微信群号'
  return type
}

const parseCSV = () => {
  const lines = rawCSV.split('\n')
  const items = []
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    const values = line.split(',')
    if (values.length < 6) continue
    const contactType = values[4]
    items.push({
      id: `${values[3]}-${values[5]}-${i}`,
      province: values[0],
      city: values[1],
      district: values[2],
      name: values[3],
      _nameLower: values[3].toLowerCase(),
      contactIcon: getContactIcon(contactType),
      contactLabel: getContactLabel(contactType),
      contactInfo: values[5],
    })
  }
  return items
}

// Parse CSV once at module load (static data never mutates)
const allItems = parseCSV()
const provinces = Array.from(new Set(allItems.map((i) => i.province).filter(Boolean))).sort()

const uiStore = useUIStore()
const { isDark } = useTheme()
const { smAndUp } = useDisplay()
const { triggerSnackbar } = useSnackbar()

const hasBackgroundImage = computed(() => !!uiStore.backgroundImage)

const virtualGridRef = ref(null)
const scrollContainer = computed(() => virtualGridRef.value?.scrollEl || null)

const filters = ref({
  province: null,
  city: null,
  district: null,
  search: '',
})

const cities = computed(() => {
  const prov = filters.value.province
  if (!prov) return []
  const set = new Set()
  for (let i = 0; i < allItems.length; i++) {
    const item = allItems[i]
    if (item.province === prov && item.city) set.add(item.city)
  }
  return Array.from(set).sort()
})

const districts = computed(() => {
  const prov = filters.value.province
  if (!prov) return []
  const hasCities = cities.value.length > 0
  const city = filters.value.city
  if (hasCities && !city) return []
  const set = new Set()
  for (let i = 0; i < allItems.length; i++) {
    const item = allItems[i]
    if (item.province === prov && (!hasCities || item.city === city) && item.district) {
      set.add(item.district)
    }
  }
  return Array.from(set).sort()
})

const filteredAllItems = computed(() => {
  const { province, city, district, search } = filters.value
  const searchLower = search ? search.toLowerCase() : ''
  return allItems.filter((item) => {
    if (province && item.province !== province) return false
    if (city && item.city !== city) return false
    if (district && item.district !== district) return false
    if (searchLower && !item._nameLower.includes(searchLower)) return false
    return true
  })
})

const gridItems = computed(() => [SURVEY_ITEM, ...filteredAllItems.value])

const resolveCommunityGrid = (_containerWidth, viewportWidth) => {
  if (viewportWidth >= 1920) return { cols: 6, gap: 24 }
  if (viewportWidth >= 1280) return { cols: 4, gap: 24 }
  if (viewportWidth >= 960) return { cols: 3, gap: 24 }
  if (viewportWidth >= 600) return { cols: 2, gap: 8 }
  return { cols: 1, gap: 8 }
}

const estimateCommunityRowHeight = () => 160

const isFiltering = ref(false)
let filterTimer = null

const handleSearch = () => {
  isFiltering.value = true
  if (filterTimer) clearTimeout(filterTimer)
  filterTimer = setTimeout(() => {
    virtualGridRef.value?.reset()
    isFiltering.value = false
    filterTimer = null
  }, 120)
}

const handleProvinceChange = () => {
  filters.value.city = null
  filters.value.district = null
  handleSearch()
}

const handleCityChange = () => {
  filters.value.district = null
  handleSearch()
}

const openSurvey = () => {
  window.open(SURVEY_URL, '_blank', 'noopener,noreferrer')
}

const copyContact = async (info) => {
  try {
    await writeText(info)
    triggerSnackbar('已复制联系方式', 'success')
  } catch (err) {
    console.error('Failed to copy: ', err)
    triggerSnackbar('复制失败', 'error')
  }
}

onUnmounted(() => {
  if (filterTimer) clearTimeout(filterTimer)
})
</script>

<style scoped>
[data-theme='light'] .community-view {
  background-color: rgba(243, 241, 241, 0.7);
}

[data-theme='dark'] .community-view {
  background-color: rgba(44, 43, 43, 0.7);
}

.header-section {
  padding-left: 8px;
}

.bg-watermark-icon {
  position: absolute;
  right: 4px;
  top: 2px;
  font-size: 100px !important;
  opacity: 0.7;
  pointer-events: none;
  z-index: 0;
}

.bg-watermark-icon.i-mdi\:qqchat {
  transform: scaleX(0.85);
}

.survey-card {
  background: linear-gradient(90deg, #1a0455 0%, #010645 100%) !important;
  cursor: pointer;
  text-decoration: none;
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.08),
    0 4px 24px rgba(45, 52, 128, 0.45),
    0 1px 4px rgba(0, 0, 0, 0.2) !important;
}

.community-card {
  height: 160px;
  contain: layout style;
}

.community-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 9999px;
  background-color: #eceff1;
  color: rgb(var(--ui-primary));
  line-height: 1.2;
}

[data-theme='dark'] .community-chip {
  background-color: rgba(255, 255, 255, 0.08);
}

.community-contact-bar {
  background-color: rgba(var(--ui-surface), 0.3);
  backdrop-filter: blur(6px);
}

.community-copy-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: none;
  background-color: rgb(var(--ui-primary));
  color: #ffffff;
  cursor: pointer;
  flex-shrink: 0;
  transition:
    opacity 0.2s ease,
    transform 0.1s ease;
}

.community-copy-btn:hover {
  opacity: 0.85;
}

.community-copy-btn:active {
  transform: scale(0.92);
}

.filtering-fade :deep(.virtual-grid-item:not([data-vg-key='__survey__'])) {
  opacity: 0;
  transform: translateY(8px);
  pointer-events: none;
  transition:
    opacity 0.2s cubic-bezier(0.25, 0.8, 0.25, 1),
    transform 0.2s cubic-bezier(0.25, 0.8, 0.25, 1);
}
</style>
