import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'

// The homepage's plan cards show a page from each kit the plan gives: one on Free, the three Pro adds.
//
// MUTATIONS: drop one entry from PRO_PAGES in HomePlans.jsx: "show their kits" fails.
// Drop `flex: 1` from `#plans .hpl-freelist` in home-plans.css: "leaves no hole" fails.

for (const [width, height] of [[768, 1024], [1200, 800], [1440, 900]]) {
  test(`both plan cards show their kits at ${width}, with the prices and buttons whole`, async ({ page }) => {
    watch(page, 'someone comparing the plans')
    await page.setViewportSize({ width, height })
    await go(page, '/')
    await homeSectionsLoaded(page)
    for (const [card, count] of [['.hpl-free', 1], ['.hpl-pro', 3]]) {
      const pictures = page.locator(`#plans ${card} img`)
      await expect(pictures).toHaveCount(count)
      for (const picture of await pictures.all()) {
        await picture.scrollIntoViewIfNeeded()
        await expect.poll(() => picture.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true)
        expect(await picture.getAttribute('alt')).toMatch(/ from the .+ brand guidelines, in the (Toolbook|Foundry|Fieldwork|Daybook) kit$/)
      }
    }
    const over = await page.locator('#plans .hpl-card').evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth))
    expect(over).toEqual([0, 0])
  })
}

test('side by side, the two lists start on one line and Free leaves no hole above its button', async ({ page }) => {
  watch(page, 'someone comparing the plans')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/')
  await homeSectionsLoaded(page)
  const at = await page.locator('#plans').evaluate((el) => {
    const box = (s) => el.querySelector(s).getBoundingClientRect()
    return { free: box('.hpl-freelist').top, pro: box('.hpl-prolist').top, last: box('.hpl-minus').bottom, foot: box('.hpl-freefoot').top }
  })
  expect(Math.abs(at.free - at.pro)).toBeLessThanOrEqual(2)
  expect(at.foot - at.last).toBeLessThan(48)
})
