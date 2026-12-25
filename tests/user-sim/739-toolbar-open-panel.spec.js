// A tool's toolbar measures itself again when its width changes. A control
// with its panel open must stay on the row while it does, or the panel goes.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const chip = (page) => page.locator('.plb .plb-seedchip').filter({ visible: true })
const panel = (page) => page.locator('.cpk-pop')

test('Palette: the colour picker stays open while the toolbar narrows and widens', async ({ page }) => {
  watch(page, test.info())
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/palette')
  await expect(page.locator('.plb .is-measuring')).toHaveCount(0)
  await chip(page).click()
  await expect(panel(page)).toBeVisible()
  // The same panel must last throughout, not one that closed and opened again.
  await panel(page).evaluate((el) => { el.dataset.first = 'yes' })
  const row = page.locator('.plb [data-tool-toolbar]')
  for (const width of ['250px', '', '220px', '']) {
    await row.evaluate((el, w) => { el.style.maxWidth = w }, width)
    // Two frames: one for the resize to be seen, one for the row to be drawn again.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50)))))
    await expect(panel(page), `the row at ${width || 'full width'}`).toHaveAttribute('data-first', 'yes', { timeout: 1500 })
  }
  await expect(chip(page)).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(panel(page)).toHaveCount(0)
  // Closed, the chip gives way to Undo, Randomise and Explore again.
  await row.evaluate((el) => { el.style.maxWidth = '220px' })
  await expect(chip(page)).toHaveCount(0)
})
