// AN ICON SAVED WITH "SAVE TO PROJECT" IS LISTED IN MY ICONS, AND THE EMPTY STATE NAMES THE REAL BUTTON.
//
// On /create/icons a Pro account opens an icon, presses "Save to project", makes a new project and saves.
// Closing the editor and pressing My icons shows that icon under Saved. With nothing saved, the empty
// state names the "Save to project" button.
//
// HOW TO SEE EACH FAIL (src/pages/IconLibrary.jsx):
//   handleSaveToProject stops writing the custom store   -> "a saved icon is listed in My icons"
//   the empty state's copy goes back to "press Save"      -> "the empty state names the real button"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const mine = (page) => page.locator('.ig-toolbar button.ig-mine')
// The Saved section; the Recently copied section below it lists the same icon after an edit.
const saved = (page) => page.locator('.ig-myicons .ig-mysec').first()

test('a saved icon is listed in My icons', async ({ page }) => {
  test.setTimeout(60_000)
  watch(page, 'a designer saving an edited icon and looking for it later')
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })
  await page.locator('.ig .ic').first().click()
  const save = page.getByRole('button', { name: 'Save to project', exact: true })
  await expect(save).toBeEnabled({ timeout: 20_000 })
  await save.click()
  await page.locator('#ied-spn').getByRole('button', { name: /New project/ }).click()
  await page.locator('#ied-newp-name').fill('Icons for the app')
  await page.getByRole('button', { name: 'Create & save' }).click()
  await expect(page.getByRole('button', { name: /^Saved to / })).toBeVisible({ timeout: 10_000 })
  await page.keyboard.press('Escape')
  await expect(page.locator('.ied-overlay')).toHaveCount(0, { timeout: 10_000 })
  await mine(page).click()
  await expect(saved(page).locator('.ig .ic')).toHaveCount(1, { timeout: 10_000 })
  await expect(page.getByText(/No saved icons yet/)).toHaveCount(0)
})

test('the empty state names the real button', async ({ page }) => {
  watch(page, 'a designer opening My icons before saving anything')
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })
  await mine(page).click()
  const empty = saved(page).locator('.ig-custom-empty')
  await expect(empty).toContainText('Save to project')
  await expect(empty).not.toContainText(/press Save to keep/)
})
