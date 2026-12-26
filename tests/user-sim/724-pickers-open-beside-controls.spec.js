// On a wide screen the colour picker opens beside a tool's controls, so the controls it was opened from stay usable.
// Seen to fail: take `beside` off the picker in TintTool.jsx.
// Gradient's picker takes the panel's place instead, so it must leave the picture and the toolbar clear.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const box = async (loc) => { const b = await loc.boundingBox(); return { ...b, right: b.x + b.width, bottom: b.y + b.height } }

for (const [name, route, column, trigger] of [
  ['Tint', '/create/tint', '.tt-panel', '.tt-picker'],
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

for (const width of [1280, 1440]) {
  test(`Gradient at ${width}: the picker sits in the panel, clear of the picture and the toolbar`, async ({ page }) => {
    watch(page, 'someone changing a colour at a desk')
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/create/gradient')
    const button = page.getByRole('button', { name: 'Pick stop 2 colour', exact: true })
    await button.click()
    const picker = page.getByRole('group', { name: /colour$/ }).last()
    await expect(picker).toBeVisible()
    const p = await box(picker)
    const panel = await box(page.locator('.grd-side'))
    expect(p.x, 'inside the panel').toBeGreaterThanOrEqual(panel.x - 1)
    expect(p.right, 'inside the panel').toBeLessThanOrEqual(panel.right + 1)
    expect((await box(page.locator('.grd-stage'))).right, 'the picture is beside it').toBeLessThanOrEqual(p.x + 1)
    expect(p.y, 'under the toolbar').toBeGreaterThanOrEqual((await box(page.getByRole('toolbar', { name: 'Gradient' }))).bottom - 1)
    await page.keyboard.press('Escape')
    await expect(picker).toHaveCount(0)
    await expect(button).toBeFocused()
  })
}
