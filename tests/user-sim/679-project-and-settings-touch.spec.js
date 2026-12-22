// A project page on a phone gives an unset part one row, not a card, and the
// controls on it and in Settings are big enough to tap.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const AT = '2026-09-01T09:00:00.000Z'
const PROJECT = { id: 'p1', name: 'Harbour', createdAt: AT, updatedAt: AT, design: { ...structuredClone(DEFAULT_DESIGN), palette: { ...DEFAULT_DESIGN.palette, base: '#0F5C5B', colors: ['#0F5C5B', '#F2A65A', '#14211F'] } } }

for (const height of [664, 600]) {
  test(`unset parts are short rows with one 44px button each at 390x${height}`, async ({ page }) => {
    watch(page, 'opening a part-finished project on a phone')
    await page.setViewportSize({ width: 390, height })
    await signIn(page, { plan: 'free', projects: [PROJECT] })
    await go(page, '/projects/p1')
    const unset = page.locator('.pjv-band', { has: page.locator('.pjv-empty') })
    await expect(unset).toHaveCount(3)
    for (const band of await unset.all()) {
      await expect(band.getByRole('link')).toHaveCount(1)
      expect((await band.boundingBox()).height).toBeLessThanOrEqual(150)
      expect((await band.getByRole('link').boundingBox()).height).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })
}

test('a wide project page keeps each part’s own link', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'free', projects: [PROJECT] })
  await go(page, '/projects/p1')
  await expect(page.locator('.pjv-band .pjv-open')).toHaveCount(4)
  await expect(page.locator('.pjv-band .pjv-open').last()).toBeVisible()
})

test('settings tabs and switches take a 44px tap at 768', async ({ page }) => {
  watch(page, 'changing settings on a tablet')
  await page.setViewportSize({ width: 768, height: 1024 })
  await signIn(page, { plan: 'free' })
  await go(page, '/settings')
  const tabs = page.locator('.settings-nav-item').filter({ visible: true })
  expect(await tabs.count()).toBeGreaterThan(1)
  for (const tab of await tabs.all()) expect((await tab.boundingBox()).height).toBeGreaterThanOrEqual(44)
  await go(page, '/settings?section=appearance')
  const flip = page.getByRole('switch').first()
  await flip.scrollIntoViewIfNeeded()
  const was = await flip.getAttribute('aria-checked')
  const box = await flip.boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y - 8)
  await expect(flip, 'a tap just above the track still counts').not.toHaveAttribute('aria-checked', was)
})
