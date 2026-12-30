// A phone on its side: each control shows once, and Save opens where it can be read.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const [width, height] of [[844, 390], [667, 375], [568, 320]]) {
  test.describe(`Palette on a phone on its side, ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true })
    // MUTATION: in PaletteBuilder.jsx give PhoneBar its Save on its side too.
    test('Randomise, Save and Adjust all show once, and every Save row can be reached', async ({ page }) => {
      watch(page, 'someone holding a phone on its side')
      await go(page, '/create/palette')
      for (const name of ['Randomise', 'Save or share', 'Adjust all']) {
        const button = page.locator('.plb').getByRole('button', { name, exact: true }).filter({ visible: true })
        await expect(button, name).toHaveCount(1)
        await expect(button, name).toBeInViewport({ ratio: 0.99 })
      }
      await page.getByRole('button', { name: 'Save or share', exact: true }).click()
      const rows = page.getByRole('dialog', { name: 'Save or share' }).locator('button:not([disabled])')
      expect(await rows.count()).toBeGreaterThan(3)
      for (const row of await rows.all()) {
        await row.scrollIntoViewIfNeeded()
        await expect(row).toBeInViewport({ ratio: 0.99 })
      }
    })
  })
}
