import { autoUpdate, computePosition, flip, offset, shift, size } from '@floating-ui/dom'

const LOCATION_MAP = {
  'top': 'top',
  'top center': 'top',
  'top-center': 'top',
  'top start': 'top-start',
  'top end': 'top-end',
  'bottom': 'bottom',
  'bottom center': 'bottom',
  'bottom-center': 'bottom',
  'bottom start': 'bottom-start',
  'bottom end': 'bottom-end',
  'left': 'left',
  'right': 'right',
  'start': 'left',
  'end': 'right',
}

/**
 * Normalize Vuetify-style location strings (e.g. "bottom center", "top-center") to Floating UI placements.
 * @param {string} [location='bottom']
 */
export const normalizePlacement = (location = 'bottom') => {
  return LOCATION_MAP[location] || location || 'bottom'
}

/**
 * Attach live Floating UI positioning between a reference element and a floating element.
 * Returns a cleanup function.
 */
export const attachFloating = (
  referenceEl,
  floatingEl,
  { placement = 'bottom', offsetPx = 6, matchWidth = false, padding = 8 } = {}
) => {
  if (!referenceEl || !floatingEl) return () => {}

  const middleware = [offset(offsetPx), flip({ padding }), shift({ padding })]

  if (matchWidth) {
    middleware.push(
      size({
        padding,
        apply({ rects, availableHeight, elements }) {
          Object.assign(elements.floating.style, {
            minWidth: `${rects.reference.width}px`,
            maxHeight: `${Math.min(320, Math.max(140, availableHeight - 8))}px`,
          })
        },
      })
    )
  }

  const update = () => {
    computePosition(referenceEl, floatingEl, {
      placement: normalizePlacement(placement),
      strategy: 'fixed',
      middleware,
    }).then(({ x, y }) => {
      if (!floatingEl) return
      Object.assign(floatingEl.style, {
        position: 'fixed',
        left: `${Math.round(x)}px`,
        top: `${Math.round(y)}px`,
      })
    })
  }

  return autoUpdate(referenceEl, floatingEl, update)
}
