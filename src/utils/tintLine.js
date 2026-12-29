// The Tint tool's lightness line: the curve through every step's lightness, and what
// happens to the other steps when one of them is dragged. DOM-free.
//
// A person's own line is kept as a `shape`: one number per step, how far that step sits
// from where the preset puts it, as a share of its side of the scale (your colour to the
// light end, or to the dark end). A share holds when the colour, sliders or spacing change.
// Your colour's own number is always 0, so it never moves.
import { rampSides } from './tintRamp.js'

/** Where a lightness sits in a cell, in per cent from the top: light above, dark below. */
export const lineY = (L) => 97 - L * 94

// How much of a drag the steps beside it take, by distance.
const FOLLOW = [1, 0.62, 0.26, 0.08]
// The least lightness kept between neighbours, where there is room for it.
const GAP = 0.012
const LIGHTEST = 0.995
const DARKEST = 0.03

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const round = (v, by) => Math.round(v * by) / by

/**
 * The line after step `i` is pulled to lightness `want`. Only that side of your colour
 * (step `k`) moves: the steps beside it follow, and none passes another or your colour.
 */
export function pullLine(line, k, i, want) {
  if (i === k || !Number.isFinite(want)) return line
  const s = i < k ? 1 : -1
  const end = i < k ? 0 : line.length - 1
  const mine = line[k] * s
  const edge = (s > 0 ? LIGHTEST : DARKEST) * s
  const gap = clamp((edge - mine) / (Math.abs(k - end) + 1), 0, GAP)
  const least = (j) => mine + gap * Math.abs(j - k)
  const most = (j) => Math.max(least(j), edge - gap * Math.abs(j - end))
  const out = line.map((L) => L * s)
  const move = clamp(want * s, least(i), most(i)) - out[i]
  for (let j = Math.min(k + s * -1, end); j <= Math.max(k + s * -1, end); j++) out[j] += move * (FOLLOW[Math.abs(i - j)] || 0)
  // Away from the pulled step in both directions, each keeps its place in the order.
  for (let j = i - s; j >= 0 && j < line.length; j -= s) out[j] = clamp(Math.max(out[j], out[j + s] + gap), least(j), most(j))
  for (let j = i + s; j !== k; j += s) out[j] = clamp(Math.min(out[j], out[j - s] - gap), least(j), most(j))
  return out.map((L) => L * s)
}

/** A line as a shape for this colour and these settings, or null when it is the preset's own line. */
export function shapeOf(line, hex, steps, curve, opts) {
  const { k, plain, up, down } = rampSides(hex, steps, curve, opts)
  const shape = line.map((L, i) => {
    const side = i < k ? up : down
    return i === k || side < 0.001 ? 0 : round((L - plain[i]) / side, 1e4) || 0
  })
  return shape.some((v) => v !== 0) ? shape : null
}

/** The same shape on another number of steps, or with your colour on another step. */
export function fitShape(shape, k, steps, nextK) {
  if (!shape) return null
  if (shape.length === steps && k === nextK) return shape
  const at = (side, u) => {
    const span = side < 0 ? k : shape.length - 1 - k
    const p = u * span
    const a = Math.floor(p)
    const v = (j) => shape[k + side * Math.min(span, j)]
    return v(a) + (v(a + 1) - v(a)) * (p - a)
  }
  const next = Array.from({ length: steps }, (_, i) => {
    if (i === nextK) return 0
    return round(i < nextK ? at(-1, (nextK - i) / nextK) : at(1, (i - nextK) / (steps - 1 - nextK)), 1e4) || 0
  })
  return next.some((v) => v !== 0) ? next : null
}

/** A stored shape, checked: one sensible number for each step, else null. */
export function readShape(raw, steps) {
  return Array.isArray(raw) && raw.length === steps && raw.every((v) => Number.isFinite(v) && Math.abs(v) <= 4) ? raw : null
}

/**
 * One smooth curve through every step, cut into the piece each cell draws (an SVG path
 * in a 0 to 100 box). It never rises or dips between two steps. `widths` are the cells'
 * shares; `across` false turns it on its side, light at the right, for rows.
 */
export function linePieces(line, widths, across = true) {
  const edges = widths.reduce((a, w) => [...a, a[a.length - 1] + w], [0])
  const x = widths.map((w, i) => edges[i] + w / 2)
  const n = line.length
  const d = line.slice(1).map((L, i) => (L - line[i]) / (x[i + 1] - x[i]))
  const m = line.map((_, i) => {
    if (i === 0) return d[0]
    if (i === n - 1) return d[n - 2]
    return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])
  })
  // Height and slope of the curve at `p`, on the stretch from step `j` to the next.
  const on = (j, p) => {
    const w = x[j + 1] - x[j]
    const t = (p - x[j]) / w
    const dy = line[j + 1] - line[j]
    const b = 3 * dy - w * (2 * m[j] + m[j + 1])
    const c = w * (m[j] + m[j + 1]) - 2 * dy
    return [line[j] + w * m[j] * t + b * t * t + c * t ** 3, m[j] + (2 * b * t + 3 * c * t * t) / w]
  }
  return line.map((L, i) => {
    const spot = (p, v) => {
      const a = round(((p - edges[i]) / widths[i]) * 100, 100)
      return across ? `${a} ${round(lineY(v), 100)}` : `${round(v * 100, 100)} ${a}`
    }
    const bend = ([p0, v0, s0], [p1, v1, s1]) => {
      const h = (p1 - p0) / 3
      return `C${spot(p0 + h, v0 + s0 * h)} ${spot(p1 - h, v1 - s1 * h)} ${spot(p1, v1)}`
    }
    const mid = [x[i], L, m[i]]
    const from = i === 0 ? [0, L - m[0] * x[0], m[0]] : [edges[i], ...on(i - 1, edges[i])]
    const to = i === n - 1 ? [edges[n], L + m[i] * (edges[n] - x[i]), m[i]] : [edges[i + 1], ...on(i, edges[i + 1])]
    return `M${spot(from[0], from[1])}${bend(from, mid)}${bend(mid, to)}`
  })
}
