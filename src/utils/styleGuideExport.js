// Shared design, contrast, font and type readers used by the kits and tool downloads.
// What the type table has to fit on the A4 sheet, in mm: the height under its head, the
// width of the specimen column, a row's padding and its row text.
const SPECIMEN_FIT = Object.freeze({ roomMm: 165, widthMm: 80, padMm: 5.1, textMm: 5.5, lineHeight: 1.15 })

/** WCAG relative luminance for an #rrggbb string. */
export function luminance(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

/** Contrast ratio between two #rrggbb strings, to 2dp. */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return +((hi + 0.05) / (lo + 0.05)).toFixed(2)
}

/** The ink that reads best on a given fill, and the evidence for choosing it. */
export function inkFor(hex) {
  const onWhite = contrast(hex, '#FFFFFF')
  const onBlack = contrast(hex, '#000000')
  return onBlack >= onWhite
    ? { ink: '#000000', ratio: onBlack, label: 'black' }
    : { ink: '#FFFFFF', ratio: onWhite, label: 'white' }
}

/** WCAG grade for a ratio at normal text size. */
export function grade(ratio) {
  if (ratio >= 7) return 'AAA'
  if (ratio >= 4.5) return 'AA'
  if (ratio >= 3) return 'AA Large'
  return 'Fail'
}

const isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)

/**
 * A font weight the documents may print: an integer from 100 to 900 in steps of
 * 100, as a number, or null. Weights are written raw into style attributes, <dd>
 * cells and <style> blocks, so anything else (a string carrying markup, 650, NaN)
 * is refused here rather than escaped at every use.
 */
export function safeWeight(w) {
  const n = Number(w)
  return Number.isInteger(n) && n >= 100 && n <= 900 && n % 100 === 0 ? n : null
}

/**
 * A font family name the documents may print: letters, digits, space, hyphen,
 * underscore and period, up to 80 characters; otherwise null. esc() leaves ' alone,
 * so a family containing one could break out of the quoted CSS value it sits in.
 */
export function safeFamily(f) {
  if (typeof f !== 'string') return null
  const t = f.trim()
  return /^[A-Za-z0-9 _.-]{1,80}$/.test(t) ? t : null
}

/**
 * Normalise whatever the design context holds into exactly what the document
 * needs. Saved designs come from many tool versions, so every field is treated
 * as untrusted: a half-written palette produces a shorter guide, never a broken
 * one, and never a page of "undefined".
 */
export function readDesign(design) {
  const palette = (design?.palette?.colors || [])
    .filter(isHex).map(c => c.toUpperCase())
  const base = isHex(design?.palette?.base) ? design.palette.base.toUpperCase() : palette[0] || null
  const heading = safeFamily(design?.fonts?.heading?.family) || 'Inter'
  const body = safeFamily(design?.fonts?.body?.family) || 'Inter'
  const ts = design?.typeScale || {}
  return {
    palette,
    base,
    heading,
    headingWeight: safeWeight(ts.headingWeight) ?? safeWeight(design?.fonts?.heading?.weight) ?? 700,
    body,
    bodyWeight: safeWeight(design?.fonts?.body?.weight) ?? 400,
    baseSize: Number(ts.base) > 0 ? Number(ts.base) : 16,
    ratio: Number(ts.ratio) > 1 ? Number(ts.ratio) : 1.25,
    lineHeight: Number(ts.lineHeight) > 0 ? Number(ts.lineHeight) : 1.5,
  }
}

const STEPS = [
  { name: 'Display', exp: 5 }, { name: 'Heading 1', exp: 4 }, { name: 'Heading 2', exp: 3 },
  { name: 'Heading 3', exp: 2 }, { name: 'Lead', exp: 1 }, { name: 'Body', exp: 0 },
  { name: 'Small', exp: -1 }, { name: 'Caption', exp: -2 },
]

/** The type ladder as data — reused by both the HTML and Markdown documents so
 *  the two can never describe different scales. */
export function typeLadder({ baseSize, ratio }) {
  return STEPS.map(s => ({
    ...s,
    px: Math.round(baseSize * Math.pow(ratio, s.exp) * 10) / 10,
  }))
}
