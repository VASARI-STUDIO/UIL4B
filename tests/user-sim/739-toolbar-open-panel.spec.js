// A tool's toolbar measures itself again when its width changes. A colour
// button with its picker open must stay on the row, or the picker goes too.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const chip = (page) => page.locator('.plb .plb-seedchip').filter({ visible: true })
const panel = (page) => page.locator('.cpk-pop')

test('Palette: the colour picker stays open while the toolbar narrows and widens', async ({ page }) => {
  watch(page, test.info())
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/palette')
  await expect(page.locator('.plb .is-measuring')).toHaveCount(0)
  await chip(page).click()
  await expect(panel(page)).toBeVisible()
  // The same panel must last throughout, not one that closed and opened again.
  await panel(page).evaluate((el) => { el.dataset.first = 'yes' })
  const colours = (n) => expect(page.locator('.plb .pal-col')).toHaveCount(n)
  const row = page.locator('.plb .pal-bar')
  const items = () => row.evaluate((el) => [...el.querySelectorAll('button')].filter((b) => b.offsetWidth).map((b) => b.getAttribute('aria-label') || b.textContent))
  const full = await items()
  for (const width of [1000, 1440, 960, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    // Others left the row, or came back, so it did measure itself again.
    if (width === 1440) await expect.poll(items, 'the row at full width').toEqual(full)
    else await expect.poll(async () => (await items()).length, `the row at ${width}px`).toBeLessThan(full.length)
    await expect(panel(page), `the row at ${width}px`).toHaveAttribute('data-first', 'yes', { timeout: 1500 })
    await colours(5)
  }
  await expect(chip(page)).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(panel(page)).toHaveCount(0)
})
