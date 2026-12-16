// Shared locators for /create/semantic-color on the shared preview frame (PreviewStage).
// Scenes are App screen, Form and States; light/dark is the stage's "Preview theme" group;
// See as and Both themes are toolbar buttons on a desktop; a phone has them in the dock's More menu
// (`dockMore`). On a phone the role rail is in the Roles sheet (`openRoles`; below 1200px, which includes a tablet).
import { expect } from './base.js'

export const FRAME = '.stc-frame:not(.is-thumb)'
export const SCENE_IDS = { 'App screen': 'app', Form: 'form', States: 'states' }

/** Pick a scene: from the tablist on desktop, from the dock's Previews sheet on a phone. */
export async function pickScene(page, label) {
  const phone = (page.viewportSize()?.width ?? 1440) < 700
  if (phone) {
    await page.locator('.ps-pick').click()
    await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${label}`) }).click()
  } else {
    await page.getByRole('tablist', { name: 'Previews' }).first().getByRole('tab', { name: new RegExp(`^${label}`) }).click()
  }
  await expect(page.locator(FRAME)).toHaveAttribute('data-scene', SCENE_IDS[label])
}

/** The Light / Dark button of the stage's theme group. */
export const modeBtn = (page, name) => page.getByRole('group', { name: 'Preview theme' }).locator('button', { hasText: name })

/** A toolbar button such as "See as" or "Both themes". */
export const toolbarBtn = (page, text) => page.locator('[data-tool-toolbar] button', { hasText: text })

/** Below 1200px, open the Roles sheet that holds the role rail. A no-op on a desktop (the rail is on the page). */
export async function openRoles(page) {
  if ((page.viewportSize()?.width ?? 1440) >= 1200) return
  const sheet = page.getByRole('dialog', { name: 'Roles' })
  if (!(await sheet.isVisible())) await page.locator('.stc-rolesbtn').click()
  await expect(sheet).toBeVisible()
}

/** The dock's More button on a phone (holds See as and Both themes). */
export const dockMore = (page) => page.locator('.ps-dock').getByRole('button', { name: /^More/ })
