// On a wide screen the colour picker opens beside a tool's controls, so the controls it was opened from stay usable.
// Seen to fail: take `beside` off the picker in GradientGenerator.jsx or TintTool.jsx.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const box = async (loc) => { const b = await loc.boundingBox(); return { ...b, right: b.x + b.width, bottom: b.y + b.height } }

// Tint's picker is a fixed column beside a narrowed scale: 737 and 130 hold it.
for (const [name, route, column, trigger] of [
  ['Gradient', '/create/gradient', '.grd-panel', '.grd-stop-swatch'],
]) {
  for (const width of [1280, 1440]) {
    test(`${name} at ${width}: the picker clears the controls and the bars`, async ({ page }) => {
      watch(page, 'someone changing a colour at a desk')
      await page.setViewportSize({ width, height: 900 })
      await go(page, route)
      const button = page.locator(`${column} ${trigger}`).first()
      await button.click()
      const pop = page.locator('.cpk-pop')
      await expect(pop).toBeVisible()
      await expect.poll(async () => (await box(pop)).right).toBeLessThanOrEqual((await box(page.locator(column))).x)
      const p = await box(pop)
      expect(p.y, 'under the tool bar').toBeGreaterThanOrEqual((await box(page.locator('[data-tool-toolbar]').first())).bottom)
      expect(p.bottom, 'on screen').toBeLessThanOrEqual(900)
      expect((await box(page.locator(column))).x - p.right, 'next to the column').toBeLessThanOrEqual(24)
      await page.keyboard.press('Escape')
      await expect(pop).toHaveCount(0)
      await expect(button).toBeFocused()
    })
  }
}
