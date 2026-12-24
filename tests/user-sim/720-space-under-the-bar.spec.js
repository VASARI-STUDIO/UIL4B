// Pages start on shared edges and leave the same space under the top bar: 56px on a computer, 32px on a phone.
// The wide pages start at 52px, the reading pages at 100px, and every page at 16px on a phone.
// Seen to fail: put `.tm` back to 64px of top padding, or .srf-wrap back to --page-inline.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PAGES = [
  ['/discover', 52], ['/tools', 52], ['/community', 52],
  ['/learn/help', 100], ['/settings', 100], ['/info', 100], ['/privacy', 100], ['/feedback', 100], ['/sitemap', 100],
]

for (const [width, height, space] of [[1440, 900, 56], [390, 664, 32]]) {
  const phone = width < 500
  test(`at ${width} every page leaves ${space}px under the bar`, async ({ page }) => {
    watch(page, 'someone moving between pages')
    await page.setViewportSize({ width, height })
    for (const [route, edge] of PAGES) {
      await go(page, route)
      const h1 = page.locator('h1:visible').first()
      await expect(h1).toBeVisible()
      await expect.poll(() => h1.evaluate((e) => {
        const bar = document.querySelector('.pnav').getBoundingClientRect().bottom
        const { left, top } = e.getBoundingClientRect()
        return [Math.round(left), Math.abs(top - bar)]
      }).then(([left, gap]) => (left === (phone ? 16 : edge) && Math.abs(gap - space) <= 2 ? 'ok' : `${left}px from the left, ${gap}px under the bar`)), { message: route }).toBe('ok')
    }
  })
}
