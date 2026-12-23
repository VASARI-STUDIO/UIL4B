// At 390 the sign-in in the Export window takes the room of the choices, so the kit cards are out of sight. It names the picked kit
// itself, and the card is still picked when the person comes back.
//
// MUTATION: drop the `kit` prop on ExportSignIn in ExportKitMenu.jsx -> "names the picked kit" goes red.
import { kitCard, exportPanel, primaryButton } from './export-rows.js'
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ viewport: { width: 390, height: 844 } })

test('signed out at 390: the sign-in names the picked kit, and Cancel brings the cards back', async ({ page }) => {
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
  await expect(panel.locator('.xd-signin'), 'names the picked kit').toContainText('Toolbook is free with login.')
  await panel.getByRole('button', { name: 'Cancel' }).click()
  await expect(kitCard(panel, 'Toolbook'), 'the picked kit is still marked').toBeVisible()
  await expect(kitCard(panel, 'Toolbook')).toHaveAttribute('aria-pressed', 'true')
})
