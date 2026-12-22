// The colour rules of the phone sales page: every word and the large mark stay
// readable on whatever five colours come up. Primary, Secondary, Accent,
// Subtle, Deep, in that order. DOM-free.

import { contrastRatio, hslToHex } from '../../../utils/colors.js'

const WHITE = '#FFFFFF'
const INK = '#0F0F10'

export const TEXT_MIN = 4.5
export const MARK_MIN = 3

/** White or ink, whichever contrasts more with `hex`. */
export const onColour = (hex) => (contrastRatio(hex, WHITE) >= contrastRatio(hex, INK) ? WHITE : INK)

// Unrounded HSL, so a small lightness step moves the colour by that step only.
function toHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const hi = Math.max(r, g, b)
  const lo = Math.min(r, g, b)
  const d = hi - lo
  const l = (hi + lo) / 2
  let h = 0
  if (d) {
    if (hi === r) h = ((g - b) / d + 6) % 6
    else if (hi === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
  }
  return [h * 60, d ? (d / (1 - Math.abs(2 * l - 1))) * 100 : 0, l * 100]
}

const hex = (h, s, l) => hslToHex(h, s, l).toUpperCase()

/**
 * `colour` itself when white or ink reads on it. For some mid tones neither
 * does, and the lightness moves by the smallest step, darker or lighter, that
 * gets there.
 */
export function readable(colour) {
  const ok = (c) => contrastRatio(c, onColour(c)) >= TEXT_MIN
  if (ok(colour)) return colour
  const [h, s, l] = toHsl(colour)
  for (let d = 0.4; d < 50; d += 0.4) {
    for (const t of [l - d, l + d]) {
      const next = hex(h, s, Math.min(100, Math.max(0, t)))
      if (ok(next)) return next
    }
  }
  return colour
}

/** Five colours built around one hue. */
export function randomPalette(h = Math.random() * 360) {
  return [[h, 72, 48], [h + 20, 30, 12], [h + 160, 60, 72], [h + 40, 30, 86], [h, 70, 28]]
    .map((c) => readable(hex(...c)))
}

/** The next five: a kept colour stays where it is. */
export const mixPalette = (current, kept, next) => current.map((c, i) => (kept[i] ? c : next[i]))

/** The large mark's colour on Primary: Subtle, unless the two are too close to tell apart. */
export const markOn = (p) => [p[3], p[4], p[1]].find((c) => contrastRatio(c, p[0]) >= MARK_MIN) || onColour(p[0])
