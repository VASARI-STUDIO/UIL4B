// Reaching the Flags icons through the Type control of the icon library's bubble toolbar.
import { expect } from './base.js'
import { chooseIconFacet } from './helpers.js'

/**
 * Choose Type > Flags from whichever layout the toolbar is in (the Type chip, a row under More, or a row
 * in the Filters sheet), then check the grid is scoped to it.
 */
export async function chooseFlags(page) {
  await expect(page.locator('.ibub')).toBeVisible({ timeout: 20_000 })
  await chooseIconFacet(page, 'Type', 'Flags')
  await expect(page.locator('.ibub-status')).toBeVisible()
}

/**
 * Turns the "Editable only" switch on: it sits in the Style chip's list on a wide or tablet toolbar, and in the
 * Filters sheet on a phone.
 */
export async function chooseEditable(page) {
  const bar = page.locator('.ibub')
  await expect(bar).toBeVisible({ timeout: 20_000 })
  const style = bar.getByRole('button', { name: /^Style\b/ })
  if (await style.isVisible()) {
    await style.click()
    await page.getByRole('switch', { name: 'Editable only' }).click()
    await page.keyboard.press('Escape')
    return
  }
  await bar.getByRole('button', { name: /^Filters\b/ }).click()
  const sheet = page.getByRole('dialog', { name: /Filters/ })
  await sheet.getByRole('switch', { name: 'Editable only' }).click()
  await sheet.getByRole('button', { name: /^(Done|Show)/ }).click()
  await sheet.waitFor({ state: 'hidden' })
}
