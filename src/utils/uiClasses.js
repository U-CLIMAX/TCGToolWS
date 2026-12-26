// Static UnoCSS token maps so dynamic props (e.g. rounded="xxl", :elevation="2")
// are always statically discovered in both Vite dev HMR and production builds.

const ROUNDED_CLASS_MAP = {
  '0': 'rounded-none',
  'none': 'rounded-none',
  'sm': 'rounded-sm',
  'md': 'rounded-md',
  '3sm': 'rounded-3sm',
  'lg': 'rounded-lg',
  '3md': 'rounded-3md',
  '2lg': 'rounded-2lg',
  '5md': 'rounded-5md',
  'xl': 'rounded-xl',
  'xxl': 'rounded-xxl',
  'pill': 'rounded-pill',
  'circle': 'rounded-circle',
  't-xl': 'rounded-t-xl',
  't-2lg': 'rounded-t-2lg',
  'b-xl': 'rounded-b-xl',
}

const ELEVATION_CLASS_MAP = {
  0: 'elevation-0',
  1: 'elevation-1',
  2: 'elevation-2',
  3: 'elevation-3',
  4: 'elevation-4',
  6: 'elevation-6',
  8: 'elevation-8',
}

export const getRoundedClass = (rounded, fallback = 'rounded-lg') => {
  if (rounded === false || rounded === '' || rounded === undefined || rounded === null) {
    return fallback
  }
  return ROUNDED_CLASS_MAP[String(rounded)] || fallback
}

export const getElevationClass = (elevation, fallback = '') => {
  if (elevation === undefined || elevation === null || elevation === '') {
    return fallback
  }
  return ELEVATION_CLASS_MAP[Number(elevation)] ?? fallback
}
