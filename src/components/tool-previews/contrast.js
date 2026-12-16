// Colour maths shared by the tool previews. Every ratio a scene prints comes from here, so a
// number on screen is always worked out from the colours the scene is painted with.
const rgb = (hex) => {
  const h = String(hex).replace('#', '').slice(0, 6)
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
}
const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
export const luminance = (hex) => {
  const [r, g, b] = rgb(hex).map(lin)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio of two #rrggbb colours, 1 to 21. */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** A ratio floored to one decimal, never rounded up, so a failing pair cannot read as passing. */
export const floorRatio = (r) => (Math.floor(r * 10 + 1e-9) / 10).toFixed(1)

/** The ratio as the scenes print it: floored to one decimal and ":1". */
export const ratioText = (a, b) => `${floorRatio(contrast(a, b))}:1`

/** `a` moved `t` (0 to 1) of the way towards `b`, as #RRGGBB. */
export function mix(a, b, t) {
  const A = rgb(a)
  const B = rgb(b)
  const out = A.map((v, i) => Math.round((v + (B[i] - v) * t) * 255).toString(16).padStart(2, '0'))
  return `#${out.join('').toUpperCase()}`
}

/** Ink or paper for text on `fill`, whichever contrasts more. */
export const onColour = (fill, ink = '#0F0F10', paper = '#FFFFFF') => (
  contrast(fill, ink) >= contrast(fill, paper) ? ink : paper
)
