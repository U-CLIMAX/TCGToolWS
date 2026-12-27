/**
 * Centralized semantic & Material color resolution for Ui* component `:color` props.
 * Matches unocss.config.js theme colors and _tokens.css CSS custom properties.
 */

const SEMANTIC_VAR_MAP = {
  'background': '--ui-background',
  'surface': '--ui-surface',
  'on-surface': '--ui-on-surface',
  'surface-bright': '--ui-surface-bright',
  'surface-light': '--ui-surface-light',
  'surface-variant': '--ui-surface-variant',
  'on-surface-variant': '--ui-on-surface-variant',
  'primary': '--ui-primary',
  'primary-darken-1': '--ui-primary-darken-1',
  'secondary': '--ui-secondary',
  'secondary-darken-1': '--ui-secondary-darken-1',
  'error': '--ui-error',
  'info': '--ui-info',
  'success': '--ui-success',
  'warning': '--ui-warning',
  'default': '--ui-default',
  'ws-rose': '--ui-ws-rose',
  'ws-cn': '--ui-ws-cn',
  'grey-btn': '--ui-grey-btn',
  'currency': '--ui-currency',
}

const MATERIAL_HEX_MAP = {
  'amber': '#ffc107',
  'amber-darken-1': '#ffb300',
  'amber-darken-2': '#ffa000',
  'blue': '#2196f3',
  'blue-accent-2': '#448aff',
  'blue-darken-1': '#1e88e5',
  'blue-grey': '#607d8b',
  'blue-grey-lighten-2': '#90a4ae',
  'blue-grey-lighten-4': '#cfd8dc',
  'cyan': '#00bcd4',
  'cyan-accent-2': '#18ffff',
  'deep-orange': '#ff5722',
  'deep-orange-darken-2': '#e64a19',
  'deep-purple-darken-2': '#512da8',
  'deep-purple-lighten-1': '#7e57c2',
  'green': '#4caf50',
  'green-darken-1': '#43a047',
  'green-lighten-2': '#81c784',
  'grey': '#9e9e9e',
  'grey-darken-1': '#757575',
  'grey-darken-2': '#616161',
  'grey-darken-3': '#424242',
  'grey-darken-4': '#212121',
  'grey-lighten-1': '#bdbdbd',
  'grey-lighten-2': '#e0e0e0',
  'grey-lighten-3': '#eeeeee',
  'grey-lighten-4': '#f5f5f5',
  'grey-lighten-5': '#fafafa',
  'indigo': '#3f51b5',
  'indigo-darken-1': '#3949ab',
  'indigo-lighten-2': '#7986cb',
  'light-blue': '#03a9f4',
  'light-blue-accent-3': '#00b0ff',
  'light-blue-darken-1': '#039be5',
  'light-blue-lighten-2': '#4fc3f7',
  'orange': '#ff9800',
  'orange-lighten-2': '#ffb74d',
  'pink': '#e91e63',
  'pink-accent-3': '#f50057',
  'purple': '#9c27b0',
  'red': '#f44336',
  'red-accent-2': '#ff5252',
  'red-accent-3': '#ff1744',
  'teal': '#009688',
  'teal-accent-3': '#1de9b6',
  'teal-accent-4': '#00bfa5',
  'teal-darken-1': '#00897b',
  'teal-lighten-1': '#26a69a',
  'yellow': '#ffeb3b',
  'yellow-accent-4': '#ffd600',
  'white': '#ffffff',
  'black': '#000000',
  'transparent': 'transparent',
}

const DARK_TEXT_COLORS = new Set([
  'white',
  'amber',
  'amber-darken-1',
  'amber-darken-2',
  'cyan-accent-2',
  'teal-accent-3',
  'yellow-accent-4',
  'green-lighten-2',
  'orange-lighten-2',
  'light-blue-lighten-2',
  'blue-grey-lighten-2',
  'blue-grey-lighten-4',
  'grey-lighten-1',
  'grey-lighten-2',
  'grey-lighten-3',
  'grey-lighten-4',
  'grey-lighten-5',
  'currency',
  'ws-cn',
  'warning',
])

const hexToRgbTriplet = (hex) => {
  const clean = hex.replace('#', '')
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16)
    const g = parseInt(clean[1] + clean[1], 16)
    const b = parseInt(clean[2] + clean[2], 16)
    return `${r}, ${g}, ${b}`
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16)
    const g = parseInt(clean.slice(2, 4), 16)
    const b = parseInt(clean.slice(4, 6), 16)
    return `${r}, ${g}, ${b}`
  }
  return null
}

/**
 * Resolve a color token (semantic, Material, or raw CSS color) to a valid CSS color value.
 * @param {string | undefined | null} color
 * @param {number} [alpha] Optional alpha 0..1
 */
export const resolveColor = (color, alpha) => {
  if (!color) return undefined
  if (color === 'transparent') return 'transparent'

  const cssVar = SEMANTIC_VAR_MAP[color]
  if (cssVar) {
    return alpha !== undefined ? `rgba(var(${cssVar}), ${alpha})` : `rgb(var(${cssVar}))`
  }

  const matHex = MATERIAL_HEX_MAP[color]
  if (matHex) {
    if (alpha === undefined) return matHex
    const rgb = hexToRgbTriplet(matHex)
    return rgb ? `rgba(${rgb}, ${alpha})` : matHex
  }

  if (alpha !== undefined && color.startsWith('#')) {
    const rgb = hexToRgbTriplet(color)
    if (rgb) return `rgba(${rgb}, ${alpha})`
  }

  return color
}

const ON_COLOR_MAP = {
  'default': 'rgb(var(--ui-on-surface))',
  'surface': 'rgb(var(--ui-on-surface))',
  'surface-light': 'rgb(var(--ui-on-surface))',
  'background': 'rgb(var(--ui-on-surface))',
  'on-surface': 'rgb(var(--ui-surface))',
  'surface-variant': 'rgb(var(--ui-on-surface-variant))',
  'on-surface-variant': 'rgb(var(--ui-surface-variant))',
  'grey-btn': 'rgb(var(--ui-surface))',
}

/**
 * Determine legible foreground text color for a filled background of the given color token.
 * @param {string | undefined | null} color
 */
export const resolveOnColor = (color) => {
  if (!color) return 'rgb(var(--ui-on-surface))'
  if (ON_COLOR_MAP[color]) return ON_COLOR_MAP[color]
  if (DARK_TEXT_COLORS.has(color)) return '#121212'
  return '#ffffff'
}
