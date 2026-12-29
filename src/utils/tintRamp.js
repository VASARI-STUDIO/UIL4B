// The one tint ramp. The Tint Generator draws it on screen and the Palette
// Builder shows it under each swatch (the five-bar strip and the Tints
// popover), so a hex reads the same in both tools and the two cannot drift.
//
// The ramp is anchored to the source colour: one step (500 unless the caller
// names another) is the source hex exactly, and the other steps are spread from
// it to the two ends of an OKLCH lightness curve (0.97 down to 0.19, or 0.14 on
// High contrast). One hue, and a chroma that tapers away from mid-scale to about
// 55% at the ends, so the light end is a soft tint instead of an sRGB-clamped
// neon. A step that still falls outside
// sRGB has its chroma reduced (lightness and hue kept) until it fits, rather
// than having channels clipped, which would drift its hue. A near-grey source
// (chroma under NEUTRAL_CHROMA) gives a pure grey ramp: the hue of a grey is
// numerical noise, and scaling its chroma up would tint the ramp yellow-green.
//
// A source lighter or darker than the normal end of its side moves that end
// further out (to white or black at most), keeping about MIN_GAP of lightness
// per step where there is room and the steps distinct where there is not. Pure
// white and pure black have nothing beyond them, so the steps on that side
// repeat the source.
//
// buildRamp's optional settings are the Tint Generator's Lightness and
// Saturation sliders, its Perceived / Linear switch, and the source hex with the
// step it sits on. The sliders and switch shape every step except the source's.
// Without a source there is nothing to anchor to and the ramp is the bare curve.
//
// projectTints.js keeps this ramp, at its defaults, as a project's saved tints.
import { hexToOklchRaw, oklchInGamut, oklchToHex } from '../components/tool/oklch.js'
import { contrastRatio } from './colors.js'

import { TINT_LABELS as ALL_TINT_LABELS } from './tintLabels.js'

// The step names of the Tint Generator's 9, 11 and 13 step ramps.
export const TINT_LABELS = { 9: ALL_TINT_LABELS[9], 11: ALL_TINT_LABELS[11], 13: ALL_TINT_LABELS[13] }

// Below this input chroma a colour is treated as neutral. White and the greys
// read about 0 here, at a meaningless hue; a near-grey tint may read a little more.
const NEUTRAL_CHROMA = 0.01

// The largest chroma <= `chroma` that fits sRGB at this lightness and hue.
function fitChroma(L, chroma, hue) {
  if (oklchInGamut(L, chroma, hue)) return chroma
  let lo = 0
  let hi = chroma
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (oklchInGamut(L, mid, hue)) lo = mid
    else hi = mid
  }
  return lo
}

// How far down the lightness scale a step sits, 0 (first step) to 1 (last), for
// the three curves: 0 Even, 1 Soft ends, 2 High contrast. `drop` is how far the
// curve falls from the 0.97 top, so the last step lands on 0.97 - drop.
const L_TOP = 0.97
function curveProgress(t, curve) {
  if (curve === 1) return { u: 0.5 - Math.cos(Math.PI * t) / 2, drop: 0.78 }
  if (curve === 2) return { u: Math.pow(t, 0.78), drop: 0.83 }
  return { u: t, drop: 0.78 }
}

// The Lightness slider moves the middle of the scale without moving its ends.
// It is a shift from -50 (darker) to +50 (lighter); 0 is the ramp as it was
// before the slider existed. Progress is raised to a power, so 0 and 1 stay put
// and the steps between slide toward the light end (a power above 1) or the
// dark end (below 1). The shift is clamped, so a stored or typed value cannot
// run the ramp off the scale.
export const LIGHTNESS_RANGE = 50
export function lightnessGamma(shift) {
  const n = Number(shift)
  const s = Number.isFinite(n) ? Math.max(-LIGHTNESS_RANGE, Math.min(LIGHTNESS_RANGE, n)) : 0
  return Math.pow(2, s / LIGHTNESS_RANGE)
}

// The Saturation slider is a percentage of the source's own chroma: 100 is the
// colour as given (the ramp as it was), 0 a pure grey, and above 100 pushes the
// chroma up until a step meets the sRGB edge, where fitChroma holds it.
export const SATURATION_MAX = 150
export function saturationScale(percent) {
  const n = Number(percent)
  return (Number.isFinite(n) ? Math.max(0, Math.min(SATURATION_MAX, n)) : 100) / 100
}

/**
 * How the lightness between the two ends is spaced:
 *   perceived  even in OKLCH lightness, so each step looks the same distance from
 *              the last (the default, and the ramp as it always was)
 *   linear     even in linear-light sRGB, the way light itself adds up. The ends
 *              are the same; the steps between sit lighter, because equal steps
 *              of light are small steps to the eye in the dark half
 */
export const SPACINGS = ['perceived', 'linear']

/** The OKLCH lightness of step `t` (0 to 1 along the scale) for these settings. */
export function stepLightness(t, curve, spacing = 'perceived', lightnessShift = 0) {
  const { u: u0, drop } = curveProgress(t, curve)
  const g = lightnessGamma(lightnessShift)
  const u = g === 1 ? u0 : Math.pow(u0, g)
  if (spacing === 'linear') {
    // For a grey, OKLab lightness cubed is its linear-light value (Y).
    const yTop = L_TOP ** 3
    const yEnd = (L_TOP - drop) ** 3
    return Math.cbrt(yTop - u * (yTop - yEnd))
  }
  return L_TOP - u * drop
}

/**
 * The SVG path of a curve's icon (viewBox 0 0 20 16), drawn from stepLightness
 * at the defaults so it cannot drift from the ramp. One vertical scale is shared
 * by all three curves (0.83 is the largest drop), so High contrast visibly ends
 * lower than Even and Soft ends. Light is top-left, dark bottom-right.
 * At 16px the real bends are under a pixel, so each curve's distance from its
 * own straight line is scaled by ICON_BEND. Even has none and stays straight.
 */
const ICON_BEND = 2.5
export function curveIconPath(curve, points = 11) {
  const n = (v) => +v.toFixed(2)
  const drop = (t) => (L_TOP - stepLightness(t, curve)) / 0.83
  const end = drop(1)
  return Array.from({ length: points }, (_, i) => {
    const t = i / (points - 1)
    const line = end * t
    const d = Math.min(end, Math.max(0, line + ICON_BEND * (drop(t) - line)))
    return `${i ? 'L' : 'M'}${n(2 + 16 * t)} ${n(2 + 12 * d)}`
  }).join('')
}

/** The step the source colour sits on unless another is chosen. */
export const SOURCE_STEP = '500'

/** The label the source takes: `at` when this ramp has it, else 500. */
export function sourceStep(steps, at) {
  return TINT_LABELS[steps].includes(at) ? at : SOURCE_STEP
}

// The lightness each step aims to keep from its neighbour when an end has to
// move for a very light or very dark source, and the darkest the dark end goes
// for that reason alone.
const MIN_GAP = 0.025
const DARK_FLOOR = 0.07
const NUDGE = 0.001

// The lightness `count` further steps need past a step so each can still be its
// own 8-bit colour: a level is far wider in OKLCH next to black than next to white.
const roomBeyondLight = (count) => count * 0.0036
const roomBeyondDark = (count) => (count ? 0.067 + (count - 1) * 0.016 : 0)

const HEX_INPUT = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i
function fullHex(raw) {
  const m = HEX_INPUT.exec(String(raw ?? '').trim())
  if (!m) return null
  const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]
  return `#${h.toUpperCase()}`
}

// How much of the chroma step `t` carries: all of it mid-scale, 55% at the ends.
const taper = (t) => 1 - Math.abs(t - 0.5) * 0.9

const relativeHeight = (hex) => contrastRatio(hex, '#000000')

// Each side of a source held at step `k` runs from the source to its end with the
// same spacing the bare curve has there, so a source that already lies on the
// curve gives the bare curve back. `plain` is every step's lightness, `up` and
// `down` how much lightness each side covers.
function sidesOf(source, k, steps, curve, spacing, lightness) {
  const n = steps - 1
  const [Ls] = hexToOklchRaw(source)
  const g = lightnessGamma(lightness)
  const progress = (i) => Math.pow(curveProgress(i / n, curve).u, g)
  const linear = spacing === 'linear'
  const into = (L) => (linear ? L ** 3 : L)
  const out = (v) => (linear ? Math.cbrt(v) : v)

  const above = k
  const below = n - k
  const ceiling = Math.max(0.99, Math.min(1, Ls + above * 0.004))
  const top = Math.max(L_TOP, Math.min(ceiling, Ls + above * MIN_GAP))
  const bottom = Math.min(
    L_TOP - curveProgress(1, curve).drop,
    Math.max(Math.min(DARK_FLOOR, Ls / 2), Ls - below * MIN_GAP),
  )
  const uk = progress(k)
  const lightnessAt = (i) => {
    if (i < k) return out(into(Ls) + ((uk - progress(i)) / uk) * (into(top) - into(Ls)))
    return out(into(Ls) - ((progress(i) - uk) / (1 - uk)) * (into(Ls) - into(bottom)))
  }
  return { Ls, up: top - Ls, down: Ls - bottom, plain: Array.from({ length: steps }, (_, i) => (i === k ? Ls : lightnessAt(i))) }
}

/** Those sides for a hex and the settings of `tintRampForHex`, with `k`, the source's place. */
export function rampSides(hex, steps, curve = 0, { spacing = 'perceived', lightness = 0, at } = {}) {
  const k = TINT_LABELS[steps].indexOf(sourceStep(steps, at))
  return { k, ...sidesOf(fullHex(hex), k, steps, curve, spacing, lightness) }
}

// The ramp through a source colour held at step `k`. `shape` is a person's own
// lightness line (tintLine.js): how far each step sits from the plain one, as a
// share of its side.
function anchoredRamp(source, k, hue, chroma, steps, curve, spacing, lightness, shape) {
  const n = steps - 1
  const { Ls, up, down, plain } = sidesOf(source, k, steps, curve, spacing, lightness)
  const lightnessAt = (i) => plain[i] + (shape?.[i] || 0) * (i < k ? up : down)
  const hexAt = (L, i) => oklchToHex(L, fitChroma(L, chroma * (taper(i / n) / taper(k / n)), hue), hue)

  const ramp = new Array(steps)
  ramp[k] = { L: Ls, hex: source }
  // Walk away from the source on each side. Where rounding to 8 bits would give
  // a step its neighbour's colour (or pass it), move it on until it differs.
  for (const dir of [-1, 1]) {
    for (let i = k + dir; i >= 0 && i <= n; i += dir) {
      const prev = ramp[i - dir]
      const beyond = dir < 0 ? Math.max : Math.min
      const limit = dir < 0 ? 1 : 0
      // A curve that reaches its end early would leave the steps after it
      // nothing to differ by, so hold back the room they need.
      const held = dir < 0
        ? Math.min(lightnessAt(i), 1 - roomBeyondLight(i))
        : Math.max(lightnessAt(i), roomBeyondDark(n - i))
      let L = beyond(held, prev.L)
      let hex = hexAt(L, i)
      while (L !== limit && (relativeHeight(hex) - relativeHeight(prev.hex)) * dir >= 0) {
        L = dir < 0 ? Math.min(1, L + NUDGE) : Math.max(0, L - NUDGE)
        hex = hexAt(L, i)
      }
      ramp[i] = { L, hex }
    }
  }
  return ramp
}

// The design's lightness and chroma curves (App.dc.html D:1436-1442), with the
// gamut fit above. `curve` is 0 Even, 1 Soft ends, 2 High contrast. `opts` is
// { spacing, lightness, saturation, shape, source, at }: `source` is the hex to hold
// exactly and `at` the step label it sits on (500 when left out or absent).
export function buildRamp(hue, chroma, steps, curve, opts = {}) {
  const { spacing = 'perceived', lightness = 0, saturation = 100 } = opts
  const labels = TINT_LABELS[steps]
  if (chroma < NEUTRAL_CHROMA) chroma = 0
  chroma *= saturationScale(saturation)
  const source = fullHex(opts.source)
  if (source) {
    const k = labels.indexOf(sourceStep(steps, opts.at))
    return anchoredRamp(source, k, hue, chroma, steps, curve, spacing, lightness, opts.shape)
      .map((step, i) => ({ label: labels[i], ...step }))
  }
  return labels.map((label, i) => {
    const t = i / (steps - 1)
    const L = stepLightness(t, curve, spacing, lightness)
    const c = fitChroma(L, chroma * taper(t), hue)
    return { label, L, hex: oklchToHex(L, c, hue) }
  })
}

/**
 * The ramp of a hex: the hex itself at step 500 (or `opts.at`), the rest around
 * it. `opts` takes buildRamp's spacing, lightness, saturation, shape and at.
 */
export function tintRampForHex(hex, steps = 11, curve = 0, opts = {}) {
  const source = fullHex(hex)
  if (!source) {
    // Not a hex: show the input in every slot rather than "#NaN".
    return TINT_LABELS[steps].map((label) => ({ label, L: NaN, hex }))
  }
  const [, C, H] = hexToOklchRaw(source)
  return buildRamp(H, C, steps, curve, { ...opts, source })
}

// The swatch strip shows five of the eleven steps: 100, 300, 500, 700, 900.
// They sit evenly either side of the middle step (500), so the strip reads
// light to dark with the same distance on both sides. 50 and 950 are left to
// the popover: 50 is a near-white wash and 950 near-black, and neither says
// much at strip size. Every strip bar is also a row of the popover.
export const STRIP_LABELS = ['100', '300', '500', '700', '900']

/** The five hexes under a swatch, light to dark, in the Tint Generator's ramp. */
export function swatchStripHexes(hex) {
  const byLabel = new Map(tintRampForHex(hex).map((r) => [r.label, r.hex]))
  return STRIP_LABELS.map((l) => byLabel.get(l))
}
