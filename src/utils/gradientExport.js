// What the Gradient tool hands out: the CSS a person copies and the SVG they
// download. Pure functions, shared by the code well and the Save or share menu so
// the two cannot disagree.
import { gradientCss } from '../data/gradientGallery.js'
import { sampleStopsOklch, mixOklch } from '../components/tool/oklch.js'
import { hexToRgb } from './colors.js'
import { cleanCentre, isDefaultCentre } from './gradientCentre.js'
import { meshLayers } from './gradientMesh.js'
import { PAPER } from './gradientPresets.js'

// The canvas an SVG export is drawn on.
export const SVG_WIDTH = 600
export const SVG_HEIGHT = 400

// A number with at most two decimals (or `digits`) and no trailing zeros ("-0" reads "0").
const num = (n, digits = 2) => String(Number(n.toFixed(digits)))

// CSS gradient value in the chosen space. `in oklch` is a CSS Color 4
// interpolation method and goes after the angle or position part of the function;
// sRGB is the function's default, so it writes nothing.
export function gradientCssIn(type, angle, stops, space, layout, centre) {
  if (type === 'Mesh') return gradientCss(type, angle, stops, layout, space)
  const css = gradientCss(type, angle, stops, undefined, 'srgb', centre)
  if (space !== 'oklch') return css
  const open = css.indexOf('(') + 1
  if (type === 'Radial' && isDefaultCentre(centre)) return `${css.slice(0, open)}in oklch, ${css.slice(open)}`
  const comma = css.indexOf(', ', open)
  return `${css.slice(0, comma)} in oklch${css.slice(comma)}`
}

// The CSS a person copies. An OKLCH gradient gets its sRGB twin on the line
// before it: a browser that cannot read `in oklch` drops the second declaration
// and keeps the first. An sRGB gradient is one clean line.
export function gradientCssText(type, angle, stops, space, layout, centre) {
  const line = `background: ${gradientCssIn(type, angle, stops, space, layout, centre)};`
  if (type === 'Mesh' || space !== 'oklch') return line
  return `background: ${gradientCss(type, angle, stops, undefined, 'srgb', centre)};\n${line}`
}

// The linear gradient line CSS draws across a w x h box: it runs through the
// centre along (sin a, -cos a), and its length is |w sin a| + |h cos a|, so the
// 0% and 100% stops sit where the corners' projections land.
export function linearGradientLine(angle, w = SVG_WIDTH, h = SVG_HEIGHT) {
  const rad = (((angle % 360) + 360) % 360) * Math.PI / 180
  const dx = Math.sin(rad), dy = -Math.cos(rad)
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2
  const cx = w / 2, cy = h / 2
  return {
    x1: cx - dx * half, y1: cy - dy * half,
    x2: cx + dx * half, y2: cy + dy * half,
    length: half * 2,
  }
}

// The radial gradient CSS draws by default (an ellipse, farthest-corner) as an SVG
// circle squeezed on the y axis. The ellipse reaches the farthest side by the
// centre, then sqrt2 further to the corner; centred, that is w/sqrt2 and h/sqrt2.
export function radialGradientShape(w = SVG_WIDTH, h = SVG_HEIGHT, centre) {
  const c = cleanCentre(centre)
  const cx = w * c.x / 100, cy = h * c.y / 100
  const rx = Math.max(cx, w - cx) * Math.SQRT2, ry = Math.max(cy, h - cy) * Math.SQRT2
  return { cx, cy, r: rx, scaleY: ry / rx }
}

// Standalone, paste-ready SVG for a linear or radial gradient. Conic has no SVG
// gradient element, so callers only offer SVG for linear and radial. SVG
// gradients interpolate in sRGB only, so an OKLCH gradient is exported as sRGB
// stops sampled every 5% along the OKLCH path.
export function gradientSvg(type, angle, stops, space = 'srgb', centre) {
  const source = space === 'oklch' ? sampleStopsOklch(stops, 5) : stops
  const stopEls = [...source]
    .sort((a, b) => a.position - b.position)
    .map(s => `      <stop offset="${Math.round(s.position)}%" stop-color="${s.color.toUpperCase()}" />`)
    .join('\n')
  let def
  if (type === 'Radial') {
    const { cx, cy, r, scaleY } = radialGradientShape(SVG_WIDTH, SVG_HEIGHT, centre)
    const transform = `translate(${num(cx)} ${num(cy)}) scale(1 ${num(scaleY, 6)}) translate(${num(-cx)} ${num(-cy)})`
    def = `    <radialGradient id="grad" gradientUnits="userSpaceOnUse" cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" gradientTransform="${transform}">\n${stopEls}\n    </radialGradient>`
  } else {
    const { x1, y1, x2, y2 } = linearGradientLine(angle)
    def = `    <linearGradient id="grad" gradientUnits="userSpaceOnUse" x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}">\n${stopEls}\n    </linearGradient>`
  }
  return `<svg width="${SVG_WIDTH}" height="${SVG_HEIGHT}" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}" xmlns="http://www.w3.org/2000/svg">\n  <defs>\n${def}\n  </defs>\n  <rect width="${SVG_WIDTH}" height="${SVG_HEIGHT}" fill="url(#grad)" />\n</svg>`
}

// ── Builders for the use-first state ───────────────────────────────────────
// These read a gradient state: { type: 'linear' | 'radial' | 'conic' | 'mesh',
// angle, cx, cy, shape, reach, blend: 'oklch' | 'srgb', stops: [{ c, p, a }],
// points, base, softness, grain: 'off' | 'fine' | 'coarse', name, wash }.
// The functions above keep the older { color, position } shape.

const fmt = (n) => String(Math.round(n * 10) / 10)

/** A name as a CSS custom-property or file slug: lower case, hyphens, never empty. */
export const gradientSlug = (name) => String(name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom'

const byPosition = (stops) => [...stops].sort((a, b) => a.p - b.p)

// A stop's colour as CSS: the hex, or rgb(r g b / a) when it is see-through.
function cssColour(s) {
  const a = s.a ?? 1
  if (a >= 1) return s.c
  const [r, g, b] = hexToRgb(s.c)
  return `rgb(${r} ${g} ${b} / ${fmt(a)})`
}

const stopList = (stops) => byPosition(stops).map((s) => `${cssColour(s)} ${fmt(s.p)}%`).join(', ')

/**
 * The state a use actually paints. An App screen blends every stop toward the
 * surface colour by its Wash strength (100 leaves the stops as they are).
 */
export function effectiveState(state, use) {
  if (use !== 'app' || state.type === 'mesh') return state
  const w = Math.min(100, Math.max(0, state.wash ?? 100)) / 100
  if (w >= 1) return state
  return { ...state, stops: state.stops.map((s) => ({ ...s, c: mixOklch(PAPER, s.c, w) })) }
}

/** One gradient function as CSS. `interp` adds `in oklch` for a Perceived blend; a mesh is its layer list. */
export function gradientImage(state, interp = true) {
  if (state.type === 'mesh') return meshLayers(state)
  const ip = interp && state.blend === 'oklch' ? ' in oklch' : ''
  const list = stopList(state.stops)
  if (state.type === 'radial') return `radial-gradient(${state.shape} ${state.reach} at ${fmt(state.cx)}% ${fmt(state.cy)}%${ip}, ${list})`
  if (state.type === 'conic') return `conic-gradient(from ${Math.round(state.angle)}deg at ${fmt(state.cx)}% ${fmt(state.cy)}%${ip}, ${list})`
  return `linear-gradient(${Math.round(state.angle)}deg${ip}, ${list})`
}

// Grain: two fractal-noise levels as an SVG data URI, laid under the gradient with `overlay`.
const GRAIN_LEVELS = { fine: ['.9', '.5'], coarse: ['.55', '.7'] }

/** The grain layer as a CSS `url("data:...")` value, or null when grain is off. */
export function grainLayer(level) {
  const g = GRAIN_LEVELS[level]
  if (!g) return null
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='${g[0]}' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='.33 .33 .33 0 0 .33 .33 .33 0 0 .33 .33 .33 0 0 0 0 0 0 1'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='${g[1]}'/%3E%3C/svg%3E")`
}

/** What the code well shows in place of the long data URI. */
export const GRAIN_DISPLAY = 'url(grain)'

/**
 * The CSS a person copies. A Perceived (OKLCH) gradient gets its sRGB twin on the
 * line before it, so a browser that cannot read `in oklch` keeps the first. With
 * grain the noise is the top layer, blended with `overlay`. `display` swaps the
 * data URI for `url(grain)` so the code well stays readable; copy uses the real one.
 */
export function stateCss(state, { use, display = false } = {}) {
  const e = effectiveState(state, use)
  const noise = grainLayer(e.grain)
  const layer = noise ? (display ? GRAIN_DISPLAY : noise) : null
  const line = (img) => `background: ${layer ? `${layer}, ${img}` : img};`
  const lines = e.type !== 'mesh' && e.blend === 'oklch'
    ? [line(gradientImage(e, false)), line(gradientImage(e, true))]
    : [line(gradientImage(e, true))]
  if (layer) lines.push('background-blend-mode: overlay, normal;')
  return lines.join('\n')
}

/** `--gradient-<name>: <gradient>;` */
export function stateCssVariable(state, { use } = {}) {
  return `--gradient-${gradientSlug(state.name)}: ${gradientImage(effectiveState(state, use), true)};`
}

/** Tailwind v3 arbitrary value; null for a mesh (there is no single function to name). */
export function tailwindV3(state, { use } = {}) {
  if (state.type === 'mesh') return null
  return `bg-[${gradientImage(effectiveState(state, use), true).replace(/, /g, ',').replace(/ /g, '_')}]`
}

const TW_NAMES = { 2: ['from', 'to'], 3: ['from', 'via', 'to'] }
const hex8 = (s) => ((s.a ?? 1) >= 1 ? s.c : `${s.c}${Math.round(s.a * 255).toString(16).padStart(2, '0').toUpperCase()}`)

/** Tailwind v4 for a Linear gradient of two or three stops, else null: `bg-linear-<angle>/oklch from-[...] ...`. */
export function tailwindV4(state, { use } = {}) {
  const e = effectiveState(state, use)
  if (e.type !== 'linear' || !TW_NAMES[e.stops.length]) return null
  const names = TW_NAMES[e.stops.length]
  const space = e.blend === 'oklch' ? 'oklch' : 'srgb'
  return `bg-linear-${Math.round(e.angle)}/${space} ${byPosition(e.stops).map((s, i) => `${names[i]}-[${hex8(s)}] ${names[i]}-${fmt(s.p)}%`).join(' ')}`
}

// ── Colour along the stops, for canvas and SVG ──

const lerp = (a, b, t) => a + (b - a) * t

/**
 * [r, g, b, a] at position p (percent) along `stops`, blended Perceived ('oklch')
 * or Standard ('srgb'). Outside the first and last stops it holds their colour.
 */
export function colourAtPosition(stops, p, blend = 'oklch') {
  const s = byPosition(stops)
  const rgba = (stop) => [...hexToRgb(stop.c), stop.a ?? 1]
  if (p <= s[0].p) return rgba(s[0])
  if (p >= s[s.length - 1].p) return rgba(s[s.length - 1])
  let i = 0
  while (i < s.length - 2 && s[i + 1].p <= p) i++
  const A = s[i]
  const B = s[i + 1]
  const t = B.p === A.p ? 0 : (p - A.p) / (B.p - A.p)
  const alpha = lerp(A.a ?? 1, B.a ?? 1, t)
  if (blend !== 'oklch') {
    const a = hexToRgb(A.c)
    const b = hexToRgb(B.c)
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), alpha]
  }
  return [...hexToRgb(mixOklch(A.c, B.c, t)), alpha]
}

/**
 * The colour stops a canvas or SVG gradient takes, as [{ o: 0..1, rgba }] in order.
 * A Perceived blend adds a stop every 5% between the real ones, because canvas and
 * SVG gradients only interpolate in sRGB.
 */
export function gradientStopSamples(state) {
  const sorted = byPosition(state.stops)
  const out = sorted.map((s) => ({ o: s.p / 100, rgba: [...hexToRgb(s.c), s.a ?? 1] }))
  if (state.blend === 'oklch') {
    for (let p = 0; p <= 100; p += 5) {
      if (sorted.some((s) => s.p === p)) continue
      out.push({ o: p / 100, rgba: colourAtPosition(sorted, p, 'oklch') })
    }
  }
  return out.sort((a, b) => a.o - b.o)
}

/**
 * The ellipse (or circle) a radial gradient fills inside a w x h box, as
 * [cx, cy, rx, ry] in pixels, following CSS: `reach` is 'closest-side' or
 * 'farthest-corner' and `shape` 'circle' or 'ellipse'. A radius is never under half a pixel.
 */
export function radialRadii(state, w, h) {
  const cx = (state.cx / 100) * w
  const cy = (state.cy / 100) * h
  const far = state.reach !== 'closest-side'
  if (state.shape === 'circle') {
    const r = far
      ? Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy))
      : Math.min(cx, w - cx, cy, h - cy)
    return [cx, cy, Math.max(r, 0.5), Math.max(r, 0.5)]
  }
  const sx = far ? Math.max(cx, w - cx) : Math.min(cx, w - cx)
  const sy = far ? Math.max(cy, h - cy) : Math.min(cy, h - cy)
  const k = far ? Math.SQRT2 : 1
  return [cx, cy, Math.max(sx * k, 0.5), Math.max(sy * k, 0.5)]
}

const stopHex = (rgba) => `#${rgba.slice(0, 3).map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase()}`

/**
 * Standalone SVG of a Linear or Radial state at w x h; null for Conic and Mesh, which
 * SVG has no gradient for. A Perceived blend is written as stops sampled every 5%.
 * The centre, shape and reach of a radial are kept.
 */
export function stateSvg(state, w, h, { use } = {}) {
  const e = effectiveState(state, use)
  if (e.type !== 'linear' && e.type !== 'radial') return null
  const stops = gradientStopSamples(e)
    .map((s) => `<stop offset="${fmt(s.o * 100)}%" stop-color="${stopHex(s.rgba)}"${s.rgba[3] < 1 ? ` stop-opacity="${s.rgba[3].toFixed(3)}"` : ''}/>`)
    .join('')
  let def
  if (e.type === 'linear') {
    const { x1, y1, x2, y2 } = linearGradientLine(e.angle, w, h)
    def = `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}">${stops}</linearGradient>`
  } else {
    const [cx, cy, rx, ry] = radialRadii(e, w, h)
    def = `<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${fmt(cx)} ${fmt(cy)}) scale(${fmt(rx)} ${fmt(ry)})">${stops}</radialGradient>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${def}</defs><rect width="${w}" height="${h}" fill="url(#g)"/></svg>`
}
