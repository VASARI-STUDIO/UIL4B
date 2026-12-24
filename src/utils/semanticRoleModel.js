// What each semantic role looks like in use, and whether it can be read.
//
// A role is a ten-step ramp (50 to 900) and one Base step. Everything a screen
// needs from it is a step of that ramp, walked to a legible one against the
// ground it sits on:
//   text        first step from the Base toward the readable end that holds 4.5:1
//               on both the role's 14% wash and the page
//   icon        the same walk at 3:1 (icons, borders, thin bars; WCAG 1.4.11)
//   label       black or white on the Base fill, whichever reads better
//   ring        first step that holds 3:1 on the page (the focus ring)
// On a light page the readable end is 900, on a dark one 50.
//
// semanticPairs() lists those pairs with their measured ratios, per role and
// mode; stateTokens() derives hover, pressed, focus, disabled and selected the
// same way. Pure functions over design.states: no React, no DOM, so the page,
// the exports and the tests read the same numbers.

import { contrastRatio, hexToRgb, mixHex, textColorForBg } from './colors.js'
import { SEMANTIC_ROLES, SEMANTIC_STEPS, SEMANTIC_LABELS, semanticShades, readSemanticStates } from '../data/semanticPresets.js'

/** The page each mode is measured on: the two values the themes ship for `--card`. */
export const GROUNDS = Object.freeze({ light: '#FFFFFF', dark: '#111215' })

/** The role's tint over the page, as the badges and banners paint it. */
export function washOver(ground, hex, amount = 0.14) {
  const [r1, g1, b1] = hexToRgb(ground)
  const [r2, g2, b2] = hexToRgb(hex)
  const m = (a, b) => Math.round(a * (1 - amount) + b * amount).toString(16).padStart(2, '0')
  return `#${m(r1, r2)}${m(g1, g2)}${m(b1, b2)}`.toUpperCase()
}

/**
 * The index of the first step, walking from `from` toward the readable end, whose
 * colour clears `floor` on every ground in `grounds`; the end step when none does.
 */
function walkIndex(shades, from, floor, grounds, dark) {
  const dir = dark ? -1 : 1
  for (let i = from; i >= 0 && i < shades.length; i += dir) {
    if (grounds.every((g) => contrastRatio(shades[i], g) >= floor)) return i
  }
  return dir > 0 ? shades.length - 1 : 0
}

/**
 * The colour that clears `floor` on every ground, and what to call it: a step of the ramp when one
 * does, else the end step taken just far enough toward black (white on a dark page). Material's
 * darkest amber is 3.4:1 on its own wash, so without this its text could never be read.
 */
function legible(shades, from, floor, grounds, dark) {
  const i = walkIndex(shades, from, floor, grounds, dark)
  const clears = (hex) => grounds.every((g) => contrastRatio(hex, g) >= floor)
  if (clears(shades[i])) return { hex: shades[i], step: stepName(i) }
  for (let amount = 0.02; amount < 1; amount += 0.02) {
    const hex = mixHex(shades[i], dark ? '#FFFFFF' : '#000000', amount)
    if (clears(hex)) return { hex, step: `${stepName(i)}, ${dark ? 'lightened' : 'darkened'}` }
  }
  return { hex: shades[i], step: stepName(i) }
}

/** The legible step as a colour (the preview's contrast walk). */
export function legibleStep(shades, from, floor, ground, dark) {
  const wash = washOver(ground, shades[from])
  return legible(shades, from, floor, [wash, ground], dark).hex
}

const clampIdx = (i, n) => Math.max(0, Math.min(n - 1, i))

/**
 * A fill `offset` steps from the Base toward `dir` (+1 darker, -1 lighter) whose
 * label still holds 4.5:1. If that step does not, the next one that does; if none
 * does, the one with the best ratio and `meets: false`.
 */
function fillStep(shades, baseIdx, offset, dir) {
  let best = null
  for (let i = clampIdx(baseIdx + dir * offset, shades.length); i >= 0 && i < shades.length; i += dir) {
    const ink = textColorForBg(shades[i])
    const ratio = contrastRatio(ink, shades[i])
    if (ratio >= 4.5) return { index: i, hex: shades[i], ink, ratio, meets: true }
    if (!best || ratio > best.ratio) best = { index: i, hex: shades[i], ink, ratio, meets: false }
  }
  return best
}

const stepName = (i) => SEMANTIC_STEPS[i]
const up = (hex) => String(hex).toUpperCase()

/** A malformed ramp cannot be measured; the caller shows "Could not measure". */
const usable = (shades) => Array.isArray(shades) && shades.length === SEMANTIC_STEPS.length
  && shades.every((h) => /^#[0-9a-f]{6}$/i.test(h))

/** The result word for a measured pair. `text` pairs may pass for large type only. */
function resultOf(ratio, needs, text) {
  if (ratio >= needs) return 'pass'
  if (text && ratio >= 3) return 'large'
  return 'fail'
}

/**
 * Whether a measured pair counts as "to fix". "Pass large only" is only ever the word
 * for a text pair, and every text pair here is a body-text job, so it needs fixing
 * just as a fail does. Icon and ring pairs never pass "large only".
 */
export const needsFix = (p) => p.result !== 'pass'

// The four roles' labels and cues, and a ratio as it is printed. They sit here, with the
// measuring, so the sheet the server draws and the Semantic page read one copy and the
// server does not load the page's config.
// The cue is the NON-COLOUR half of each role (WCAG 1.4.1).
export const STATE_META = {
  success: { label: 'Success', cue: '✓', intent: 'Completed, connected or ready' },
  warning: { label: 'Warning', cue: '!', intent: 'Needs attention before continuing' },
  error: { label: 'Error', cue: '×', intent: 'Failed, destructive or blocked' },
  info: { label: 'Information', cue: 'i', intent: 'Context, or work that is underway' },
}

/** A ratio to one decimal, as printed everywhere: `6.9:1`. */
export const rr = (v) => `${(Math.floor(v * 10 + 1e-9) / 10).toFixed(1)}:1`

function pair(id, label, fg, bg, needs, text, extra = {}) {
  const ratio = contrastRatio(fg, bg)
  return { id, label, fg: up(fg), bg: up(bg), ratio, needs, result: resultOf(ratio, needs, text), ...extra }
}

/**
 * The five measured pairs of every role in one mode, plus the role's status.
 * `ground` is the page colour (default: the theme's own).
 *
 * @returns {{ role: string, label: string, mode: string, measurable: boolean,
 *   status: 'pass'|'fix'|'unmeasured', failing: number, pairs: object[] }[]}
 */
export function semanticPairs(design, mode, ground = GROUNDS[mode] || GROUNDS.light) {
  const dark = mode === 'dark'
  const shadesByRole = semanticShades(design?.states)
  const baseAt = SEMANTIC_STEPS.indexOf(readSemanticStates(design?.states).baseStep)
  return SEMANTIC_ROLES.map((role) => {
    const shades = shadesByRole[role]
    const head = { role, label: SEMANTIC_LABELS[role], mode }
    if (!usable(shades)) return { ...head, measurable: false, status: 'unmeasured', failing: 0, pairs: [] }
    const base = shades[baseAt]
    const wash = washOver(ground, base)
    const words = legible(shades, baseAt, 4.5, [wash, ground], dark)
    const icon = legible(shades, baseAt, 3, [wash, ground], dark)
    const ring = legible(shades, baseAt, 3, [ground], dark)
    const ink = textColorForBg(base)
    const pairs = [
      pair('text-page', 'Text on page', words.hex, ground, 4.5, true, { step: words.step }),
      pair('text-wash', 'Text on wash', words.hex, wash, 4.5, true, { step: words.step }),
      pair('icon-page', 'Icon and border on page', icon.hex, ground, 3, false, { step: icon.step }),
      pair('label-fill', 'Label on fill', ink, base, 4.5, true, { step: stepName(baseAt) }),
      pair('focus-ring', 'Focus ring on page', ring.hex, ground, 3, false, { step: ring.step }),
    ]
    const failing = pairs.filter(needsFix).length
    return { ...head, measurable: true, status: failing ? 'fix' : 'pass', failing, pairs }
  })
}

/**
 * Hover, pressed, focus, disabled and selected for every role in one mode, all
 * steps of the role's own ramp (or a mix of it with the page). Hover is one step
 * darker than the Base on a light page and one lighter on a dark one; pressed is
 * two. Each fill carries the ink and the ratio the label has on it.
 */
export function stateTokens(design, mode, ground = GROUNDS[mode] || GROUNDS.light) {
  const dark = mode === 'dark'
  const dir = dark ? -1 : 1
  const shadesByRole = semanticShades(design?.states)
  const baseAt = SEMANTIC_STEPS.indexOf(readSemanticStates(design?.states).baseStep)
  const out = {}
  for (const role of SEMANTIC_ROLES) {
    const shades = shadesByRole[role]
    if (!usable(shades)) { out[role] = null; continue }
    const base = shades[baseAt]
    const wash = washOver(ground, base)
    const textHex = legible(shades, baseAt, 4.5, [wash, ground], dark).hex
    const iconHex = legible(shades, baseAt, 3, [wash, ground], dark).hex
    const ringHex = legible(shades, baseAt, 3, [ground], dark).hex
    const fill = (hex, offset) => {
      const f = offset === 0 ? { hex, ink: textColorForBg(hex), ratio: contrastRatio(textColorForBg(hex), hex) } : fillStep(shades, baseAt, offset, dir)
      return { fill: up(f.hex), ink: up(f.ink), ratio: f.ratio, step: offset === 0 ? stepName(baseAt) : stepName(f.index) }
    }
    const disabledFill = up(mixHex(ground, base, 0.14))
    const disabledInk = up(mixHex(textHex, ground, 0.55))
    out[role] = {
      rest: fill(base, 0),
      hover: fill(base, 1),
      pressed: fill(base, 2),
      focus: { ...fill(base, 0), ring: up(ringHex) },
      disabled: { fill: disabledFill, ink: disabledInk, ratio: contrastRatio(disabledInk, disabledFill), exempt: true },
      selected: { fill: wash, ink: up(textHex), border: up(iconHex), ratio: contrastRatio(textHex, wash) },
      text: up(textHex),
      border: up(iconHex),
      wash,
    }
  }
  return out
}
