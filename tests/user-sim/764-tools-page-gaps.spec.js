// The Tools page sets its own gaps under the heading, under each group's name, above the last line and under the picture.
// A general rule for the pages in this style removes paragraph and heading margins, and once took all four away.
import { test, expect } from './base.js'
import { go } from './helpers.js'

const gap = (page, from, to) => page.evaluate(([a, b]) => {
  const below = document.querySelector(b).getBoundingClientRect()
  return Math.round(below.top - document.querySelector(a).getBoundingClientRect().bottom)
}, [from, to])

for (const [width, height] of [[320, 600], [390, 664], [768, 1024], [1440, 900]]) {
  // MUTATION: drop .mkt from any of the four rules in tools-map.css.
  test(`${width}: the Tools page keeps its gaps`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await go(page, '/tools')
    await expect(page.locator('.tm-gl').first()).toBeVisible()
    expect(await gap(page, '.tm-h1', '.tm-lead'), 'under the heading').toBe(12)
    for (const name of await page.locator('.tm-gl').all()) {
      expect(await name.evaluate((el) => Math.round(el.nextElementSibling.getBoundingClientRect().top - el.getBoundingClientRect().bottom)), 'under a group name').toBeGreaterThanOrEqual(8)
    }
    expect(await page.locator('.tm-foot').evaluate((el) => getComputedStyle(el).marginTop), 'above the last line').toBe('48px')
    const caption = page.locator('.tm-cap')
    if (width === 1440) expect(await caption.evaluate((el) => getComputedStyle(el).marginTop), 'under the picture').toBe('12px')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
}
