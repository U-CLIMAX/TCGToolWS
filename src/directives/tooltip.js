import { attachFloating } from '@/utils/floating'

/**
 * Lightweight floating tooltip directive replacing Vuetify's `v-tooltip` directive.
 * Registered as `v-ui-tooltip` during Stages 1-6 and renamed to `v-tooltip` in Stage 7.
 * Supports:
 * - v-ui-tooltip="'Tooltip text'"
 * - v-ui-tooltip:top-center="{ text: '...', disabled: isTouch }"
 */

let sharedTipEl = null
let activeTarget = null
let activeCleanup = null

const getTooltipEl = () => {
  if (sharedTipEl) return sharedTipEl
  const el = document.createElement('div')
  el.setAttribute('role', 'tooltip')
  el.className = 'ui-tooltip-bubble'
  Object.assign(el.style, {
    position: 'fixed',
    zIndex: '2500',
    pointerEvents: 'none',
    opacity: '0',
    transition: 'opacity 0.14s ease',
    padding: '5px 10px',
    borderRadius: '6px',
    fontSize: '12px',
    lineHeight: '1.35',
    maxWidth: '280px',
    backgroundColor: 'rgba(33, 33, 33, 0.94)',
    color: '#ffffff',
    boxShadow: '0 4px 12px rgba(0,0,0,0.28)',
    whiteSpace: 'pre-line',
    wordBreak: 'break-word',
  })
  document.body.appendChild(el)
  sharedTipEl = el
  return el
}

const hideTooltip = (targetEl) => {
  if (targetEl && activeTarget !== targetEl) return
  if (activeCleanup) {
    activeCleanup()
    activeCleanup = null
  }
  activeTarget = null
  if (sharedTipEl) {
    sharedTipEl.style.opacity = '0'
  }
}

const parseBinding = (binding) => {
  const val = binding.value
  const placement = binding.arg || (typeof val === 'object' && val?.location) || 'top'
  if (typeof val === 'string') {
    return { text: val, disabled: !val, placement }
  }
  if (val && typeof val === 'object') {
    return {
      text: val.text ?? '',
      disabled: Boolean(val.disabled) || !val.text,
      placement,
    }
  }
  return { text: '', disabled: true, placement }
}

export const tooltipDirective = {
  mounted(el, binding) {
    el.__uiTooltipCfg = parseBinding(binding)

    const show = () => {
      const cfg = el.__uiTooltipCfg
      if (!cfg || cfg.disabled || !cfg.text) return
      const tip = getTooltipEl()
      if (activeCleanup) {
        activeCleanup()
        activeCleanup = null
      }
      tip.textContent = cfg.text
      activeTarget = el
      activeCleanup = attachFloating(el, tip, {
        placement: cfg.placement,
        offsetPx: 8,
      })
      tip.style.opacity = '1'
    }

    const hide = () => hideTooltip(el)

    el.__uiTooltipHandlers = { show, hide }
    el.addEventListener('mouseenter', show)
    el.addEventListener('mouseleave', hide)
    el.addEventListener('focus', show)
    el.addEventListener('blur', hide)
    el.addEventListener('pointerdown', hide)
  },

  updated(el, binding) {
    const cfg = parseBinding(binding)
    el.__uiTooltipCfg = cfg
    if (activeTarget === el) {
      if (cfg.disabled || !cfg.text) {
        hideTooltip(el)
      } else if (sharedTipEl) {
        sharedTipEl.textContent = cfg.text
      }
    }
  },

  beforeUnmount(el) {
    hideTooltip(el)
    const h = el.__uiTooltipHandlers
    if (h) {
      el.removeEventListener('mouseenter', h.show)
      el.removeEventListener('mouseleave', h.hide)
      el.removeEventListener('focus', h.show)
      el.removeEventListener('blur', h.hide)
      el.removeEventListener('pointerdown', h.hide)
      delete el.__uiTooltipHandlers
    }
    delete el.__uiTooltipCfg
  },
}
