// Nothing is cut off on a small phone: the icon names in the icon library fit
// their boxes at 360 and 375. The project page's own tiles are held in 746.
//
// ── MUTATIONS ───────────────────────────────────────────────────────────────
// 1. Remove the 640px `.ic.has-pack .ic-name` two-line rule (library.css): the
//    icon-name test fails.
// 2. Remove the 360-400px 11px `.ic-name` rule (library.css): the icon-name test
//    fails on arrow-down-on-square-stack.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const [width, height] of [[360, 740], [375, 667]]) {
  test.describe(`at ${width}`, () => {
    test.use({ viewport: { width, height } })

    test('icon names fit their tiles', async ({ page }) => {
      watch(page, `a designer browsing icons on a ${width}px phone`)
      await go(page, '/create/icons')
      await expect(page.locator('.lib-surface .ig .ic-name').first()).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const cut = await page.locator('.lib-surface .ig .ic-name').evaluateAll((els) =>
        els
          .filter((el) => el.getClientRects().length)
          .filter((el) => el.scrollWidth > el.clientWidth)
          .map((el) => `${el.textContent} ${el.scrollWidth} > ${el.clientWidth}`))
      expect(cut, 'no icon name runs past its tile').toEqual([])
    })
  })
}
