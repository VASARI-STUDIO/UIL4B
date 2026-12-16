// Shared locators for /create/semantic-color on the shared preview frame (PreviewStage).
// Scenes are App screen, Form and States; light/dark is the stage's "Preview theme" group;
// See as and Both themes are toolbar buttons (desktop only: a phone has neither).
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
