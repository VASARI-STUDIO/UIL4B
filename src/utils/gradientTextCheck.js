// The Gradient preview's text check: how well white text reads over the user's gradient, and the
// two fixes the Hero scene offers (move the text, lay a scrim). Pure maths, no DOM.
//
// Colours are blended in sRGB along the gradient line. The export blends in OKLCH, so a linear
// result is labelled "approximate" then; radial, conic and mesh are read from the area the text
// covers (gradientSpan, meshInkSamples) and labelled "sampled".
import { contrastRatio, mixHex } from './colors.js'
import { gradientSpan } from './gradientInk.js'
import { meshInkSamples } from './gradientPreviewStyles.js'

export const WHITE = '#FFFFFF'
/** WCAG's bar for body text. The hero's lines are tested against it, the strictest case. */
export const TEXT_NEEDS = 4.5
/** How much of the darkest stop the scrim lays over the fill. Set, not user-tuned. */
export const SCRIM_OPACITY = 0.55
const STEP = 0.01

const byPosition = (stops) => [...stops].sort((a, b) => a.position - b.position)
const fixed1 = (n) => Math.floor(n * 10) / 10

/** The ramp's colour at `t` (0 to 1), blended in sRGB. Outside the stops it is the end stop's. */
export function colourAtT(stops, t) {
  const ramp = byPosition(stops)
  const pct = t * 100
  if (pct <= ramp[0].position) return ramp[0].color
  const last = ramp[ramp.length - 1]
  if (pct >= last.position) return last.color
  const i = ramp.findIndex((s) => s.position >= pct)
  const a = ramp[i - 1]
  const b = ramp[i]
  return b.position === a.position ? b.color : mixHex(a.color, b.color, (pct - a.position) / (b.position - a.position))
}

/** White text on the ramp at `t`, as a contrast ratio. */
export const whiteRatioAt = (stops, t) => contrastRatio(WHITE, colourAtT(stops, t))

/** The stop that is darkest (the one white text reads best on). */
export function darkestStop(stops) {
  return stops.reduce((best, s) => (contrastRatio(WHITE, s.color) > contrastRatio(WHITE, best.color) ? s : best), stops[0]).color
}

/** The scrim colour when no stop is dark enough to carry white text: the tool's near-black. */
const SCRIM_INK = '#0F0F10'
const SCRIM_MAX = 0.9

/**
 * The scrim for the hero text: the darkest stop when white text reads on it, else near-black,
 * at the lightest opacity (from SCRIM_OPACITY up to 90%) that lifts every colour under `box`
 * to 4.5:1. A near-white gradient therefore gets a visibly darker, stronger scrim; it always
 * reaches 4.5:1 because near-black at 90% is darker than any text bar needs.
 */
export function chooseScrim(g, box, aspect) {
  const dark = darkestStop(g.stops)
  const colour = contrastRatio(WHITE, dark) >= TEXT_NEEDS ? dark : SCRIM_INK
  const under = boxColours(g, box, aspect)
  for (let o = SCRIM_OPACITY; o < SCRIM_MAX; o += 0.05) {
    const opacity = Math.round(o * 100) / 100
    if (under.every((c) => contrastRatio(WHITE, underScrim(c, colour, opacity)) >= TEXT_NEEDS)) return { colour, opacity }
  }
  return { colour, opacity: SCRIM_MAX }
}

/** `colour` under a scrim of `scrim` at `opacity`. */
export const underScrim = (colour, scrim, opacity = SCRIM_OPACITY) => mixHex(colour, scrim, opacity)

const rampSamples = (stops, from, to) => {
  const ts = [from, to]
  for (let t = Math.ceil(from / STEP) * STEP; t < to; t += STEP) ts.push(t)
  for (const s of stops) if (s.position / 100 > from && s.position / 100 < to) ts.push(s.position / 100)
  return ts.map((t) => colourAtT(stops, t))
}

/**
 * The colours under a text box. `box` is { x, y, w, h } as fractions of the painted area and
 * `aspect` its width over height. A mesh is read at a grid of points; the rest along the part
 * of the gradient's own run that the box covers.
 */
export function boxColours(g, box, aspect) {
  if (g.type === 'Mesh' && g.mesh) return meshInkSamples(g.mesh, box)
  return gradientSpan(g.type, g.angle, box, aspect).flatMap(([from, to]) => rampSamples(g.stops, from, to))
}

/**
 * The lowest white-text ratio under `box`, where the fill first drops under 4.5:1 along the
 * run (percent, or null when it never does, or for a mesh, which has no single line), and the
 * wording flags the preview prints. The drop is a property of the fill, so a scrim does not move it.
 * `scrim` ({ colour, opacity }) lays the scrim over every sampled colour first.
 */
export function textCheck(g, box, aspect, scrim) {
  const lay = (c) => (scrim ? underScrim(c, scrim.colour, scrim.opacity) : c)
  const colours = boxColours(g, box, aspect).map(lay)
  const lowest = fixed1(Math.min(...colours.map((c) => contrastRatio(WHITE, c))))
  let failFrom = null
  if (g.type !== 'Mesh') {
    for (let t = 0; t <= 1.0001; t += STEP) {
      if (contrastRatio(WHITE, colourAtT(g.stops, Math.min(t, 1))) < TEXT_NEEDS) { failFrom = Math.round(t * 100); break }
    }
  }
  return {
    lowest,
    ok: lowest >= TEXT_NEEDS,
    failFrom,
    sampled: g.type !== 'Linear',
    approximate: Boolean(g.oklch),
  }
}

const ALONG = { Linear: 'along the line', Radial: 'out from the centre', Conic: 'round the turn' }

/** The tag beside the ring and the plain words the footer flag sits on. */
export function checkMessage(res, type) {
  const head = `White text: lowest ${res.lowest.toFixed(1)}:1 behind the hero text.`
  // A passing check never says "under": the tag and the flag come from the same ratio.
  const drops = res.ok
    ? ' Passes 4.5:1.'
    : res.failFrom == null
      ? ' Under 4.5:1 across the text.'
      : ` Under 4.5:1 from ${res.failFrom}% ${ALONG[type] || 'along the fill'}.`
  return head + drops
}

/** How the check was made, after the result. A phone has no room to show it, so there it is only spoken. */
export function checkMethod(res) {
  const how = res.sampled ? ' Sampled under the text.' : ''
  const approx = res.approximate ? ' Approximate: an sRGB sample of an OKLCH blend.' : ''
  return how + approx
}

/** The footer flag: "Hero text 5.8:1" when it passes, else what it needs. The ring covers the headline, sub copy and buttons. */
export const flagText = (res) => (res.ok ? `Hero text ${res.lowest.toFixed(1)}:1` : `Hero text ${res.lowest.toFixed(1)}:1, needs 4.5:1`)

/**
 * Where to put the text block so its lowest ratio is best. `block` is { width, height } of the
 * text block and `area` { width, height } the scene, in the same units; the block is tried
 * from `minTop` to `maxTop` in `step`s and the highest position that is best wins.
 * Returns { top, lowest }, or null when the area has no room to move.
 */
export function bestTextTop(g, area, block, left, minTop, maxTop, step = 8) {
  if (!(maxTop > minTop)) return null
  const aspect = area.width / area.height
  let best = null
  for (let top = minTop; top <= maxTop; top += step) {
    const box = { x: left / area.width, y: top / area.height, w: block.width / area.width, h: block.height / area.height }
    const { lowest } = textCheck(g, box, aspect)
    if (!best || lowest > best.lowest) best = { top, lowest }
  }
  return best
}

/** The CSS that goes with the scrim, as a separate rule, named so it is not mistaken for the gradient. */
export function scrimCss(colour, opacity = SCRIM_OPACITY) {
  return [
    '/* Scrim behind the hero text. Added in the preview; it is not part of the gradient above. */',
    '.hero-text { position: relative; isolation: isolate; }',
    '.hero-text::before {',
    '  content: "";',
    '  position: absolute;',
    '  inset: -24px;',
    '  z-index: -1;',
    '  border-radius: 24px;',
    `  background: ${colour};`,
    `  opacity: ${opacity};`,
    '}',
  ].join('\n')
}
