// One icon in every style it comes in: the specimen sheet at
// /create/icons/:name/styles.
//
// A pack draws its styles as name suffixes (ph:heart, ph:heart-bold, ph:heart-fill).
// STYLE_SETS lists those suffixes per pack, copied from the Regular and weight
// rules the Icon Library filters by (src/data/iconRegularRules.js and the
// weight rules in IconLibrary.jsx) so this page does not import the library.
// A test holds `regular` against REGULAR_RULES, so the two cannot drift apart.
//
// Nothing here knows which names exist. The page asks Iconify for every
// candidate (iconGroupGlyphs.js) and keeps the ones that answer.

import { canSeeIcon, isAnimatedPack } from '../data/iconPackTiers.js'
import { packCredit } from '../data/iconPackCredits.js'
import { parseIconRef } from '../data/iconGroups.js'

const s = (id, label, suffix, regular = false) => ({ id, label, suffix, regular })

export const STYLE_SETS = {
  ph: [s('regular', 'Regular', '', true), s('thin', 'Thin', '-thin'), s('light', 'Light', '-light'), s('bold', 'Bold', '-bold'), s('fill', 'Fill', '-fill'), s('duotone', 'Duotone', '-duotone')],
  heroicons: [s('outline', 'Outline', '', true), s('solid', 'Solid', '-solid')],
  tabler: [s('outline', 'Outline', '', true), s('filled', 'Filled', '-filled')],
  iconoir: [s('regular', 'Regular', '', true), s('solid', 'Solid', '-solid')],
  mdi: [s('filled', 'Filled', '', true), s('outline', 'Outline', '-outline')],
  'material-symbols': [
    s('filled', 'Filled', '', true), s('outline', 'Outline', '-outline'), s('rounded', 'Rounded', '-rounded'),
    s('sharp', 'Sharp', '-sharp'), s('outline-rounded', 'Outline rounded', '-outline-rounded'), s('outline-sharp', 'Outline sharp', '-outline-sharp'),
  ],
  // Solar has no bare name: its default listing is the bold pair.
  solar: [
    s('bold', 'Bold', '-bold', true), s('bold-duotone', 'Bold duotone', '-bold-duotone', true), s('linear', 'Linear', '-linear'),
    s('outline', 'Outline', '-outline'), s('broken', 'Broken', '-broken'), s('line-duotone', 'Line duotone', '-line-duotone'),
  ],
  fluent: [s('regular', 'Regular', '-24-regular', true), s('filled', 'Filled', '-24-filled')],
  bi: [s('regular', 'Regular', '', true), s('fill', 'Fill', '-fill')],
  pixelarticons: [s('regular', 'Regular', '', true), s('sharp', 'Sharp', '-sharp'), s('solid', 'Solid', '-solid')],
  iconamoon: [s('regular', 'Regular', '', true), s('thin', 'Thin', '-thin'), s('light', 'Light', '-light'), s('bold', 'Bold', '-bold'), s('fill', 'Fill', '-fill'), s('duotone', 'Duotone', '-duotone')],
  stash: [s('regular', 'Regular', '', true), s('light', 'Light', '-light'), s('solid', 'Solid', '-solid'), s('duotone', 'Duotone', '-duotone')],
  glyphs: [s('regular', 'Regular', '', true), s('bold', 'Bold', '-bold'), s('duo', 'Duo', '-duo'), s('outline', 'Outline', '-outline')],
  'lets-icons': [
    s('regular', 'Regular', '', true), s('light', 'Light', '-light'), s('fill', 'Fill', '-fill'),
    s('duotone', 'Duotone', '-duotone'), s('duotone-line', 'Duotone line', '-duotone-line'), s('fill-duotone', 'Fill duotone', '-fill-duotone'),
  ],
  mynaui: [s('regular', 'Regular', '', true), s('solid', 'Solid', '-solid')],
}

const REGULAR_ONLY = [s('regular', 'Regular', '', true)]
const stylesOf = (pack) => STYLE_SETS[pack] || REGULAR_ONLY

/** The pack's name for a label: the credit table's, else the prefix. */
export const packLabel = (pack) => packCredit(pack)?.name || pack

/**
 * Split a pack's icon name into its base and style. The longest matching
 * suffix wins (`-outline-rounded` before `-rounded`); a name matching none is
 * the pack's bare glyph.
 */
export function splitStyle(pack, name) {
  const styles = stylesOf(pack)
  let best = null
  for (const st of styles) {
    if (st.suffix && name.endsWith(st.suffix) && name.length > st.suffix.length && (!best || st.suffix.length > best.suffix.length)) best = st
  }
  if (best) return { base: name.slice(0, -best.suffix.length), style: best }
  // A pack with no bare name (Solar, Fluent) keeps the name as it came.
  const bare = styles.find((st) => !st.suffix)
  return { base: name, style: bare || styles[0] }
}

/**
 * Every ref that could be this icon in another style or pack, own pack first.
 * The pack the visitor started from lists all its styles; each other pack
 * with styles listed above is asked for the same base name. `tier` keeps out
 * what the viewer may not see.
 */
export function styleVariants(ref, { tier = 'anon' } = {}) {
  const { pack, name } = parseIconRef(ref)
  if (!pack || !name) return []
  const { base, style: own } = splitStyle(pack, name)
  const packs = [pack, ...Object.keys(STYLE_SETS).filter((p) => p !== pack)]
  const out = []
  for (const p of packs) {
    if (isAnimatedPack(p)) continue
    for (const st of stylesOf(p)) {
      const n = `${base}${st.suffix}`
      if (!canSeeIcon(p, n, tier)) continue
      out.push({
        ref: `${p}:${n}`,
        pack: p,
        name: n,
        style: st.id,
        styleLabel: st.label,
        packLabel: packLabel(p),
        current: p === pack && st.id === own.id,
      })
    }
  }
  return out
}

/** The glyph request plan for loadGroupGlyphs: Map(pack -> names). */
export function variantPlan(variants) {
  const plan = new Map()
  for (const v of variants) {
    if (!plan.has(v.pack)) plan.set(v.pack, [])
    plan.get(v.pack).push(v.name)
  }
  return plan
}

/** `ref` as the one path segment of /create/icons/:name/styles. */
export const specimenPath = (ref) => `/create/icons/${encodeURIComponent(ref)}/styles`

const escapeXml = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const INK = '#1a1a1a'
const DIM = '#5c5c5c'
const GROUND = '#fafaf9'
const HAIR = '#dcdcd8'
const CELL_W = 176
const CELL_H = 148
const PAD = 24
const GLYPH = 64
const HEAD = 72
const LINE = 18

/**
 * One SVG laying out every variant with its pack and style, then a credit
 * line per pack. `items` is [{ glyph, packLabel, styleLabel, name }] with the
 * glyph as { body, width, height }; `credits` is [string]. Pure string work,
 * so the file and its PNG come from the same markup.
 */
export function specimenSheetSvg(items, { title = '', credits = [], columns = 4, color = INK } = {}) {
  const list = items || []
  const cols = Math.max(1, Math.min(columns, list.length || 1))
  const rows = Math.max(1, Math.ceil(list.length / cols))
  const width = PAD * 2 + cols * CELL_W
  const foot = credits.length ? 16 + credits.length * LINE : 0
  const height = PAD + HEAD + rows * CELL_H + foot + PAD
  const cells = list.map((it, i) => {
    const x = PAD + (i % cols) * CELL_W
    const y = PAD + HEAD + Math.floor(i / cols) * CELL_H
    const w = it.glyph?.width || 24
    const h = it.glyph?.height || 24
    const body = String(it.glyph?.body || '').replace(/currentColor/g, color)
    return [
      `<g transform="translate(${x} ${y})">`,
      `<rect x="4" y="4" width="${CELL_W - 8}" height="${CELL_H - 8}" rx="12" fill="none" stroke="${HAIR}"/>`,
      `<svg x="${(CELL_W - GLYPH) / 2}" y="20" width="${GLYPH}" height="${GLYPH}" viewBox="0 0 ${w} ${h}">${body}</svg>`,
      `<text x="${CELL_W / 2}" y="118" text-anchor="middle" font-size="13" font-weight="600" fill="${INK}">${escapeXml(it.styleLabel)}</text>`,
      `<text x="${CELL_W / 2}" y="134" text-anchor="middle" font-size="12" fill="${DIM}">${escapeXml(it.packLabel)}</text>`,
      '</g>',
    ].join('')
  })
  const creditY = PAD + HEAD + rows * CELL_H + 16
  const creditLines = credits.map((c, i) => `<text x="${PAD}" y="${creditY + i * LINE}" font-size="12" fill="${DIM}">${escapeXml(c)}</text>`)
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif">`,
    `<rect width="${width}" height="${height}" fill="${GROUND}"/>`,
    `<text x="${PAD}" y="${PAD + 28}" font-size="24" font-weight="600" fill="${INK}">${escapeXml(title)}</text>`,
    `<text x="${PAD}" y="${PAD + 52}" font-size="13" fill="${DIM}">${list.length} ${list.length === 1 ? 'variant' : 'variants'}</text>`,
    ...cells,
    ...creditLines,
    '</svg>',
  ].join('')
}

/** `<base>-styles.svg` or `.png`, cleaned the way the other icon downloads are. */
export function sheetFileName(ref, ext) {
  const { name } = parseIconRef(ref)
  return `${(splitStyle(parseIconRef(ref).pack, name).base || 'icon').replace(/[^\w.-]+/g, '-')}-styles.${ext}`
}
