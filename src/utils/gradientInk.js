import { meshInkSamples } from './gradientPreviewStyles.js'
// Which ink to set over a gradient. The candidates are near-black and near-white (not
// pure); the winner is the one with the higher worst-case contrast against the colours
// the text can sit over. With no region that is every stop and the midpoint between each
// neighbouring pair. With a region (the box the text occupies on the painted area) it is
// only the part of the gradient that box covers, so a dark-left hero is not judged by the
// bright stop on the far side.
import { contrastRatio, mixHex } from './colors.js'
import { colourAtPosition, effectiveState, radialRadii, linearGradientLine } from './gradientExport.js'
import { meshColourAt } from './gradientMesh.js'
import { INK, PAPER } from './gradientPresets.js'

export const INK_DARK = { hex: '#181818', css: 'oklch(0.2 0 0)' }
export const INK_LIGHT = { hex: '#FAFAFA', css: 'oklch(0.98 0 0)' }
export const BODY_TEXT_RATIO = 4.5

const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
const midpoint = (a, b) => `#${[0, 1, 2].map((i) => Math.round((channel(a, i) + channel(b, i)) / 2).toString(16).padStart(2, '0')).join('')}`

/** The colours text can sit on: each stop and the middle of each neighbouring pair, in position order. */
export function inkSamples(stops) {
  const sorted = [...stops].sort((a, b) => a.position - b.position).map((s) => s.color)
  const out = []
  sorted.forEach((c, i) => {
    out.push(c)
    if (sorted[i + 1]) out.push(midpoint(c, sorted[i + 1]))
  })
  return out
}

const clamp01 = (n) => Math.min(1, Math.max(0, n))
const TURN = 360

/**
 * Which part of the gradient a box covers, as [from, to] runs of the gradient's own 0..1
 * position (two runs when a conic seam passes through the box).
 * `box` is { x, y, w, h } as fractions of the painted area, `aspect` its width over height.
 * Geometry follows CSS: a linear gradient runs along `angle` with its length fitted to the
 * area, a radial one is the default farthest-corner ellipse, a conic one starts at `angle`
 * and turns clockwise; radial and conic are centred.
 */
export function gradientSpan(type, angle, box, aspect = 1) {
  const W = aspect
  const H = 1
  const x0 = box.x * W
  const x1 = (box.x + box.w) * W
  const y0 = box.y * H
  const y1 = (box.y + box.h) * H
  if (type === 'Radial') {
    const rx = (W / 2) * Math.SQRT2
    const ry = (H / 2) * Math.SQRT2
    const [u0, u1] = [(x0 - W / 2) / rx, (x1 - W / 2) / rx]
    const [v0, v1] = [(y0 - H / 2) / ry, (y1 - H / 2) / ry]
    const near = (a, b) => (a <= 0 && b >= 0 ? 0 : Math.min(Math.abs(a), Math.abs(b)))
    const far = (a, b) => Math.max(Math.abs(a), Math.abs(b))
    return [[clamp01(Math.hypot(near(u0, u1), near(v0, v1))), clamp01(Math.hypot(far(u0, u1), far(v0, v1)))]]
  }
  if (type === 'Conic') {
    const cx = W / 2
    const cy = H / 2
    if (x0 <= cx && x1 >= cx && y0 <= cy && y1 >= cy) return [[0, 1]]
    const from = ((angle % TURN) + TURN) % TURN
    const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]
      .map(([x, y]) => ((((Math.atan2(x - cx, cy - y) * 180) / Math.PI - from) % TURN) + TURN) % TURN)
      .sort((a, b) => a - b)
    // The box is on one side of the centre, so its corners span under half a turn:
    // the run is everything outside the widest gap between neighbouring corners.
    let gap = corners[0] + TURN - corners[3]
    let start = corners[0]
    for (let i = 1; i < 4; i++) {
      if (corners[i] - corners[i - 1] > gap) { gap = corners[i] - corners[i - 1]; start = corners[i] }
    }
    const end = start + (TURN - gap)
    return end <= TURN ? [[start / TURN, end / TURN]] : [[start / TURN, 1], [0, (end - TURN) / TURN]]
  }
  const rad = (angle * Math.PI) / 180
  const dx = Math.sin(rad)
  const dy = -Math.cos(rad)
  const length = Math.abs(W * dx) + Math.abs(H * dy)
  if (length === 0) return [[0, 1]]
  const at = (x, y) => 0.5 + ((x - W / 2) * dx + (y - H / 2) * dy) / length
  const ts = [at(x0, y0), at(x1, y0), at(x0, y1), at(x1, y1)]
  return [[clamp01(Math.min(...ts)), clamp01(Math.max(...ts))]]
}

// The colour at position t (0..1): the end stop's colour outside the stops, a blend of the neighbours inside.
function colourAt(sorted, t) {
  const pct = t * 100
  if (pct <= sorted[0].position) return sorted[0].color
  const last = sorted[sorted.length - 1]
  if (pct >= last.position) return last.color
  const i = sorted.findIndex((s) => s.position >= pct)
  const a = sorted[i - 1]
  const b = sorted[i]
  return b.position === a.position ? b.color : mixHex(a.color, b.color, (pct - a.position) / (b.position - a.position))
}

/** The colours text can sit on inside `spans`: both ends of each run, each stop inside it, and the points a quarter, half and three quarters between neighbours. */
export function regionSamples(stops, spans) {
  const sorted = [...stops].sort((a, b) => a.position - b.position)
  const out = []
  for (const [from, to] of spans) {
    const ts = [from, ...sorted.map((s) => s.position / 100).filter((p) => p > from && p < to), to]
    ts.forEach((t, i) => {
      out.push(colourAt(sorted, t))
      if (i < ts.length - 1) for (const q of [0.25, 0.5, 0.75]) out.push(colourAt(sorted, t + (ts[i + 1] - t) * q))
    })
  }
  return out
}

const worst = (ink, samples) => Math.min(...samples.map((c) => contrastRatio(ink.hex, c)))

/**
 * { css, hex, ratio, low }: the ink to use, its worst-case ratio to one decimal place, and
 * whether it misses 4.5:1. `over` ({ type, angle, box, aspect }) limits the check to the
 * part of the gradient that box covers; leave it out to cover the whole gradient.
 */
export function pickInk(stops, over) {
  const samples = over?.mesh ? meshInkSamples(over.mesh, over.box) : over?.box ? regionSamples(stops, gradientSpan(over.type, over.angle, over.box, over.aspect)) : inkSamples(stops)
  const dark = worst(INK_DARK, samples)
  const light = worst(INK_LIGHT, samples)
  const ink = dark >= light ? INK_DARK : INK_LIGHT
  const ratio = Math.floor(Math.max(dark, light) * 10) / 10
  return { css: ink.css, hex: ink.hex, ratio, low: ratio < BODY_TEXT_RATIO }
}

// ── Contrast over a use-first gradient state ───────────────────────────────
// A state is { type: 'linear' | 'radial' | 'conic' | 'mesh', angle, cx, cy, shape,
// reach, blend, stops: [{ c, p, a }], points, base, softness }. A region is
// [x0, y0, x1, y1] as fractions of the painted area, whose width over height is
// `aspect`. A see-through stop is judged over the paper colour.

/** Where the text sits per use, as regions of the painted area. Judgement values, tuned on the scenes. */
export const TEXT_REGIONS = {
  hero: { left: [0.05, 0.2, 0.5, 0.75], right: [0.5, 0.2, 0.95, 0.75] },
  app: [0.04, 0.1, 0.96, 0.9],
  post: [0.08, 0.52, 0.92, 0.92],
  icon: [0.3, 0.3, 0.7, 0.7],
  wall: [0.2, 0.08, 0.8, 0.26], // a phone lock screen's clock
}

/** The region for a use; the hero follows its Text side ('left' or 'right'). Null when the use has no text. */
export function regionFor(use, textSide = 'left') {
  const r = TEXT_REGIONS[use]
  if (!r) return null
  return Array.isArray(r) ? r : r[textSide] || r.left
}

const over = (rgba, backdrop) => {
  const a = rgba[3] ?? 1
  return [0, 1, 2].map((i) => Math.round(rgba[i] * a + backdrop[i] * (1 - a)))
}

const toHex = (rgb) => `#${rgb.map((v) => Math.min(255, Math.max(0, v)).toString(16).padStart(2, '0')).join('').toUpperCase()}`
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/**
 * The colour a state paints at (u, v), fractions of an area `aspect` times as wide as
 * it is tall, with the same geometry the CSS and the PNG use.
 */
export function colourAtPoint(state, u, v, aspect = 1, backdrop = PAPER) {
  const W = aspect
  const H = 1
  const x = u * W
  const y = v * H
  if (state.type === 'mesh') return meshColourAt(state, u * 100, v * 100, W, H)
  const back = rgbOf(backdrop)
  const blend = state.blend
  if (state.type === 'radial') {
    const [cx, cy, rx, ry] = radialRadii(state, W, H)
    const t = Math.min(1, Math.hypot((x - cx) / rx, (y - cy) / ry))
    return toHex(over(colourAtPosition(state.stops, t * 100, blend), back))
  }
  if (state.type === 'conic') {
    const cx = (state.cx / 100) * W
    const cy = (state.cy / 100) * H
    const turn = ((((Math.atan2(x - cx, cy - y) * 180) / Math.PI - state.angle) % 360) + 360) % 360
    return toHex(over(colourAtPosition(state.stops, (turn / 360) * 100, blend), back))
  }
  const { x1, y1, x2, y2, length } = linearGradientLine(state.angle, W, H)
  const t = length === 0 ? 0 : ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / (length * length)
  return toHex(over(colourAtPosition(state.stops, Math.min(1, Math.max(0, t)) * 100, blend), back))
}

/** The colours under a region, on a (steps + 1) x (steps + 1) grid that includes its corners. */
export function regionColours(state, region, { aspect = 1, steps = 12, use } = {}) {
  const e = effectiveState(state, use)
  const [x0, y0, x1, y1] = region
  const out = []
  for (let j = 0; j <= steps; j++) {
    for (let i = 0; i <= steps; i++) {
      out.push(colourAtPoint(e, x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * j) / steps, aspect))
    }
  }
  return out
}

/**
 * The worst (lowest) contrast ratio of `textColour` against the gradient anywhere in
 * `region`. A number, not rounded; `Math.floor(r * 10) / 10` is what a badge shows.
 */
export function measureContrast(state, region, textColour, opts = {}) {
  return Math.min(...regionColours(state, region, opts).map((c) => contrastRatio(textColour, c)))
}

/**
 * Ink or paper, whichever holds the higher worst-case ratio over the region (ink
 * wins a tie). Returns { col, alt, ratio }: the text colour, the other candidate and
 * the winning worst-case ratio. This is also how a wallpaper's clock picks its colour.
 */
export function pickTextColour(state, region, opts = {}, { ink = INK, paper = PAPER } = {}) {
  const colours = regionColours(state, region, opts)
  const worst = (text) => Math.min(...colours.map((c) => contrastRatio(text, c)))
  const wi = worst(ink)
  const wp = worst(paper)
  return wi >= wp ? { col: ink, alt: paper, ratio: wi } : { col: paper, alt: ink, ratio: wp }
}
