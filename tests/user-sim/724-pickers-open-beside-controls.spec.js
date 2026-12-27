// On a wide screen Gradient's colour picker takes the panel's place, so it must leave the picture and the toolbar clear.
// Tint's picker is a fixed column beside a narrowed scale: 737 and 130 hold it.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const box = async (loc) => { const b = await loc.boundingBox(); return { ...b, right: b.x + b.width, bottom: b.y + b.height } }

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
