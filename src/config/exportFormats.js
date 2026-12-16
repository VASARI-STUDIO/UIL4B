// The files produced by the four kits. Theme metadata is canonical in data/exportThemes.js.
import { EXPORT_THEMES } from '../data/exportThemes.js'
export { EXPORT_THEMES } from '../data/exportThemes.js'

// `pro: true` on the guideline files is the plan-wide default (isGroupPro, freeFormats, proOnlyFormats and the plan tables read it).
// The one free kit is the exception, decided per kit by FREE_KIT in data/exportThemes.js; do not read this flag to lock a single kit.
export const EXPORT_FORMATS = Object.freeze([
  Object.freeze({ id: 'guidelines', name: 'Brand guidelines (presentation)', desc: 'A 16:9 landscape deck: cover, numbered sections, named swatches, alphabet grids, and your own logo on every brand ground with its clear-space rule. Opens ready to save as PDF.', live: true, pro: true, logo: true, group: 'guidelines', option: 'PDF', action: 'Export guidelines' }),
  Object.freeze({ id: 'guidelines-html', name: 'Brand guidelines (offline HTML)', desc: 'The same deck as one HTML file. Opens offline in any browser.', live: true, pro: true, logo: true, variantOf: 'guidelines', group: 'guidelines', option: 'HTML', action: 'Export HTML' }),
  Object.freeze({ id: 'guidelines-png', name: 'Brand guidelines (PNG pages)', desc: 'The same deck as 2x page images in one zip, one PNG per page.', live: true, pro: true, logo: true, variantOf: 'guidelines', group: 'guidelines', option: 'PNG', action: 'Export PNG pages' }),
])
export const EXPORT_GROUPS = Object.freeze([Object.freeze({ id: 'guidelines', name: 'Brand guidelines', desc: 'Your logo, colour and type as a kit.' })])

// The built formats of one row, in the order the switch shows them.
export const groupFormats = (groupId) => EXPORT_FORMATS.filter((f) => f.live && f.group === groupId)

// A row is Pro when every file in it is.
export const isGroupPro = (groupId) => {
  const formats = groupFormats(groupId)
  return formats.length > 0 && formats.every((f) => f.pro)
}

// The one quiet line for formats that are not built: "An asset bundle is on the way."
// Empty when nothing is unbuilt, so the line disappears instead of lying.
export const comingLine = () => {
  const names = unbuiltFormats().map((f) => f.coming).filter(Boolean)
  if (!names.length) return ''
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]
  return `${list.charAt(0).toUpperCase()}${list.slice(1)} ${names.length > 1 ? 'are' : 'is'} on the way.`
}

// A file drawn in an export theme (`themed: true`) is offered by the panel only
// when the chosen theme has that page, and is sold by the themes line, not as a
// format of its own. The plan and pricing lists below leave it out.
const planFormats = () => EXPORT_FORMATS.filter((f) => !f.themed)

// Built, and available without paying.
export const freeFormats = () => planFormats().filter((f) => f.live && !f.pro)

// Free formats that carry the small "Made with UI L4B" line. The contrast pairs
// files have no place for one (`credit: false`).
export const creditedFormats = () => freeFormats().filter((f) => f.credit !== false)
export const styleGuideFormats = () => freeFormats().filter((f) => !f.kit)

// Built, and gated. Everything a Pro subscription actually adds to the export
// offer — if this is ever empty, Pro sells nothing on export and the pricing
// page must stop saying it does.
export const proOnlyFormats = () => documentFormats().filter((f) => f.live && f.pro)
export const documentFormats = () => planFormats().filter((f) => !f.variantOf)

// Built, on either plan.
export const liveFormats = () => documentFormats().filter((f) => f.live)

// NOT built, for anybody. These are the ones a pricing page is tempted to sell
// and must not.
export const unbuiltFormats = () => EXPORT_FORMATS.filter((f) => !f.live)

// The invariant the whole arrangement rests on. Exported so a unit test can run
// it against the real array rather than re-describing it.
export function assertFormatsCoherent(formats = EXPORT_FORMATS) {
  const paidButUnbuilt = formats.filter((f) => f.pro && !f.live)
  if (paidButUnbuilt.length) {
    throw new Error(
      `export formats mark ${paidButUnbuilt.map((f) => f.id).join(', ')} as Pro without being live — that is a paid promise of a file the product cannot make`,
    )
  }
  const ids = formats.map((f) => f.id)
  if (new Set(ids).size !== ids.length) throw new Error('duplicate export format id')
  const stray = formats.filter((f) => f.variantOf && !formats.some((x) => x.id === f.variantOf && x.live && x.group === f.group))
  if (stray.length) throw new Error(`export formats ${stray.map((f) => f.id).join(', ')} name a variantOf that is not a live format in their row`)
  return true
}

// The panel lists rows, not formats, so a built format with no row is a file
// nobody can reach, and a row with no built format is an empty radio. Kept
// apart from assertFormatsCoherent so that function still accepts any array.
export function assertGroupsCoherent(formats = EXPORT_FORMATS, groups = EXPORT_GROUPS) {
  const known = new Set(groups.map((g) => g.id))
  const orphans = formats.filter((f) => f.live && !known.has(f.group))
  if (orphans.length) {
    throw new Error(`export formats ${orphans.map((f) => f.id).join(', ')} are built but belong to no panel row`)
  }
  const empty = groups.filter((g) => !formats.some((f) => f.live && f.group === g.id))
  if (empty.length) throw new Error(`panel rows ${empty.map((g) => g.id).join(', ')} have no built format`)
  const unnamed = formats.filter((f) => f.live && formats.filter((x) => x.live && x.group === f.group).length > 1 && !f.option)
  if (unnamed.length) throw new Error(`export formats ${unnamed.map((f) => f.id).join(', ')} share a row but have no switch label`)
  return true
}
export const EXPORT_THEME_SHAPES = Object.freeze(['16:9', 'A4'])
export const EXPORT_THEME_EXPORTS = Object.freeze([
  Object.freeze({ id: 'brand-guidelines', name: 'Brand guidelines', short: 'guidelines', proOnly: false }),
])
export const SHOWCASE_THEMES = EXPORT_THEMES
export const themeMakes = (theme, exportId) => Boolean(theme) && exportId === 'brand-guidelines'
export const freeThemes = () => EXPORT_THEMES.filter((t) => t.tier === 'free')
export const proThemes = () => EXPORT_THEMES.filter((t) => t.tier === 'pro')
export const themeById = (id) => EXPORT_THEMES.find((t) => t.id === id) || null
export const isThemeExportPro = (themeId, exportId) => {
  if (!themeById(themeId) || exportId !== 'brand-guidelines') throw new Error(`unknown export theme or export: ${themeId} / ${exportId}`)
  return true
}
export const themeExports = (themeId) => EXPORT_THEME_EXPORTS.map((e) => ({ ...e, pro: isThemeExportPro(themeId, e.id) }))
export function assertThemesCoherent(themes = EXPORT_THEMES, exportsList = EXPORT_THEME_EXPORTS) {
  const ids = themes.map((t) => t.id)
  if (new Set(ids).size !== ids.length) throw new Error('duplicate export theme id')
  const names = themes.map((t) => t.name)
  if (new Set(names).size !== names.length) throw new Error('duplicate export theme name')
  const badTier = themes.filter((t) => t.tier !== 'free' && t.tier !== 'pro')
  if (badTier.length) throw new Error(`export themes ${badTier.map((t) => t.id).join(', ')} have no tier`)
  const badShape = themes.filter((t) => !EXPORT_THEME_SHAPES.includes(t.shape))
  if (badShape.length) throw new Error(`export themes ${badShape.map((t) => t.id).join(', ')} have an unknown page shape`)
  const unbranded = themes.filter((t) => !t.name || !t.brand)
  if (unbranded.length) throw new Error(`export themes ${unbranded.map((t) => t.id).join(', ')} lack a name or sample brand`)
  const exportIds = exportsList.map((e) => e.id)
  if (new Set(exportIds).size !== exportIds.length) throw new Error('duplicate export theme export id')
  const badMakes = themes.filter((t) => t.makes && (!t.makes.length || t.makes.some((id) => !exportIds.includes(id))))
  if (badMakes.length) throw new Error(`export themes ${badMakes.map((t) => t.id).join(', ')} make an unknown export, or none`)
  // A free theme exists to give away an export; with every export it makes proOnly it would be a free label on a closed door.
  const closed = themes.filter((t) => t.tier === 'free' && exportsList.every((e) => e.proOnly || !themeMakes(t, e.id)))
  if (closed.length) throw new Error(`export themes ${closed.map((t) => t.id).join(', ')} are marked free but every export they make needs Pro`)
  // `freeExports` gives away a Pro theme's export: it must be one the theme makes and that is not Pro everywhere.
  const badGift = themes.filter((t) => t.freeExports && (t.tier !== 'pro' || !t.freeExports.length
    || t.freeExports.some((id) => !themeMakes(t, id) || !exportsList.some((e) => e.id === id && !e.proOnly))))
  if (badGift.length) throw new Error(`export themes ${badGift.map((t) => t.id).join(', ')} give away an export they cannot`)
  if (!themes.some((t) => t.tier === 'pro')) throw new Error('no Pro export theme: Pro would add no theme')
  return true
}
