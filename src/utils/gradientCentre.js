// The centre of a radial or conic gradient, as percentages of the box. No
// imports, so the CSS composer, the exporters and the page can all share it.

export const DEFAULT_CENTRE = { x: 50, y: 50 }

const axis = (v, fallback) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : fallback
}

/** A centre with both axes whole numbers in 0 to 100. Anything else reads as the middle. */
export function cleanCentre(centre) {
  if (!centre || typeof centre !== 'object') return { ...DEFAULT_CENTRE }
  return { x: axis(centre.x, DEFAULT_CENTRE.x), y: axis(centre.y, DEFAULT_CENTRE.y) }
}

/** Whether the centre is the middle, which the CSS leaves unsaid for a radial gradient. */
export function isDefaultCentre(centre) {
  const c = cleanCentre(centre)
  return c.x === DEFAULT_CENTRE.x && c.y === DEFAULT_CENTRE.y
}

/** The CSS position, "30% 40%". */
export function centrePosition(centre) {
  const c = cleanCentre(centre)
  return `${c.x}% ${c.y}%`
}

/** "30-40", the share-link form; empty when the centre is the middle. */
export function centreParam(centre) {
  return isDefaultCentre(centre) ? '' : `${cleanCentre(centre).x}-${cleanCentre(centre).y}`
}

/** The centre a share-link value holds, or null when it holds none. */
export function centreFromParam(value) {
  const m = /^(\d{1,3})-(\d{1,3})$/.exec(value || '')
  return m ? cleanCentre({ x: +m[1], y: +m[2] }) : null
}
