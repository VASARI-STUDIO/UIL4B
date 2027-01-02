import { cleanMeshLayout, isFillStyle, meshPaint } from '../utils/gradientPreviewStyles.js'
import { centrePosition, centreParam, centreFromParam, isDefaultCentre } from '../utils/gradientCentre.js'

// Gradient gallery helpers — the filter tags, the CSS composer and the Gradient
// Generator hand-off. The gradients themselves are NOT in this file any more.
//
// The full 100-gradient set lives in api/_lib/library/gradientGallery.js and
// reaches the browser by entitlement: the first ten (free) and name-only stubs
// for the rest are in src/data/gradientLibrary.js, and a Pro account fetches the
// whole set from the server. See api/_lib/library/serve.js. Keeping the helpers
// here means the Generator, the token exporter and the admin queue do not import
// a single gallery value.

export const GRADIENT_TAGS = ['warm', 'cool', 'dark', 'light', 'pastel', 'vivid', 'mono']

const GRAD_FN = { Linear: 'linear-gradient', Radial: 'radial-gradient', Conic: 'conic-gradient' }

// Compose the production CSS value for a gradient. Stops are sorted so a
// dragged-past handle still reads left→right. Shared with the Gradient
// Generator so the gallery, the tool and every copied snippet agree.
// `centre` is the radial and conic centre; a radial gradient names it only when
// it is not the middle, a conic one always does.
export function gradientCss(type, angle, stops, layout, space = 'srgb', centre) {
  if (type === 'Mesh') return meshPaint(stops, space === 'oklch', layout)
  const fn = GRAD_FN[type] || 'linear-gradient'
  const prefix = type === 'Linear' ? `${angle}deg, `
    : type === 'Conic' ? `from ${angle}deg at ${centrePosition(centre)}, `
      : type === 'Radial' && !isDefaultCentre(centre) ? `at ${centrePosition(centre)}, ` : ''
  const parts = [...stops]
    .sort((a, b) => a.position - b.position)
    .map(s => `${s.color.toUpperCase()} ${Math.round(s.position)}%`)
    .join(', ')
  return `${fn}(${prefix}${parts})`
}

export const gradientItemCss = g => gradientCss(g.type, g.angle, g.stops, g.mesh, g.space, g.centre)

// Build the Gradient Generator hand-off URL — ?gs=RRGGBB-pos_RRGGBB-pos with the
// type and angle alongside, decoded by decodeGradientParams below.
//
// `gn` (the name) is left off when there is no name. The style keys are written
// only when the gradient has them, so a plain gradient's link is the short one:
//   gi  interpolation space (oklch or srgb); a link without it opens in sRGB
//   st  style family      sp  its parameters
//   sd  seed              fx  fill style and strength, "grain-100"; left off for Plain
//   gc  centre of a radial or conic gradient, "x-y" in percent; left off at 50-50
//   src 'link' on a link someone copied from the tool, so it opens as their own
//       editable gradient; a library hand-off leaves it off
// The generator validates the mesh geometry after the base stops decode.
const fillParam = (fill, strength) => (fill && fill !== 'plain' ? `${fill}-${strength ?? 100}` : undefined)
function fillFromParam(value) {
  const m = /^([a-z]+)-(\d{1,3})$/.exec(value || '')
  return m && m[1] !== 'plain' && isFillStyle(m[1]) ? { fill: m[1], strength: Math.min(100, +m[2]) } : null
}

export function gradientToolUrl(g) {
  const gs = g.stops.map(s => `${s.color.replace('#', '')}-${Math.round(s.position)}`).join('_')
  const optional = [['gn', g.name], ['gi', g.gi ?? g.space], ['st', g.st], ['sp', g.sp ?? (g.type === 'Mesh' && g.mesh?.length ? JSON.stringify(g.mesh) : undefined)], ['gc', centreParam(g.centre)], ['sd', g.sd], ['fx', fillParam(g.fill, g.strength)], ['src', g.src]]
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `&${k}=${encodeURIComponent(v)}`)
    .join('')
  return `/create/gradient?gs=${gs}&gt=${g.type.toLowerCase()}&ga=${Math.round(g.angle)}${optional}`
}

export function meshLayoutFromParams(params) {
  const value = params.get('sp')
  if (!value || value.length > 1024) return []
  try { return cleanMeshLayout(JSON.parse(value)) } catch { return [] }
}

// Most stops a link may carry; the generator's own limit.
const MAX_STOPS = 12

// Parse a gallery hand-off out of the tool's search params. Returns
// { type, angle, stops, name, space, link, centre?, fill?, strength? } or null when there is no (valid) hand-off —
// every field is validated so a mangled URL can never produce broken stops.
export function decodeGradientParams(params) {
  const gs = params.get('gs')
  if (!gs) return null
  const stops = gs.split('_').slice(0, MAX_STOPS).map(part => {
    const m = /^([0-9a-f]{6})-(\d{1,3})$/i.exec(part)
    return m ? { color: `#${m[1].toUpperCase()}`, position: Math.min(100, +m[2]) } : null
  })
  if (stops.length < 2 || stops.some(s => !s)) return null
  // Earlier links selected Mesh as a fill style over a conventional gradient.
  const kind = params.get('st') === 'mesh' ? 'mesh' : params.get('gt')?.toLowerCase()
  const type = ['Linear', 'Radial', 'Conic', 'Mesh'].find(label => label.toLowerCase() === kind) || 'Linear'
  const angle = Math.min(360, Math.max(0, parseInt(params.get('ga'), 10) || 0))
  const name = (params.get('gn') || '').slice(0, 60) || null
  const gi = (params.get('gi') || '').toLowerCase()
  const space = gi === 'oklch' || gi === 'srgb' ? gi : null
  const link = params.get('src') === 'link'
  const centre = centreFromParam(params.get('gc'))
  return { type, angle, stops, name, space, link, ...(centre && { centre }), ...fillFromParam(params.get('fx')) }
}
