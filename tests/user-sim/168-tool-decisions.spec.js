import { test, expect } from './base.js'
import { go, watch, openTintControls } from './helpers.js'

// Tint says where the typed colour sits on the ramp, and marks it on the
// lightness chart. Palette Explore opens on Suggested. Icon group cards are one
// size and the locked ones link to /plans. Font popups use specimen rows.

test.describe('Tint: where your colour sits', () => {
  test('a mid blue sits between two named steps, with a Yours line on the chart', async ({ page }) => {
    watch(page, 'designer reading a tint ramp')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/tint')
    await openTintControls(page)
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
    await openTintControls(page)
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

test.describe('Icon groups: equal cards, locked cards link to /plans', () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    test(`every card in a row is one height and one column wide at ${width}`, async ({ page }) => {
      watch(page, 'visitor browsing icon groups')
      await page.setViewportSize({ width, height })
      await go(page, '/create/icons/groups')
      const cards = page.locator('.igp-cards:not(.geg-fade *) > li:not(.geg-fade *)')
      await expect(cards.first()).toBeVisible()
      const boxes = await page.evaluate(() => [...document.querySelectorAll('.igp-cards > li')]
        .filter((li) => !li.closest('.geg-fade'))
        .map((li) => { const b = li.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), top: Math.round(b.top) } }))
      expect(boxes.length).toBeGreaterThan(3)
      for (const b of boxes) expect(Math.abs(b.w - boxes[0].w), JSON.stringify(boxes.slice(0, 6))).toBeLessThanOrEqual(1)
      const rows = new Map()
      for (const b of boxes) rows.set(b.top, [...(rows.get(b.top) || []), b.h])
      for (const hs of rows.values()) expect(Math.max(...hs) - Math.min(...hs)).toBeLessThanOrEqual(1)
    })
  }

  test('a locked card is one link to /plans with a Pro footer and no Upgrade button', async ({ page }) => {
    watch(page, 'signed-out visitor meeting a Pro group')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/icons/groups')
    const locked = page.locator('a.lockt-card--group:not(.geg-fade *)').first()
    await expect(locked).toBeVisible()
    await expect(locked).toHaveAttribute('href', '/plans')
    await expect(locked).toHaveAccessibleName(/, \d+ icons\. Pro: see plans$/)
    await expect(locked.locator('.lockt-tag')).toHaveText('Pro')
    await expect(page.getByRole('link', { name: /^Upgrade to Pro to open/ })).toHaveCount(0)
    await locked.click()
    await expect(page).toHaveURL(/\/plans/)
  })
})
