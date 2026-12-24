// Locators for the one-screen /create/semantic-color page. The page's controls are
// found by name; the phone keeps most of them in the More menu.
import { expect } from './base.js'

export const isPhone = (page) => (page.viewportSize()?.width ?? 1440) < 768
export const button = (page, name) => page.getByRole('button', { name, exact: true }).and(page.locator(':not(.pnav-dest-link)')).filter({ visible: true }).first()
export const menuItem = (page, name) => page.getByRole('menu').last().locator('[role^="menuitem"]').filter({ hasText: name }).first()
export const menu = async (page, opener, ...items) => {
  await button(page, opener).click()
  for (const name of items) await menuItem(page, name).click()
}
export const startFrom = async (page, set) => {
  if (isPhone(page)) await menu(page, 'More', 'Start from', set)
  else { await page.getByRole('button', { name: /^Start from/ }).click(); await menuItem(page, set).click() }
}
export const preview = (page) => page.getByRole('dialog', { name: 'Preview' })
export async function openPreview(page) {
  if (isPhone(page)) await menu(page, 'More', 'Preview')
  else await button(page, 'Preview').click()
  await expect(preview(page).locator('.stc-frame:not(.is-thumb)').first()).toBeVisible()
  return preview(page)
}
export async function openPairs(page) {
  if (await button(page, 'Text pairs').count()) await button(page, 'Text pairs').click()
  else await menu(page, 'More', 'Text pairs')
  const dialog = page.getByRole('dialog', { name: 'Text pairs' })
  await expect(dialog).toBeVisible()
  return dialog
}
