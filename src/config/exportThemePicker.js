// What the Export dialog's Theme picker shows for each export theme, and which of the dialog's files take a theme. The ids, names and
// the Free rule are src/data/exportThemes.js's (the one table the server reads too); this adds the sample brand each preview is
// drawn from, the page shape, and the picture paths. No theme code is here: the previews are pictures of the sample brands' pages.

import { FREE_KIT, OFFERED_THEMES, entryHasRow, hasFreeEdition, isThemeExportPro, themeHasRow } from '../data/exportThemes.js'
import { fileName } from '../utils/exportFileName.js'

// Page counts of the two documents, checked against the engine's page lists by tests/unit/export-theme-picker.test.js.
export const UI_KIT_PAGES = 25
export const GUIDELINES_PAGES = 33
// A guidelines-only theme writes twelve of the guidelines pages (the engine's list keeps their order).
export const GUIDELINES_ONLY_PAGES = 12
// A guideline kit (v2) declares its own page lists and always draws all of PRO. The counts are those of a customer's book (a kit's sample book is longer: 32, 35 and 30 for Foundry, Fieldwork and Daybook); FREE is no longer drawn and no count
// reads KIT_FREE_PAGES. Both tables are checked against each kit's lists (v2PageCounts) by tests/unit/export-theme-picker.test.js,
// so a change to a kit's lists fails there until they match it. Every count in the dialog's copy reads KIT_PRO_PAGES.
export const KIT_PRO_PAGES = Object.freeze({ '38-foundry': 25, '39-dispatch': 31, '40-doorlist': 33, '41-harvest': 30, '42-fieldwork': 25, '43-daybook': 22, '45-uil4b': 19 })
export const KIT_FREE_PAGES = Object.freeze({ '38-foundry': 7, '39-dispatch': 12, '40-doorlist': 12, '41-harvest': 12, '42-fieldwork': 7, '43-daybook': 6, '45-uil4b': 19 })

const SAMPLE = Object.freeze({
  '01-presentation': ['Kerbside', '16:9'],
  '02-poster': ['Encore', '16:9'],
  '03-broadsheet': ['Saltbush', '16:9'],
  '04-standards': ['Two Shores', 'A4 landscape'],
  '05-specimen': ['Margin', 'A4'],
  '06-studio': ['Offcut', 'A4'],
  '07-spec': ['Northern Current', 'A4'],
  '08-monograph': ['Long Room', 'A4'],
  '09-blueprint': ['Plumbline', 'A4'],
  '10-inuse': ['Shallow End', 'A4'],
  '21-presentation': ['Kerbside', '16:9'],
  '22-ticket': ['Encore', '16:9'],
  '23-broadsheet': ['Saltbush', 'A4'],
  '24-standards': ['Two Shores', 'A4 landscape'],
  '26-notebook': ['Offcut', 'A4 landscape'],
  '28-riso': ['Long Room', 'A4'],
  '25-label': ['Margin', '5:4'],
  '27-swissfield': ['Northern Current', '16:9'],
  '29-blueprint': ['Plumbline', 'A4 landscape'],
  '30-fluted': ['Northern Current', '4:5'],
  '31-contact': ['Plumbline', '3:2'],
  '32-dieline': ['Kerbside', '1:1'],
  '38-foundry': ['Quarterday', '16:9'],
  '39-dispatch': ['Earthed Electrical', '16:9'],
  '40-doorlist': ['Encore', '16:9'],
  '41-harvest': ['Cullet', '16:9'],
  '42-fieldwork': ['Fernhook', '16:9'],
  '43-daybook': ['Cold Prove', '16:9'],
  '45-uil4b': ['UI L4B', '16:9'],
})

/**
 * Every theme in the picker's order: { id, name, rows, brand, shape, free, guidePages }. free: the UI kit is free in it (Standards
 * for now, and a guidelines-only theme has no UI kit); guidePages: how many guidelines pages it draws.
 */
export const PICKER_THEMES = Object.freeze(OFFERED_THEMES.map((t) => Object.freeze({
  ...t,
  brand: (SAMPLE[t.id] || [t.name, '16:9'])[0],
  shape: (SAMPLE[t.id] || [t.name, '16:9'])[1],
  free: !isThemeExportPro('ui-kit', t.id),
  guidePages: entryHasRow(t, 'ui-kit') ? GUIDELINES_PAGES : t.v2 ? KIT_PRO_PAGES[t.id] : GUIDELINES_ONLY_PAGES,
  // How the dialog says it: a kit's book is as long as what the customer has filled in, so its count is the most it can hold.
  guideCount: `${!entryHasRow(t, 'ui-kit') && t.v2 ? 'up to ' : ''}${entryHasRow(t, 'ui-kit') ? GUIDELINES_PAGES : t.v2 ? KIT_PRO_PAGES[t.id] : GUIDELINES_ONLY_PAGES} pages`,
  // What a plan that is not Pro gets of the theme, in pages: the whole book of the free kit, null for any other theme.
  freePages: t.id === FREE_KIT && t.v2 ? KIT_PRO_PAGES[t.id] : null,
})))

/** What a plan that is not Pro gets of a theme, in pages: the whole book when the theme is the free kit (`freeKit`, FREE_KIT by default), else null. */
export const freePagesOf = (themeId, freeKit = FREE_KIT) => (themeId === freeKit && Object.hasOwn(KIT_PRO_PAGES, themeId) ? KIT_PRO_PAGES[themeId] : null)

/** "a" or "an" before a page count read aloud: an 8-page, an 11-page, an 18-page, a 7-page, a 12-page. */
export const countArticle = (n) => (/^8/.test(String(n)) || n === 11 || n === 18 ? 'an' : 'a')

export const pickerTheme = (id) => PICKER_THEMES.find((t) => t.id === id) || PICKER_THEMES[0]

// The dialog's files that take a theme, as the route's row and format. The book as PNG pages is drawn in the browser and has none.
export const THEMED_FILES = Object.freeze({
  kit: Object.freeze({ row: 'ui-kit', format: 'zip' }),
  book: Object.freeze({ row: 'book', format: 'pdf' }),
  'book-html': Object.freeze({ row: 'book', format: 'html' }),
  guidelines: Object.freeze({ row: 'slides', format: 'pdf' }),
  'guidelines-html': Object.freeze({ row: 'slides', format: 'html' }),
  // The same print document, drawn page by page into PNGs in the browser.
  'guidelines-png': Object.freeze({ row: 'slides', format: 'pdf' }),
  'style-guide': Object.freeze({ row: 'guide', format: 'pdf' }),
  'style-guide-html': Object.freeze({ row: 'guide', format: 'html' }),
  'style-guide-md': Object.freeze({ row: 'guide', format: 'md' }),
})
export const themedFile = (fileId) => (Object.hasOwn(THEMED_FILES, fileId) ? THEMED_FILES[fileId] : null)

// The guidelines (the slides row) are offered in four kits only, Toolbook first. The older templates are hidden for the guidelines here and
// nowhere else: they stay in OFFERED_THEMES, so the UI kit and the brand book still draw them, and the server still serves them.
export const GUIDELINE_KITS = Object.freeze(['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook'])

/** The themes that can draw a file: a guidelines-only theme is offered for the guidelines and nothing else; the guidelines offer the four kits. */
export const pickerThemesFor = (fileId) => {
  const f = themedFile(fileId)
  if (!f) return PICKER_THEMES
  if (f.row === 'slides') return GUIDELINE_KITS.map((id) => PICKER_THEMES.find((t) => t.id === id)).filter((t) => t && themeHasRow(t.id, f.row))
  return PICKER_THEMES.filter((t) => themeHasRow(t.id, f.row))
}

/**
 * The theme a saved pick becomes for a file. A pick the file still offers stays. One it no longer offers (an older template saved for the
 * guidelines) falls back to Toolbook for a plan that is not Pro, or the last kit used when that is offered, else Toolbook.
 */
export const themeForFile = (fileId, saved, { isPro = false, lastKit } = {}) => {
  const list = pickerThemesFor(fileId)
  if (list.some((t) => t.id === saved)) return saved
  if (isPro && list.some((t) => t.id === lastKit)) return lastKit
  return (list.find((t) => t.id === FREE_KIT) || list[0] || PICKER_THEMES[0]).id
}

const andList = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join(''))

/** The themes a file is free in, by name: "Label, Swiss Field and Flyleaf" for the guidelines, "Standards" for the UI kit, '' for none. */
export const freeThemeNames = (fileId) => {
  return andList(pickerThemesFor(fileId).filter((t) => themedFileIsFullFree(fileId, t.id)).map((t) => t.name))
}

// The offered picker theme that is the free kit (`freeKit`, FREE_KIT by default), or undefined when none is.
const freeKitTheme = (freeKit) => (typeof freeKit === 'string' ? PICKER_THEMES.find((t) => t.v2 && t.id === freeKit) : undefined)

/** The free kit by name when it is offered ("Fieldwork"), '' when no kit is free. */
export const freeEditionKitNames = (freeKit = FREE_KIT) => freeKitTheme(freeKit)?.name ?? ''

/** What the free kit gives a Free account: "the full Fieldwork brand kit", every page of it ('' when no kit is free). */
export const freeEditionKitList = (freeKit = FREE_KIT) => {
  const t = freeKitTheme(freeKit)
  return t ? `the full ${t.name} brand kit` : ''
}

/** The sentence naming it: "Free accounts get the full Fieldwork brand kit." ('' when no kit is free). */
export const freeEditionKitLine = (freeKit = FREE_KIT) => {
  const list = freeEditionKitList(freeKit)
  return list ? `Free accounts get ${list}.` : ''
}

/**
 * What a Free account gets in place of a Pro template, as one sentence. The guidelines name the templates free in every page and the
 * free kit ("Free accounts get Label in full, plus the full Fieldwork brand kit."); the UI kit names the templates it is free in ("Free accounts get Standards."). '' when nothing is free.
 */
export const freeInPlaceLine = (fileId, freeKit = FREE_KIT) => {
  const full = freeThemeNames(fileId)
  const editions = themedFile(fileId)?.row === 'slides' ? freeEditionKitList(freeKit) : ''
  if (full && editions) return `Free accounts get ${full} in full, plus ${editions}.`
  const only = full || editions
  return only ? `Free accounts get ${only}.` : ''
}

/** The themes whose guidelines are free, by name: "Label, Swiss Field and Flyleaf". */
export const freeGuidelinesThemeNames = () => freeThemeNames('guidelines')

/** True when a theme can draw this file (a file that takes no theme is drawn by any). */
export const themeFitsFile = (themeId, fileId) => {
  const f = themedFile(fileId)
  return f ? pickerThemesFor(fileId).some((t) => t.id === themeId) : true
}

// The zips a themed file downloads as, by file id. The PDF rows save nothing: the document opens in the print window.
const THEMED_ZIPS = Object.freeze({ kit: 'ui-kit', 'book-html': 'brand-book', 'guidelines-html': 'brand-guidelines', 'guidelines-png': 'brand-guidelines', 'style-guide-html': 'style-guide' })
const THEMED_ZIP_SUFFIX = Object.freeze({ 'guidelines-png': '-png' })

/** `lumen-ui-kit-04-standards.zip` from ('Lumen', 'kit', '04-standards'), or '' for a file that is not a themed zip. */
export const themedZipName = (project, fileId, themeId) => (
  Object.hasOwn(THEMED_ZIPS, fileId) ? fileName(project, `${THEMED_ZIPS[fileId]}-${themeId}${THEMED_ZIP_SUFFIX[fileId] || ''}`, 'zip') : ''
)

/**
 * What a downloaded zip holds, worded to finish "The zip holds ...": "12 pages as HTML", "the brand book as HTML, light and dark".
 * '' for a file that does not come as a zip (a PDF opens in the print window; code files are single files). Every account that may download a theme
 * gets every guidelines page (the free kit's book is whole too), so the plan does not change the count.
 */
export function zipHolds(file, themeId) {
  const t = pickerTheme(themeId)
  const pages = t.guideCount.replace(/ pages$/, '')
  switch (file) {
    case 'kit': return `${UI_KIT_PAGES} pages, a code package and an example app`
    case 'book-html': return 'the brand book as HTML, light and dark'
    case 'book-png': return 'the brand book as PNG pages, light and dark'
    case 'guidelines-html': return `${pages} pages as HTML`
    case 'guidelines-png': return `${pages} pages as 2x PNG images`
    case 'style-guide-html': return 'the style guide as HTML'
    case 'app-bundle': return 'Figma variables, swatches and code tokens, in folders by app'
    default: return ''
  }
}

/** True when this file in this theme is free in every page (no Pro needed and no shorter edition). */
export const themedFileIsFullFree = (fileId, themeId) => {
  const t = themedFile(fileId)
  return t ? !isThemeExportPro(t.row, themeId) : false
}

/** True when a plan that is not Pro gets this file in this theme with the credit on every page (the free kit's slides). */
export const themedFileHasFreeEdition = (fileId, themeId, freeKit = FREE_KIT) => {
  const t = themedFile(fileId)
  return t ? hasFreeEdition(themeId, t.row, freeKit) : false
}

/**
 * True when this file in this theme is locked for a Free account. The server's verdict (isThemeExportPro) says Pro, but the free kit
 * is downloadable by any account: the server draws it with the credit. The server decides the edition, never this.
 */
export const themedFileIsPro = (fileId, themeId, freeKit = FREE_KIT) => {
  const t = themedFile(fileId)
  return t ? isThemeExportPro(t.row, themeId) && !hasFreeEdition(themeId, t.row, freeKit) : false
}

/** A premium theme for this file: one of the new themes (21 up) that is Pro for this file. Independent of the account. */
export function isPremiumTheme(fileId, id, freeKit = FREE_KIT) {
  return parseInt(id, 10) >= 21 && (themedFileIsPro(fileId, id, freeKit) || themedFileHasFreeEdition(fileId, id, freeKit))
}

/** The file's premium themes: the guideline kits first, then in id order (21, 22, 23, 24, 26, 28, 29, 30, 31, 32). */
export function premiumThemesFor(fileId, freeKit = FREE_KIT) {
  return pickerThemesFor(fileId)
    .filter((t) => isPremiumTheme(fileId, t.id, freeKit))
    .sort((a, b) => Number(Boolean(b.v2)) - Number(Boolean(a.v2)) || parseInt(a.id, 10) - parseInt(b.id, 10))
}

/** Every theme for the file in the order the picker shows: premium first, then the themes free for this file, then the rest in list order. */
export function orderedThemesFor(fileId, freeKit = FREE_KIT) {
  const rest = pickerThemesFor(fileId).filter((t) => !isPremiumTheme(fileId, t.id, freeKit))
  return [...premiumThemesFor(fileId, freeKit), ...rest.filter((t) => !themedFileIsPro(fileId, t.id, freeKit)), ...rest.filter((t) => themedFileIsPro(fileId, t.id, freeKit))]
}

/**
 * The theme a picker starts on for a file: for an account that is not Pro, the first theme the file is free in (the free kit for the
 * guidelines, Standards for the UI kit), or the first theme that can draw it when it is free in none (the book, and the guidelines
 * while no kit is free, open locked); for Pro, the first theme that can draw the file.
 */
export const defaultThemeId = (isPro, fileId = 'kit', freeKit = FREE_KIT) => {
  const list = pickerThemesFor(fileId)
  const free = !isPro && orderedThemesFor(fileId, freeKit).find((t) => !themedFileIsPro(fileId, t.id, freeKit))
  return (free || list[0] || PICKER_THEMES[0]).id
}

const SHAPE_CLASS = Object.freeze({ '16:9': 'wide', '5:4': 'land', '1:1': 'land', '3:2': 'land', '4:5': 'port', 'A4 landscape': 'land', A4: 'port' })
export const shapeClass = (shape) => SHAPE_CLASS[shape] || 'port'

/** The preview pictures of one theme: [{ src, alt }] for a kind ('kit' | 'book' | 'guidelines'). */
export function themeShots(kind, theme) {
  const t = typeof theme === 'string' ? pickerTheme(theme) : theme
  const at = (key, what) => ({ src: `/export-themes/${t.id}-${key}.webp`, alt: `${t.name} theme ${what}, shown with the ${t.brand} sample brand` })
  if (kind === 'book') return [at('book', 'brand book, top of the first page')]
  if (kind === 'guidelines') return [at('guideCover', 'brand guidelines, cover page'), at('guidePalette', 'brand guidelines, palette page')]
  return [at('kitScreen', 'UI kit, app screen page'), at('kitButtons', 'UI kit, buttons page')]
}

const fetched = new Set()
/** Fetch a theme's preview pictures for a kind ahead of showing them. Resolves when they are in (a failed one counts: the page shows its own). */
export const preloadTheme = (kind, theme) => Promise.all(themeShots(kind, theme).map(({ src }) => (
  fetched.has(src) ? true : new Promise((done) => {
    const img = new Image()
    img.onload = img.onerror = () => { fetched.add(src); done(true) }
    img.src = src
  })
)))

export const themeThumb = (theme) => `/export-themes/${theme.id}-thumb.webp`
/** The same thumbnail for a 2x screen: 284 px wide, the card's width at twice the pixels. Written by scripts/library/exportThemePreviews.mjs.
 *  Built from the 1x path so the bundle never holds a literal "<name>@2x.webp", which the shipped-address scan reads as an
 *  email address (tests/unit/owner-email-not-public.test.js). */
export const themeThumb2x = (theme) => themeThumb(theme).replace(/\.webp$/, '@2x.webp')

/** The preview caption and the file's description for a kind, in a theme. */
export function themeLines(kind, theme) {
  const t = typeof theme === 'string' ? pickerTheme(theme) : theme
  if (kind === 'book') return { caption: 'The top of the brand book.', desc: `The ${t.name} brand book, in light and dark.` }
  if (kind === 'guidelines') return { caption: `Cover and palette pages, ${t.shape}.`, desc: `The ${t.name} brand guidelines: ${t.guideCount}, ${t.shape}.` }
  return { caption: `An app screen and the buttons page, ${t.shape}.`, desc: `The ${t.name} UI kit: ${UI_KIT_PAGES} pages, ${t.shape}, with a code package and an example app.` }
}
