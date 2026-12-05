// The Mesh model: 3 to 5 explicit colour points over a base colour, one Softness.
// Each point is a radial gradient from its colour to transparent at its own X% Y%,
// stacked over the base (the ground). Pure, so the page, the CSS builders and the
// PNG renderer all read the same numbers.
//
// A mesh is { points: [{ id, c, x, y }], base: '#RRGGBB', softness: 0..100 }; x and y
// are percent of the canvas. This is separate from the older stop-derived mesh in
// gradientPreviewStyles.js, which the current page still uses.
import { mixHex } from './colors.js'
import { POINT_LIMITS } from './gradientCapabilities.js'

export const SOFTNESS_DEFAULT = 60
/** Where the four points land when a Linear gradient becomes a Mesh, as [x, y] percent. */
export const MESH_SPOTS = [[20, 25], [80, 20], [70, 80], [25, 75]]
/** The blur a PNG export puts over the mesh layers, in CSS pixels at 1080 wide. */
export const MESH_PNG_BLUR = 12

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const round1 = (n) => String(Math.round(n * 10) / 10)

let counter = 0
/** A fresh id for a point or stop made here; pages that keep their own ids pass `nextId`. */
export const meshId = () => `m${++counter}`

/** Radius of each layer as a percent of the farthest-corner distance: 35 at Softness 0, 85 at 100. */
export const meshRadius = (softness) => 35 + clamp(Number(softness) || 0, 0, 100) * 0.5

/** The CSS layers for a mesh: one radial gradient per point, then the base as the last (colour-only) layer, for the `background` shorthand. */
export function meshLayers({ points, base, softness }) {
  const R = round1(meshRadius(softness))
  return [
    ...points.map((p) => `radial-gradient(circle at ${round1(p.x)}% ${round1(p.y)}%, ${p.c} 0%, transparent ${R}%)`),
    base,
  ].join(', ')
}

// The farthest corner of a w x h box from (px, py): the radius CSS and the PNG both scale by.
export const farthestCorner = (px, py, w, h) =>
  Math.max(Math.hypot(px, py), Math.hypot(w - px, py), Math.hypot(px, h - py), Math.hypot(w - px, h - py))

/**
 * The flat colour a mesh paints at (x, y) percent of a w x h canvas, with no blur:
 * the base, then each point from the last to the first fading to nothing at its
 * radius, so the first point sits on top as it does in the CSS layers.
 */
export function meshColourAt({ points, base, softness }, x, y, w = 1, h = 1) {
  const R = meshRadius(softness) / 100
  const X = (x / 100) * w
  const Y = (y / 100) * h
  let colour = base
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i]
    const px = (p.x / 100) * w
    const py = (p.y / 100) * h
    const reach = Math.max(R * farthestCorner(px, py, w, h), 1e-6)
    const alpha = clamp(1 - Math.hypot(X - px, Y - py) / reach, 0, 1)
    if (alpha > 0) colour = mixHex(colour, p.c, alpha)
  }
  return colour.toUpperCase()
}

/** Leaving a mesh: its point colours and then the base, spread evenly from 0 to 100 as rail stops. */
export function stopsFromMesh(points, base, nextId = meshId) {
  const colours = [...points.map((p) => p.c), base]
  const last = colours.length - 1
  return colours.map((c, i) => ({ id: nextId(), c, p: Math.round((i / last) * 100), a: 1 }))
}

/**
 * Entering a mesh: the four fixed spots take the stops' colours, picked evenly along
 * the stops in position order (the first spot the first stop, the last spot the last).
 * The base is the last stop's colour.
 */
export function meshFromStops(stops, { softness = SOFTNESS_DEFAULT, nextId = meshId } = {}) {
  const sorted = [...stops].sort((a, b) => a.p - b.p)
  const n = sorted.length
  const points = MESH_SPOTS.map(([x, y], i) => {
    const k = n === 1 ? 0 : Math.round((i / (MESH_SPOTS.length - 1)) * (n - 1))
    return { id: nextId(), c: sorted[Math.min(k, n - 1)].c, x, y }
  })
  return { points, base: sorted[n - 1].c, softness }
}

/**
 * Move a state to another type, applying the enter and leave rules. Leaving a mesh
 * rebuilds the rail stops from its points and base; entering one rebuilds the points
 * from the rail stops. Between two rail types only `type` changes. Returns a new state.
 */
export function switchType(state, type, nextId = meshId) {
  if (state.type === type) return state
  if (state.type === 'mesh') {
    const stops = stopsFromMesh(state.points, state.base, nextId)
    return { ...state, type, stops, sel: stops[0].id }
  }
  if (type === 'mesh') {
    const m = meshFromStops(state.stops, { softness: state.softness, nextId })
    return { ...state, type, points: m.points, base: m.base, softness: m.softness, sel: m.points[0].id }
  }
  return { ...state, type }
}

/** Add a point (up to 5). Returns the same array when the mesh is full. */
export function addPoint(points, point, nextId = meshId) {
  if (points.length >= POINT_LIMITS.max) return points
  return [...points, { id: nextId(), c: point.c, x: clamp(point.x, 0, 100), y: clamp(point.y, 0, 100) }]
}

/** Remove a point by id (down to 3). Returns the same array at the minimum or for an unknown id. */
export function removePoint(points, id) {
  if (points.length <= POINT_LIMITS.min || !points.some((p) => p.id === id)) return points
  return points.filter((p) => p.id !== id)
}

/** Move a point to (x, y) percent. A point dragged off the canvas edge reports `off` so the page can remove it. */
export function movePoint(points, id, x, y) {
  const off = x < 0 || x > 100 || y < 0 || y > 100
  return { off, points: points.map((p) => (p.id === id ? { ...p, x: clamp(x, 0, 100), y: clamp(y, 0, 100) } : p)) }
}

/** An arrow-key step: 1 percent, or 10 with Shift. */
export const nudge = (shift) => (shift ? 10 : 1)

/** Whether a value is a usable mesh: 3 to 5 points with hex colours and positions, a hex base, a softness. */
export function isMesh(m) {
  const hex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
  return !!m && Array.isArray(m.points)
    && m.points.length >= POINT_LIMITS.min && m.points.length <= POINT_LIMITS.max
    && m.points.every((p) => hex(p.c) && Number.isFinite(p.x) && Number.isFinite(p.y))
    && hex(m.base) && Number.isFinite(m.softness)
}
