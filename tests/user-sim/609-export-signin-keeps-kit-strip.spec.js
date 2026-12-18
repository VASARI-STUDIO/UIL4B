// At 390 the sign-in in the Export window must not hide the kit strip: with the sign-in open, every kit name stays on screen above
// the form, and the picked kit is still marked.
//
// MUTATION: remove the data-signin attribute on .xk-mid in ExportKitMenu.jsx (or the `.xk-mid[data-signin] .xk-st` rule)
//   -> the kit strip sits below the preview, under the sign-in form, and "every kit name is on screen" goes red.
import { kitCard, exportPanel, primaryButton, KIT_NAMES } from './export-rows.js'
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ viewport: { width: 390, height: 844 } })

test('signed out at 390: with the sign-in open the kit strip and the picked kit stay visible', async ({ page }) => {
  watch(page, 'a visitor logging in from the Export window on a phone')
  await go(page, '/create/palette?c=1F4B8E,2E7BB8,3FA9A0')
  const opener = page.locator('.pnav-export:visible, .pnav-tab--menu:visible').first()
  await expect(opener).toBeVisible({ timeout: 15000 })
  if (await opener.evaluate((el) => el.classList.contains('pnav-export'))) await opener.click()
  else { await opener.click(); await page.locator('.pnav-sheet-row', { hasText: 'Export' }).click() }
  const panel = exportPanel(page)
  await expect(panel).toBeVisible({ timeout: 15000 })
  await primaryButton(panel).click()
  await expect(panel.locator('.xd-signin')).toBeVisible()
  const vh = page.viewportSize().height
  for (const name of KIT_NAMES) {
    const box = await kitCard(panel, name).boundingBox()
    const foot = await panel.locator('.xk-ft').boundingBox()
    expect(box, `${name} is rendered`).not.toBeNull()
    expect(box.y, `${name} starts on screen`).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height, `${name} ends above the sign-in form`).toBeLessThanOrEqual(foot.y + 1)
    expect(box.y + box.height).toBeLessThanOrEqual(vh)
  }
  await expect(kitCard(panel, 'Toolbook'), 'the picked kit is still marked').toHaveAttribute('aria-pressed', 'true')
})
