import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

// Tint says where the typed colour sits on the ramp, and marks it on the
// lightness chart. Palette Explore opens on Suggested. Icon group cards are one
// size and the locked ones link to /plans. Font popups use specimen rows.

test.describe('Tint: where your colour sits', () => {
  test('a mid blue sits between two named steps, with a Yours line on the chart', async ({ page }) => {
    watch(page, 'designer reading a tint ramp')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/tint')
    const where = page.locator('.tt-where')
    await expect(where).toHaveText(/^Your colour sits between \d+ and \d+\.$/)
    const base = page.locator('.tt-base')
    await expect(base).toBeVisible()
    await expect(base).toContainText('Yours')
    // The line sits inside the bars and does not push them.
    const [bars, line] = await Promise.all([
      page.locator('.tt-bars').boundingBox(),
      base.boundingBox(),
    ])
    expect(line.y).toBeGreaterThanOrEqual(bars.y - 1)
    expect(line.y).toBeLessThanOrEqual(bars.y + bars.height)
    await expect(page.locator('#tt-chart-desc')).toContainText('Your colour:')
  })

  test('the sentence keeps its height at 390', async ({ page }) => {
    watch(page, 'phone user reading a tint ramp')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/tint')
    const h = await page.locator('.tt-where').evaluate((el) => el.getBoundingClientRect().height)
    expect(h).toBeGreaterThanOrEqual(20)
  })
})

test.describe('Palette: Explore opens on Suggested', () => {
  for (const width of [1440, 390]) {
    test(`one Explore button, no Suggest, opens on the first tab at ${width}`, async ({ page }) => {
      watch(page, 'designer opening the palette gallery')
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B')
      const bar = page.locator('.plb [data-tool-toolbar]')
      await expect(bar.getByRole('button', { name: 'Suggest variations' })).toHaveCount(0)
      await expect(bar.getByRole('button', { name: 'Explore palettes and brands', exact: true })).toHaveCount(1)
      await bar.getByRole('button', { name: 'Explore palettes and brands', exact: true }).click()
      const panel = page.getByRole(width >= 1024 ? 'complementary' : 'dialog', { name: 'Explore palettes and brands', exact: true })
      await expect(panel).toBeVisible()
      await expect(panel.getByRole('tab')).toHaveText(['Suggested', 'Palettes', 'Brands'])
      await expect(panel.getByRole('tab', { name: 'Suggested' })).toHaveAttribute('aria-selected', 'true')
      await expect(panel.getByRole('heading', { level: 3 }).first()).toBeVisible()
    })
  }
})
