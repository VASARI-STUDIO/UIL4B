// How a spec reaches one export file in the Export popup (src/components/export/):
// pick the type in the rail, then the category's tab, then the file in
// that category's "{Category} file type" switch. Where a format lives is read from
// src/config/dialogExport.js, so a file moved to another category is followed here.
// What the popup SAYS (file labels, button words) is written out below, not read
// from the source, so a reworded button fails the spec instead of agreeing with it.
import { expect } from './base.js'
import { EXPORT_FORMATS } from '../../src/config/exportFormats.js'
import { exportLocation } from '../../src/config/dialogExport.js'
import { KIT_PRO_PAGES } from '../../src/config/exportThemePicker.js'

// The most pages each offered guideline kit's book holds, read from the picker's own table. A customer's book is shorter and varies with what they have filled in, so a spec checks <= this, never ==.
export const KIT_MOST_PAGES = Object.freeze({ Foundry: KIT_PRO_PAGES['38-foundry'], Fieldwork: KIT_PRO_PAGES['42-fieldwork'], Daybook: KIT_PRO_PAGES['43-daybook'], Toolbook: KIT_PRO_PAGES['45-uil4b'] })
// What the dock says on a Pro template of the guidelines or the UI kit. The guidelines name nothing free while no kit is free; the UI kit
// names Standards.
export const PRO_TEMPLATE_LINE = Object.freeze({
  guidelines: 'Pro template. Free accounts get the full Toolbook brand kit.',
  kit: 'Pro template. Free accounts get Standards.',
})
// What the dock says on a brand book file a free account cannot export, by file.
export const BOOK_LOCK_LINE = Object.freeze({
  book: 'Brand book PDF and HTML, light and dark. Included in Pro.',
  'book-html': 'Brand book PDF and HTML, light and dark. Included in Pro.',
  'book-png': 'Brand book pages as PNG, light and dark. Included in Pro.',
})

/** The popup (the dialog inside the .xd overlay). */
export const exportPanel = (page) => page.locator('.xd').getByRole('dialog')
export const exportDialog = exportPanel

export const formatById = (id) => {
  const format = EXPORT_FORMATS.find((f) => f.id === id)
  if (!format) throw new Error(`no export format "${id}"`)
  return format
}

/** { type, category } for a format id, from the popup's own config. */
export const locationOf = (id) => {
  const where = exportLocation(id)
  if (!where) throw new Error(`export format "${id}" is in no category`)
  return where
}

// The file switch's pill for each format. The UI kit has none (its file is text).
export const FILE_LABEL = {
  book: 'PDF', 'book-png': 'PNG pages', 'book-html': 'HTML',
  guidelines: 'PDF', 'guidelines-html': 'HTML', 'guidelines-png': 'PNG',
  html: 'HTML', png: 'PNG', jpeg: 'JPEG', md: 'Markdown',
  kit: null, css: 'CSS stylesheet', json: 'JSON',
  tailwind: 'Tailwind theme', contrast: 'Contrast CSV', 'contrast-json': 'Contrast JSON',
  'tailwind-v3': 'Tailwind v3', scss: 'SCSS', 'tokens-studio': 'Tokens Studio',
  'ios-swift': 'iOS Swift', 'android-xml': 'Android XML', 'android-compose': 'Compose',
}

// The primary button's words once the file is the pick (an account that may have it).
export const ACTION = {
  book: 'Export PDF', 'book-png': 'Export PNG pages', 'book-html': 'Export HTML',
  guidelines: 'Export PDF', 'guidelines-html': 'Export HTML',
  html: 'Export style guide', png: 'Export style guide', jpeg: 'Export style guide', md: 'Export style guide',
  kit: 'Export UI kit', css: 'Export CSS', json: 'Export JSON',
  tailwind: 'Export Tailwind theme', contrast: 'Export contrast pairs', 'contrast-json': 'Export contrast pairs',
  'tailwind-v3': 'Export Tailwind v3 config', scss: 'Export SCSS tokens', 'tokens-studio': 'Export Tokens Studio file',
  'ios-swift': 'Export iOS colours', 'android-xml': 'Export Android colors.xml', 'android-compose': 'Export Compose colours',
}

/** The primary button's label for a format. */
export const actionLabel = (id) => {
  if (!ACTION[id]) throw new Error(`no button label known for "${id}"`)
  return ACTION[id]
}

/** The popup's root, from either the page or the dialog locator. */
const rootOf = (panelOrPage) => (
  typeof panelOrPage.getByRole === 'function' && !panelOrPage.goto ? panelOrPage : exportPanel(panelOrPage)
)

// The names the popup's rail and tabs had before the four-category layout, mapped to today's, so a spec that still says "Brand book" or
// "Slides" reaches the right place. Branding, UI, Image and Code are the rail; every category is a tab in the bar over the preview.
const RAIL = { 'Brand book': 'Branding', 'UI kit': 'UI' }
const TAB = { Book: 'Brand book', Slides: 'Guidelines' }

/** The rail's type radio: "Branding", "UI", "Image" or "Code". */
export const typeRadio = (panelOrPage, typeName) => rootOf(panelOrPage)
  .getByRole('radiogroup', { name: 'Export type' })
  .getByRole('radio', { name: new RegExp(`^${RAIL[typeName] || typeName}`) })

/** The tab for a category: "Guidelines, Brand guidelines", "Brand book, A4 pages, Pro" or "Style guide, A4". */
export const categoryRadio = (panelOrPage, categoryName) => rootOf(panelOrPage)
  .getByRole('tablist')
  .getByRole('tab', { name: new RegExp(`^${TAB[categoryName] || categoryName},`) })

/** The file switch under the page, a radiogroup named for the category ("Brand book file type"). */
export const fileGroup = (panelOrPage, categoryName) => rootOf(panelOrPage)
  .getByRole('radiogroup', { name: `${categoryName} file type` })

/** The dock's primary button, the status line and the error line. */
// The brand menu's foot (.xk-primary, .xk-msg) stands in for the files view's dock while the menu is showing; only one of the two is ever drawn.
export const primaryButton = (panelOrPage) => rootOf(panelOrPage).locator('.xd-primary, .xk-primary')
// Under .xd-dock: the stage has its own one-line status (.xd-stage-status), which the dock query must not match.
export const dockStatus = (panelOrPage) => rootOf(panelOrPage).locator('.xd-dock .xd-status, .xk-msg:not(.err)')
export const dockError = (panelOrPage) => rootOf(panelOrPage).locator('.xd-error, .xk-msg.err')

/**
 * The dialog opens on "Export your brand" (the four kits). The files of the old dialog (the rail, the tabs, the dock) are one click
 * away at "UI and code files"; "Brand kits" in that view's header comes back. Go to the files view if the menu is showing, and wait
 * for the rail either way. A dialog that opened on the files already (a preset) is left as it is.
 */
export async function toFileView() {
  throw new Error('the files view ("UI and code files", the Export type rail) was removed: only the four kits remain, so a spec has no file there to choose')
}

// The four kits in the menu's order, and the guideline files the menu offers (the files view no longer has Guidelines).
export const KIT_NAMES = Object.freeze(['Toolbook', 'Foundry', 'Fieldwork', 'Daybook'])
export const isKitFile = (id) => id === 'guidelines' || id === 'guidelines-html' || id === 'guidelines-png'
/** The menu's kit group, and a card, a shape tile and a file pill inside the menu. */
export const kitGroup = (panelOrPage) => rootOf(panelOrPage).getByRole('group', { name: 'Kit', exact: true })
export const kitCard = (panelOrPage, kit) => kitGroup(panelOrPage).getByRole('button', { name: new RegExp(`^${kit}`) })
export const shapeTile = (panelOrPage, text) => rootOf(panelOrPage).getByRole('group', { name: 'Shape', exact: true }).getByRole('button', { name: text, exact: true })
export const filePill = (panelOrPage, text) => rootOf(panelOrPage).getByRole('group', { name: 'File', exact: true }).getByRole('button', { name: text, exact: true })

/** Show "Export your brand" (the kits): go back from the files view with "Brand kits" if that is where the dialog is. */
export async function toKitMenu(panelOrPage) {
  const panel = rootOf(panelOrPage)
  const back = panel.getByRole('button', { name: 'Brand kits' })
  const group = kitGroup(panel)
  await back.or(group).first().waitFor()
  if (!(await group.count())) await back.click()
  await group.waitFor()
}

/**
 * Pick a guideline file in the menu: the kit card, then the shape ("16:9", "A4 tall" or "Web") and, for the pages, the file (PDF or PNG).
 * 'guidelines' is PDF, 'guidelines-png' is PNG and 'guidelines-html' is the Web shape.
 */
export async function chooseKit(panelOrPage, kit, id = 'guidelines', shape = '16:9') {
  const panel = rootOf(panelOrPage)
  await toKitMenu(panel)
  await kitCard(panel, kit).click()
  if (id === 'guidelines-html') { await shapeTile(panel, 'Web').click(); return }
  await shapeTile(panel, shape).click()
  await filePill(panel, id === 'guidelines-png' ? 'PNG' : 'PDF').click()
}

/** Choose a file: its type, then its category (Brand book only), then its pill where the category has a switch. The guidelines are in the menu (Toolbook unless a kit is named). */
export async function chooseFormat(panelOrPage, id, kit = 'Toolbook') {
  const panel = rootOf(panelOrPage)
  if (isKitFile(id)) return chooseKit(panel, kit, id)
  throw new Error(`export format "${id}" no longer exists: only guidelines, guidelines-html and guidelines-png remain`)
}

/** Choose a file, press the primary button and return the download it starts. */
export async function exportAs(page, id) {
  await chooseFormat(page, id)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    primaryButton(page).click(),
  ])
  return download
}

/** The gallery's grid. The premium strip in the main view is a .xd-tpl-grid too (.xd-prem-grid), so it is left out here. */
export const GALLERY = '.xd-tpl-grid:not(.xd-prem-grid)'

/** Open "View templates" (the grid of templates in the dialog) if it is not open, and return the grid. */
export async function openTemplates(panelOrPage) {
  const panel = rootOf(panelOrPage)
  const grid = panel.locator(GALLERY)
  if (!(await grid.count())) await panel.getByRole('button', { name: 'View templates' }).click()
  await grid.waitFor()
  return grid
}

/** A template card by the template's own name (its label reads "<name>, <brand> sample brand[, Pro][, chosen]"). */
export const templateCard = (panelOrPage, name) => rootOf(panelOrPage)
  .locator(`${GALLERY} .xd-tpl-card`)
  .filter({ has: rootOf(panelOrPage).page().locator('.xd-tpl-n').getByText(name, { exact: true }) })

/** Choose a template the way a person does: View templates, then the card. The dialog returns to the preview with it chosen. */
export async function chooseTemplate(panelOrPage, name) {
  const panel = rootOf(panelOrPage)
  await openTemplates(panel)
  await templateCard(panel, name).click()
  await panel.locator(GALLERY).waitFor({ state: 'detached' })
}

/** The template in use: open the grid, read the pressed card, and go back to the preview. */
export async function expectTemplate(panelOrPage, name) {
  const panel = rootOf(panelOrPage)
  await openTemplates(panel)
  await expect(templateCard(panel, name)).toHaveAttribute('aria-pressed', 'true')
  await panel.getByRole('button', { name: 'Back to preview' }).click()
}

/** The grid as a person reads it: the card names in order, the ones that carry the Pro mark, and the chosen one. Goes back to the preview. */
export async function readTemplates(panelOrPage) {
  const panel = rootOf(panelOrPage)
  const grid = await openTemplates(panel)
  const read = await grid.locator('.xd-tpl-card').evaluateAll((cards) => ({
    names: cards.map((c) => c.querySelector('.xd-tpl-n').textContent),
    pro: cards.filter((c) => c.querySelector('.xd-tpl-pro')).map((c) => c.querySelector('.xd-tpl-n').textContent),
    chosen: cards.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.querySelector('.xd-tpl-n').textContent),
  }))
  await panel.getByRole('button', { name: 'Back to preview' }).click()
  await grid.waitFor({ state: 'detached' })
  return read
}

/** Open "File details" (the file list, the name, logo and identity fields) if it is closed, and return it. */
export async function openDetails(panelOrPage) {
  const more = rootOf(panelOrPage).locator('details.xd-more')
  if ((await more.getAttribute('open')) === null) await more.locator('summary').click()
  return more
}

/** Open the export dialog from a tool page: the toolbar's Export where it fits on the row, else the
 *  Export entry in the toolbar's overflow (More, or Extra tools on the palette). Fails if neither is
 *  offered, so a tool with nothing to export is not mistaken for one that opened. Returns the dialog. */
export async function openToolbarExport(page) {
  const bar = page.locator('[data-tool-toolbar]').first()
  await expect(bar, 'the tool toolbar did not appear').toBeVisible({ timeout: 15000 })
  await expect(bar).not.toHaveClass(/is-measuring/)
  const onRow = bar.getByRole('button', { name: 'Export', exact: true })
  // The toolbar draws Export once the tool has a design; give it a moment before reaching for More.
  const drawn = await onRow.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)
  if (drawn) await onRow.click()
  else {
    await bar.locator('[data-tl-more] button, button[data-tl-more]').first().click()
    await page.locator('[data-tl-menu-item="export"]').click()
  }
  const panel = exportPanel(page)
  await expect(panel, 'the export dialog never opened from the toolbar').toBeVisible({ timeout: 15000 })
  return panel
}
