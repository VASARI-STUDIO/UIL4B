// Contrast pairs: every text/ground pair the palette can make, as a CSV and a JSON file.
//
// Ratios come from the one `contrast` function the books use (2 decimals, rounded
// before the grade is read), so a pair here has the same ratio and the same result
// as the same pair in the design system book. Nothing is estimated.
//
// ROWS. Each palette colour is a foreground; the grounds are every other palette
// colour plus white and black (paper and ink), so n colours give n * (n - 1) + 2n
// rows. A colour is never paired with a ground of the same hex.
//
// SEMANTIC ROWS. After those come the semantic roles' own pairs, 20 per mode (4 roles x 5
// pairs) in light and then dark, 40 in all, read from semanticPairs() so they carry the
// numbers of the Semantic Colour page's table. They fill the `mode`, `role` and `pair`
// columns, which are empty on a palette row. A semantic ratio is cut down to two decimals
// rather than rounded, so a pair that misses 4.5 by a hair is never printed as 4.50.
//
// FLAGS (WCAG 2.2): aa_text 4.5, aaa_text 7, aa_large_ui 3 (large text, and UI
// components and graphics), aaa_large_text 4.5.
//
// Pure functions over a plain design object.

import { contrast } from './styleGuideExport.js'
import { readBook } from './bookModel.js'
import { paletteRole } from './systemRoles.js'
import { semanticPairs } from './semanticRoleModel.js'

const HEADER = ['foreground', 'foreground_hex', 'background', 'background_hex', 'ratio', 'aa_text', 'aaa_text', 'aa_large_ui', 'aaa_large_text', 'mode', 'role', 'pair']
const PAPER = { name: 'white', hex: '#ffffff' }
const INK = { name: 'black', hex: '#000000' }

/** The WCAG results for a ratio, as booleans. */
export function wcagFlags(ratio) {
  return { aa_text: ratio >= 4.5, aaa_text: ratio >= 7, aa_large_ui: ratio >= 3, aaa_large_text: ratio >= 4.5 }
}

// The state token each side of a semantic pair is exported as (utils/designTokens.js), and `--card` for the page.
const SEMANTIC_SIDES = {
  'text-page': ['text', null],
  'text-wash': ['text', 'wash'],
  'icon-page': ['border', null],
  'label-fill': ['on', ''],
  'focus-ring': ['focus', null],
}

/**
 * The semantic pairs, light then dark, as { foreground, background, ratio, ...flags, mode, role, pair }.
 * A side is { name, hex } where name is the CSS custom property of the state token (the page is `--card`).
 */
export function semanticContrastRows(design) {
  const rows = []
  for (const mode of ['light', 'dark']) {
    for (const r of semanticPairs(design, mode)) {
      for (const p of r.pairs) {
        const [fg, bg] = SEMANTIC_SIDES[p.id]
        const ratio = Math.floor(p.ratio * 100 + 1e-9) / 100
        rows.push({
          foreground: { name: `--color-${r.role}-${fg}`, hex: p.fg.toLowerCase() },
          background: { name: bg === null ? '--card' : bg === '' ? `--color-${r.role}` : `--color-${r.role}-${bg}`, hex: p.bg.toLowerCase() },
          ratio,
          ...wcagFlags(ratio),
          mode,
          role: r.role,
          pair: p.id,
        })
      }
    }
  }
  return rows
}

/**
 * Every pair, as { foreground, background, ratio, ...flags } where each side is
 * { name, hex } (name is the CSS custom property, or white / black). The semantic
 * pairs follow the palette's, each also carrying mode, role and pair.
 */
export function contrastPairs(design) {
  const colours = readBook(design).palette.map((hex, i) => ({ name: `--color-${paletteRole(i)}`, hex: hex.toLowerCase() }))
  const grounds = [...colours, PAPER, INK]
  const rows = []
  for (const fg of colours) {
    for (const bg of grounds) {
      if (fg.hex === bg.hex) continue
      const ratio = contrast(fg.hex.toUpperCase(), bg.hex.toUpperCase())
      rows.push({ foreground: fg, background: bg, ratio, ...wcagFlags(ratio) })
    }
  }
  return [...rows, ...semanticContrastRows(design)]
}

const pf = (v) => (v ? 'pass' : 'fail')
const csvCell = (v) => (/[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))

/** The pairs as CSV: a header row, then one row per pair. Ratios have two decimals. */
export function buildContrastPairsCsv(design) {
  const lines = [HEADER.join(',')]
  for (const p of contrastPairs(design)) {
    lines.push([
      p.foreground.name, p.foreground.hex, p.background.name, p.background.hex, p.ratio.toFixed(2),
      pf(p.aa_text), pf(p.aaa_text), pf(p.aa_large_ui), pf(p.aaa_large_text),
      p.mode ?? '', p.role ?? '', p.pair ?? '',
    ].map(csvCell).join(','))
  }
  return `${lines.join('\n')}\n`
}

/** The same pairs as JSON: ratio as a number (rounded to 2 decimals), flags as booleans. A semantic pair also has mode, role and pair. */
export function buildContrastPairsJson(design, { projectName = 'Design System' } = {}) {
  const pairs = contrastPairs(design).map((p) => ({
    foreground: p.foreground,
    background: p.background,
    ratio: p.ratio,
    aa_text: p.aa_text,
    aaa_text: p.aaa_text,
    aa_large_ui: p.aa_large_ui,
    aaa_large_text: p.aaa_large_text,
    ...(p.mode ? { mode: p.mode, role: p.role, pair: p.pair } : {}),
  }))
  const doc = {
    description: `${String(projectName ?? '')}: contrast pairs. aa_text is 4.5:1, aaa_text 7:1, aa_large_ui 3:1 (large text and UI components), aaa_large_text 4.5:1. Pairs with a mode are the semantic roles in light and dark.`,
    pairs,
  }
  return `${JSON.stringify(doc, null, 2)}\n`
}
