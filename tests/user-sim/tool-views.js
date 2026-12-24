// Where the tool pages keep what used to sit under them (PR #1270): the presets of the
// Gradient tool, and the swatches and pairs of the Contrast
// Checker. Specs that test those features open the view first with these.
import { expect } from './base.js'

/** The page's own toolbar's More button opens a sheet on a phone; a row of buttons does not. */
async function viaMore(page, name) {
  await page.locator('[data-tool-toolbar]').getByRole('button', { name: 'More', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'More' })
  await expect(sheet).toBeVisible()
  await sheet.getByText(name, { exact: true }).first().click()
}

/** Opens the Presets dialog on the Gradient tool (toolbar button, or More on a phone). Returns it. */
export async function openPresets(page) {
  const dlg = page.getByRole('dialog', { name: 'Presets', exact: true })
  if (await dlg.isVisible()) return dlg
  const btn = page.locator('[data-tool-toolbar]').getByRole('button', { name: 'Presets', exact: true })
  if (await btn.isVisible()) await btn.click()
  else await viaMore(page, 'Presets')
  await expect(dlg).toBeVisible()
  return dlg
}

/** On a phone, open the Contrast Checker's Details sheet (WCAG list, explainer, nearest colours). A no-op from 901px, where they are on the page. */
export async function openContrastDetails(page) {
  const pill = page.locator('.cc-details')
  if (!(await pill.isVisible())) return
  const sheet = page.getByRole('dialog', { name: 'Details' })
  if (!(await sheet.isVisible())) await pill.click()
  await expect(sheet).toBeVisible()
}

/** From 901px the Contrast Checker keeps its swatches and pairs in the Colours and pairs view; on a phone they sit in the Details sheet. */
export async function openContrastPairs(page) {
  const view = page.locator('.cc-pairs-view')
  if (await view.isVisible()) return view
  const pill = page.locator('.cc-details')
  if (await pill.isVisible()) {
    if (!(await page.getByRole('dialog', { name: 'Details' }).isVisible())) await pill.click()
    const sheet = page.getByRole('dialog', { name: 'Details' })
    await expect(sheet).toBeVisible()
    return sheet
  }
  const w = page.viewportSize()?.width ?? 1440
  if (w < 901) return page.locator('.cc-strip')
  await page.getByText('Colours and pairs', { exact: true }).first().click()
  await expect(view).toBeVisible()
  return view
}
