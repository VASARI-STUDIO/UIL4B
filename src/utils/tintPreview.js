// Which step of a Tint Generator ramp plays which part on the Preview's sample
// page. Keyed by step LABEL, so a 13-step ramp (25 ... 975) cannot shift them.
// A 9-step ramp has no 900 or 950, so 800 is both the heading and the dark
// surface. The Preview component reads this; nothing else does.
import { contrastRatio, textColorForBg } from './colors.js'

const BASE = { page: '50', card: '100', line: '200', button: '600', hover: '700', text: '700', darkInk: '50', darkSub: '100' }
export const PREVIEW_ROLES = {
  9: { ...BASE, head: '800', dark: '800' },
  11: { ...BASE, head: '900', dark: '950' },
  13: { ...BASE, head: '900', dark: '950' },
}

/**
 * The hex of every role, from the ramp as drawn: { page, card, line, button,
 * buttonInk, hover, text, head, dark, darkInk, darkSub } plus `steps` (the label
 * each role took). The button's ink is white or black, not a ramp step. A role
 * whose label is not in the ramp is left out.
 *
 * `dark` mirrors the page: each role except the button and its hover takes the
 * step at index n - 1 - i, so every role stays on the ramp. The button keeps
 * its step and its ink is worked out again by the same black-or-white rule.
 */
export function previewColours(ramp, count, dark = false) {
  const base = PREVIEW_ROLES[count] || PREVIEW_ROLES[11]
  const labels = ramp.map((t) => t.label)
  const mirror = (label) => {
    const i = labels.indexOf(label)
    return i < 0 ? label : labels[labels.length - 1 - i]
  }
  const steps = dark
    ? Object.fromEntries(Object.entries(base).map(([role, label]) => [role, role === 'button' || role === 'hover' ? label : mirror(label)]))
    : base
  if (dark) {
    // The footer is the page's opposite pole, so a plain mirror puts a light band (50) at the foot of a dark
    // page. It takes the card step instead (the line step when that is the page itself, on a 9-step ramp)
    // and keeps the light ink it has on the light page.
    steps.dark = steps.card !== steps.page ? steps.card : steps.line
    steps.darkInk = base.darkInk
    steps.darkSub = base.darkSub
  }
  const byLabel = new Map(ramp.map((t) => [t.label, t.hex]))
  const hex = {}
  for (const [role, label] of Object.entries(steps)) {
    if (byLabel.has(label)) hex[role] = byLabel.get(label)
  }
  if (hex.button) hex.buttonInk = textColorForBg(hex.button)
  return { steps, hex }
}

/** The ratio floored to one decimal, "3.9:1", with no verdict attached. */
export function ratioFloor(a, b) {
  return `${(Math.floor(contrastRatio(a, b) * 10) / 10).toFixed(1)}:1`
}

// Every text pair the sample page paints. Its headings are 20px or smaller, so they need the same
// ratio as body text.
const PAIRS = [
  ['Text', 'text', 'page', 'the page'],
  ['Text', 'text', 'card', 'the card'],
  ['Headings', 'head', 'page', 'the page'],
  ['Headings', 'head', 'card', 'the card'],
  ['Footer heading', 'darkInk', 'dark', 'the footer'],
  ['Footer text', 'darkSub', 'dark', 'the footer'],
]

/**
 * The footer result for the sample page: the first failing pair (text, headings,
 * the footer, then the button label), else ok. Worked out from the same colours
 * the page is painted with.
 */
export function tintFlag(ramp, count, dark = false) {
  const { steps, hex } = previewColours(ramp, count, dark)
  if (!hex.button || PAIRS.some(([, ink, on]) => !hex[ink] || !hex[on])) return null
  for (const [name, ink, on, where] of PAIRS) {
    if (contrastRatio(hex[ink], hex[on]) < 4.5) return { tone: 'error', text: `${name} step ${steps[ink]} is ${ratioFloor(hex[ink], hex[on])} on ${where}, needs 4.5:1` }
  }
  if (contrastRatio(hex.buttonInk, hex.button) < 4.5) return { tone: 'error', text: `Button label is ${ratioFloor(hex.buttonInk, hex.button)} on step ${steps.button}, needs 4.5:1` }
  return { tone: 'ok', text: 'Text, headings and the button label pass' }
}

/** "15.8:1", or "3.9:1, below 4.5" for a pair that fails body-text contrast. */
export function ratioText(a, b) {
  const raw = contrastRatio(a, b)
  const text = `${(Math.floor(raw * 10) / 10).toFixed(1)}:1`
  return raw < 4.5 ? `${text}, below 4.5` : text
}

/** "15.8 to 1", or "3.9 to 1, below 4.5", for the screen reader legend. */
export function ratioSpoken(a, b) {
  const raw = contrastRatio(a, b)
  const text = `${(Math.floor(raw * 10) / 10).toFixed(1)} to 1`
  return raw < 4.5 ? `${text}, below 4.5` : text
}
