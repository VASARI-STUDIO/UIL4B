import { test, expect } from './base.js'
import { go, watch, openTintControls } from './helpers.js'

// Tint names the step the typed colour sits on, and marks it on the
// lightness chart. Palette Explore opens on Suggested. Icon group cards are one
// size and the locked ones link to /plans. Font popups use specimen rows.

test.describe('Tint: where your colour sits', () => {
  test('a mid blue is step 500, marked on its bar and its cell', async ({ page }) => {
    watch(page, 'designer reading a tint ramp')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/tint')
    await openTintControls(page)
    await expect(page.getByRole('button', { name: 'Your colour: 500' })).toBeVisible()
    await expect(page.locator('.tt-cell[data-yours="true"]')).toHaveAttribute('title', '500 · #2563EB')
    // One bar is marked, and it is the sixth of eleven: step 500.
    const marked = await page.locator('.tt-bar').evaluateAll((bars) => bars.map((b, i) => (b.classList.contains('tt-bar--yours') ? i : -1)).filter((i) => i >= 0))
    expect(marked).toEqual([5])
    await expect(page.locator('#tt-chart-desc')).toContainText('Your colour: 500')
  })

  test('the control keeps its height at 390', async ({ page }) => {
    watch(page, 'phone user reading a tint ramp')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/tint')
    await openTintControls(page)
    const h = await page.getByRole('button', { name: 'Your colour: 500' }).evaluate((el) => el.getBoundingClientRect().height)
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
      const boxes = await page.evaluate(() => [...document.querySelectorAll('.igp-cards > li:not(.igp-fill)')]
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
    await expect(page.getByRole('link', { name: /^Open this .* prompt with Pro/ })).toHaveCount(0)
    await locked.click()
    await expect(page).toHaveURL(/\/plans/)
  })
})
