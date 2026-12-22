// PALETTE TOOLBAR: ADD, AND ONE ICON PER MEANING.
//
// 1. From 768 the swatches reach the right edge, and Add is on the toolbar and adds a colour.
// 2. On a phone Add keeps its own row under the swatches.
// 3. Extra tools does not use the icon that the colour sliders use.
//
// BREAK: show .plb-add from 768 (test 1); set overflowIcon to sliders-horizontal (test 3).
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const arrive = async (page) => {
  watch(page, 'a designer adding a sixth colour')
  await go(page, '/create/palette')
  await expect(page.locator('.plb-col')).toHaveCount(5)
}

for (const [w, h] of [[768, 1024], [1024, 768], [1440, 900]]) {
  test.describe(`Palette toolbar at ${w}`, () => {
    test.use({ viewport: { width: w, height: h } })

    test('the swatches reach the edge and Add on the toolbar adds one', async ({ page }) => {
      await arrive(page)
      const right = await page.locator('.plb-col').last().evaluate((el) => el.getBoundingClientRect().right)
      expect(Math.abs(right - w)).toBeLessThan(2)
      await page.locator('.tl-toolbar').getByRole('button', { name: 'Add a colour' }).click()
      await expect(page.locator('.plb-col')).toHaveCount(6)
    })

    test('Extra tools has its own icon', async ({ page }) => {
      await arrive(page)
      const more = await page.getByRole('button', { name: 'Extra tools' }).locator('svg').first().innerHTML()
      expect(more).toContain('circle')
    })
  })
}

test.describe('Palette Add on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('Add keeps its row under the swatches', async ({ page }) => {
    await arrive(page)
    await page.locator('.plb-add').click()
    await expect(page.locator('.plb-col')).toHaveCount(6)
  })
})
