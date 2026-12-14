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
