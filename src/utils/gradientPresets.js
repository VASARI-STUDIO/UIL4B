// The preset gradients, the starter colours and the state a preset becomes.
// Every preset is named after something you can point at, none is blue-led, and
// every hex is exact. Pure data and builders: no browser, no React.
//
// A preset is { id, name, set, type, ... }. Linear and radial presets carry
// `stops: [{ c, p, a }]`; radial adds `shape`, `cx`, `cy`; linear adds `angle`; a
// mesh carries `points: [{ c, x, y }]`, `base` and `softness`. `set` is a set id
// (SET_TITLES gives its heading).
import { hexToOklchRaw, oklchToHex, oklchInGamut } from '../components/tool/oklch.js'
import { capsFor, coerceType, USES } from './gradientCapabilities.js'
import { meshFromStops, stopsFromMesh, switchType, meshId, SOFTNESS_DEFAULT } from './gradientMesh.js'

export const SET_TITLES = {
  palette: 'From your palette',
  surfaces: 'Surfaces',
  'australian-light': 'Australian light',
  mesh: 'Mesh',
  icon: 'Icon starts',
  job: 'Built for a job',
}

// The names a use's `sets` list uses, as set ids.
const SET_IDS = { palette: 'palette', Surfaces: 'surfaces', 'Australian light': 'australian-light', Mesh: 'mesh', job: 'job' }

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const stopsOf = (list) => list.map(([c, p, a = 1]) => ({ c, p, a }))
const linear = (name, set, angle, stops) => ({ id: slug(name), name, set, type: 'linear', angle, stops: stopsOf(stops) })
const radial = (name, set, shape, cx, cy, stops) => ({ id: slug(name), name, set, type: 'radial', shape, cx, cy, stops: stopsOf(stops) })
const mesh = (name, points, base, softness) => ({
  id: slug(name), name, set: 'mesh', type: 'mesh', points: points.map(([c, x, y]) => ({ c, x, y })), base, softness,
})

/** The fixed presets: Surfaces, Australian light, Mesh and the one icon-only start. */
export const PRESETS = [
  linear('Plaster', 'surfaces', 170, [['#F1EEE8', 0], ['#DCD6CB', 100]]),
  linear('Graphite', 'surfaces', 160, [['#1C1E22', 0], ['#3A3D44', 100]]),
  linear('Verdigris', 'surfaces', 135, [['#2F5D52', 0], ['#8FB8A6', 100]]),
  radial('Oxblood', 'surfaces', 'ellipse', 30, 20, [['#7A2E2A', 0], ['#3B1418', 100]]),
  linear('Wattle', 'australian-light', 120, [['#F4C430', 0], ['#E08A1E', 100]]),
  linear('Spinifex', 'australian-light', 160, [['#D9B98A', 0], ['#A0522D', 100]]),
  linear('Ochre dusk', 'australian-light', 175, [['#E7B07A', 0], ['#9A4A2C', 55], ['#3A1F1A', 100]]),
  linear('Kelp', 'australian-light', 180, [['#0E2A24', 0], ['#3E6B4A', 100]]),
  radial('Ghost gum', 'australian-light', 'circle', 50, 40, [['#EDEBE4', 0], ['#B9C2B4', 100]]),
  mesh('Saltbush', [['#E9E4D6', 20, 25], ['#B9C2B4', 80, 20], ['#7E9A86', 70, 80]], '#5C6F63', 70),
  mesh('Billabong', [['#C9B27C', 25, 20], ['#3E6B4A', 75, 30], ['#0E2A24', 60, 85]], '#1C1E22', 60),
  mesh('Brick and lime', [['#F1EEE8', 20, 20], ['#E08A1E', 80, 35], ['#7A2E2A', 35, 80]], '#3B1418', 55),
  { ...linear('Brick and lime icon', 'icon', 160, [['#E08A1E', 0], ['#7A2E2A', 100]]), display: 'Brick and lime' },
]

/** The nine starter colours shown when there is no palette. No blue, no violet. */
export const STARTERS = [
  { name: 'Ink', c: '#1C1E22' },
  { name: 'Paper', c: '#F1EEE8' },
  { name: 'Wattle', c: '#F4C430' },
  { name: 'Ochre', c: '#E08A1E' },
  { name: 'Rust', c: '#A0522D' },
  { name: 'Oxblood', c: '#7A2E2A' },
  { name: 'Kelp', c: '#3E6B4A' },
  { name: 'Verdigris', c: '#8FB8A6' },
  { name: 'Ghost gum', c: '#B9C2B4' },
]

/** Text colours the scenes and the contrast measure choose between. */
export const INK = '#1C1E22'
export const PAPER = '#F1EEE8'

// A palette is { roles: [[name, hex], ...] } or { roles: { name: hex } } or the bare map.
function roleMap(palette) {
  if (!palette) return {}
  const roles = palette.roles ?? palette
  if (Array.isArray(roles)) return Object.fromEntries(roles.filter((r) => Array.isArray(r)))
  return typeof roles === 'object' ? roles : {}
}

const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

// OKLCH to hex, taking chroma down until it fits sRGB.
function lchHex(L, C, H) {
  let c = C
  for (let i = 0; i < 40 && c > 0 && !oklchInGamut(L, c, H); i++) c *= 0.9
  return oklchToHex(L, c, H)
}

/** The roles "From your palette" and the job presets read; a missing one drops its preset. */
export const PALETTE_ROLES = ['Primary 500', 'Primary 300', 'Secondary 500', 'Neutral 100', 'Neutral 300', 'Neutral 900']

/** From your palette: Primary to its 300 tint, Primary to secondary, Neutral wash. Empty with no palette. */
export function palettePresets(palette) {
  const r = roleMap(palette)
  const make = (name, angle, a, b) => isHex(r[a]) && isHex(r[b])
    ? [{ id: `palette-${slug(name)}`, name, set: 'palette', type: 'linear', angle, blend: 'oklch', stops: stopsOf([[r[a], 0], [r[b], 100]]) }]
    : []
  return [
    ...make('Primary to 300', 160, 'Primary 500', 'Primary 300'),
    ...make('Primary to secondary', 135, 'Primary 500', 'Secondary 500'),
    ...make('Neutral wash', 180, 'Neutral 100', 'Neutral 300'),
  ]
}

/** Built for a job, drawn from the palette (Primary and Neutral 900) else Ink: Scrim, Sheen, Spotlight. */
export function jobPresets(palette) {
  const r = roleMap(palette)
  const primary = isHex(r['Primary 500']) ? r['Primary 500'] : INK
  const ink = isHex(r['Neutral 900']) ? r['Neutral 900'] : INK
  const [L, C, H] = hexToOklchRaw(primary)
  return [
    { id: 'scrim', name: 'Scrim', set: 'job', type: 'linear', angle: 180, stops: stopsOf([[ink, 0, 0], [ink, 100, 0.7]]) },
    { id: 'sheen', name: 'Sheen', set: 'job', type: 'linear', angle: 180, stops: stopsOf([[lchHex(Math.min(1, L + 0.04), C, H), 0], [primary, 100]]) },
    { id: 'spotlight', name: 'Spotlight', set: 'job', type: 'radial', shape: 'circle', cx: 30, cy: 20, stops: stopsOf([[primary, 0], [primary, 70, 0]]) },
  ]
}

/** Every preset: from the palette, then the fixed ones, then the job ones. */
export const allPresets = (palette) => [...palettePresets(palette), ...PRESETS, ...jobPresets(palette)]

export const findPreset = (name, palette) => allPresets(palette).find((p) => p.name === name) || null

/** The presets a use lists, as [{ title, presets }] in the use's `sets` order. */
export function presetGroups(use, palette) {
  const all = allPresets(palette)
  return (USES[use] || USES.css).sets.map((set) => {
    if (typeof set === 'object') return { title: set.title, presets: set.names.map((n) => all.find((p) => p.name === n)).filter(Boolean) }
    const id = SET_IDS[set]
    return { title: SET_TITLES[id], presets: all.filter((p) => p.set === id) }
  })
}

/** A full gradient state from a preset. Stops and points get ids from `nextId`. */
export function stateFromPreset(preset, use = 'css', nextId = meshId) {
  const isMesh = preset.type === 'mesh'
  let stops = (preset.stops || [{ c: PAPER, p: 0, a: 1 }, { c: '#DCD6CB', p: 100, a: 1 }]).map((s) => ({ id: nextId(), c: s.c, p: s.p, a: s.a ?? 1 }))
  let points
  let base
  let softness = preset.softness ?? SOFTNESS_DEFAULT
  if (isMesh) {
    points = preset.points.map((p) => ({ id: nextId(), c: p.c, x: p.x, y: p.y }))
    base = preset.base
    stops = stopsFromMesh(points, base, nextId)
  } else {
    const m = meshFromStops(stops, { softness, nextId })
    points = m.points
    base = m.base
  }
  const state = {
    name: preset.display || preset.name,
    type: preset.type,
    angle: preset.angle ?? 160,
    cx: preset.cx ?? 50,
    cy: preset.cy ?? 50,
    shape: preset.shape || 'ellipse',
    reach: 'farthest-corner',
    blend: preset.blend || 'oklch',
    stops,
    points,
    base,
    softness,
    grain: 'off',
    sel: isMesh ? points[0].id : stops[0].id,
    locks: [],
    keep: false,
    wash: 60,
    textSide: 'left',
    headline: true,
    mark: true,
    ratio: '4:5',
  }
  return coerceState(state, use, nextId)
}

/**
 * Fit a state to a use: a type the use does not take moves to Linear (or the use's
 * first type), and a rail past the use's stop limit is thinned to evenly spaced
 * picks, keeping the first and last. Returns a new state.
 */
export function coerceState(state, use, nextId = meshId) {
  let st = state
  const type = coerceType(st.type, use)
  if (type !== st.type) st = switchType(st, type, nextId)
  if (st.type !== 'mesh') {
    const max = capsFor(st.type, use).stops.max
    if (st.stops.length > max) {
      const pick = []
      for (let i = 0; i < max; i++) pick.push(st.stops[Math.round((i / (max - 1)) * (st.stops.length - 1))])
      st = { ...st, stops: pick }
    }
    if (!st.stops.some((s) => s.id === st.sel)) st = { ...st, sel: st.stops[0].id }
  } else if (!st.points.some((p) => p.id === st.sel)) {
    st = { ...st, sel: st.points[0].id }
  }
  return st
}

/** The preset a use opens on. */
export const startPreset = (use, palette) => findPreset((USES[use] || USES.css).start, palette)
