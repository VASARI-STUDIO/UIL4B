// A long unbroken search on /community ends in "Nothing matches ...". That
// heading wraps inside the column instead of running off both edges.
//
// MUTATION (restore after): drop `overflow-wrap: anywhere` from `.cm-empty-h`
// in src/styles/pages/community.css -> both widths go red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const QUERY = 'a'.repeat(120)

for (const width of [390, 1440]) {
  test(`at ${width}px a 120-letter search keeps the empty heading inside the page`, async ({ page }) => {
    watch(page, `a visitor pasting a long string into community search at ${width}px`)
    await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/community')
    await page.getByRole('searchbox', { name: 'Search the showcase' }).fill(QUERY)

    const heading = page.getByRole('heading', { name: new RegExp(`^Nothing matches .*${QUERY}`) })
    await expect(heading).toBeVisible()
    const box = await heading.boundingBox()
    expect(box.x, 'heading starts inside the viewport').toBeGreaterThanOrEqual(0)
    expect(box.x + box.width, 'heading ends inside the viewport').toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'the page scrolls sideways').toBeLessThanOrEqual(0)
    await page.screenshot({ path: `../../.claude/scratch/71/community-empty-${width}.png` })
  })
}
