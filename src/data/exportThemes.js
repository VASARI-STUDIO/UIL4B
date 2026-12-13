// The export themes and which of their downloads a free account may have. Data only: the server (api/_lib/exportThemeRoute.js)
// and the client read the same table, so a button and the route that backs it cannot disagree. The theme code itself is
// server-only and is never imported from here.

export const EXPORT_THEMES = Object.freeze([
  Object.freeze({ id: '45-uil4b', name: 'Toolbook', brand: 'UI L4B', shape: '16:9', tier: 'pro', rows: Object.freeze(['slides']), pages: Object.freeze(['16x9', 'a4-portrait']), v2: true }),
  Object.freeze({ id: '38-foundry', name: 'Foundry', brand: 'Quarterday', shape: '16:9', tier: 'pro', rows: Object.freeze(['slides']), pages: Object.freeze(['16x9', 'a4-portrait']), v2: true }),
  Object.freeze({ id: '42-fieldwork', name: 'Fieldwork', brand: 'Fernhook', shape: '16:9', tier: 'pro', rows: Object.freeze(['slides']), pages: Object.freeze(['16x9', 'a4-portrait']), v2: true }),
  Object.freeze({ id: '43-daybook', name: 'Daybook', brand: 'Cold Prove', shape: '16:9', tier: 'pro', rows: Object.freeze(['slides']), pages: Object.freeze(['16x9', 'a4-portrait']), v2: true }),
])

/** The themes the picker offers: every theme but the hidden ones (retired, or not ready for a project's own brand). */
export const OFFERED_THEMES = Object.freeze(EXPORT_THEMES.filter((t) => !t.hidden))

/** True for a theme drawn by the guideline kits (api/_lib/exportThemes/v2). */
export const isV2ExportTheme = (theme) => EXPORT_THEMES.some((t) => t.id === theme && t.v2 === true)

/**
 * The one guideline kit a plan that is not Pro may download: its whole book, with the credit on every page. null while no kit is free.
 * Every rule about the free kit keys on this id alone, never on a kit's page ids or page counts.
 */
export const FREE_KIT = '45-uil4b'

/** True when a plan that is not Pro gets the book of the row for nothing: the guidelines of the free kit (`freeKit`, FREE_KIT by default). */
export const hasFreeEdition = (theme, row, freeKit = FREE_KIT) => row === 'slides' && typeof freeKit === 'string' && theme === freeKit && isV2ExportTheme(theme)
export const THEME_ROW_FORMATS = Object.freeze({ slides: Object.freeze(['pdf', 'html']) })

// The page sizes a request may ask for (the optional `page` field), in CSS pixels. A theme offers the ones it can draw in `pages` on its
// table entry (the server checks that list before it loads the theme) and in `meta.pages`, which the engine reads; a unit test holds the two
// together. A request with no `page` gets the theme's own size.
export const EXPORT_PAGES = Object.freeze({
  '16x9': Object.freeze({ w: 1280, h: 720 }),
  'a4-portrait': Object.freeze({ w: 794, h: 1123 }),
  'a4-landscape': Object.freeze({ w: 1123, h: 794 }),
})

export const isExportPage = (page) => typeof page === 'string' && Object.hasOwn(EXPORT_PAGES, page)

/** True when the theme can draw the page size. A theme with no `pages` list offers none. */
export function themeHasPage(theme, page) {
  const t = EXPORT_THEMES.find((x) => x.id === theme)
  return Boolean(t) && isExportPage(page) && Array.isArray(t.pages) && t.pages.includes(page)
}

export const isExportTheme = (theme) => typeof theme === 'string' && EXPORT_THEMES.some((t) => t.id === theme)
export const isThemeRowFormat = (row, format) => typeof row === 'string' && typeof format === 'string'
  && Object.hasOwn(THEME_ROW_FORMATS, row) && THEME_ROW_FORMATS[row].includes(format)

/**
 * True when a table entry has the row. An entry with a `rows` list has exactly those rows. An entry without one has every row except the
 * opt-in ones, and gets an opt-in row by naming it in `extraRows` (so opting in never means restating the rows it already has).
 */
export const entryHasRow = (t, row) => t.rows.includes(row)

/** True when the theme has the row. */
export function themeHasRow(theme, row) {
  const t = EXPORT_THEMES.find((x) => x.id === theme)
  return Boolean(t) && Object.hasOwn(THEME_ROW_FORMATS, row) && entryHasRow(t, row)
}

/** True when downloading the row in the theme needs Pro. Anything that is not a known row and theme, or a row the theme lacks, counts as Pro. */
export function isThemeExportPro(row, theme) {
  if (!themeHasRow(theme, row)) return true
  return true
}
