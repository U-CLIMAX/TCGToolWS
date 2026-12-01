import { useUIStore } from '@/stores/ui'

const CN_TIMEZONES = new Set([
  'Asia/Shanghai',
  'Asia/Chongqing',
  'Asia/Chungking',
  'Asia/Harbin',
  'Asia/Urumqi',
  'Asia/Kashgar',
  'PRC',
])

export async function runIPGeolocation() {
  const uiStore = useUIStore()

  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const country = !timeZone || CN_TIMEZONES.has(timeZone) ? 'CN' : 'GLOBAL'
    if (uiStore.country !== country) {
      uiStore.country = country
    }
  } catch (error) {
    console.error('Failed to detect region from timezone:', error)
    if (!uiStore.country) {
      uiStore.country = 'CN'
    }
  }
}
