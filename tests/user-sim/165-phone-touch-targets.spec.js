// Touch targets and scroll cues on three public pages:
//   - the lists of links on a comparison page reach 44px on touch and 24px with a mouse
//   - the category chips on /tools and /create/font-gallery fade at the edge that has more
//     chips past it, and stop fading once the row is scrolled to the end.
import { test, expect } from './base.js'
import { go, expectRendered, watch } from './helpers.js'

const PHONE = { width: 390, height: 844 }

test.describe('comparison page list links', () => {
  test.describe('on touch', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: PHONE })
    test('every link in Sources and Try it is a 44px target', async ({ page }) => {
      watch(page, 'someone comparing tools on a phone')
      await go(page, '/compare/coolors')
      await expectRendered(page)
      const sizes = await page.$$eval('.cmp li > a', (els) => els.map((a) => Math.round(a.getBoundingClientRect().height)))
      expect(sizes.length).toBeGreaterThan(3)
      for (const h of sizes) expect(h).toBeGreaterThanOrEqual(44)
    })
  })
  test.describe('with a mouse', () => {
    test.use({ viewport: { width: 1440, height: 900 } })
    test('every link in Sources and Try it is at least 24px tall', async ({ page }) => {
      watch(page, 'someone comparing tools on a laptop')
      await go(page, '/compare/coolors')
      await expectRendered(page)
      const sizes = await page.$$eval('.cmp li > a', (els) => els.map((a) => Math.round(a.getBoundingClientRect().height)))
      expect(sizes.length).toBeGreaterThan(3)
      for (const h of sizes) expect(h).toBeGreaterThanOrEqual(24)
    })
  })
})

test.describe('chip rows show there is more', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: PHONE })
  for (const [route, sel] of [['/tools', '.tm-chips'], ['/create/font-gallery', '.fg-chips']]) {
    test(`${route}: ${sel} is masked at rest and clear at the far end`, async ({ page }) => {
      watch(page, 'someone scanning category chips on a phone')
      await go(page, route)
      await expectRendered(page)
      const row = page.locator(sel).first()
      await expect(row).toBeVisible()
      const over = await row.evaluate((e) => e.scrollWidth - e.clientWidth)
      expect(over).toBeGreaterThan(8)
      const mask = (e) => getComputedStyle(e).maskImage || getComputedStyle(e).webkitMaskImage
      expect(await row.evaluate(mask)).toContain('linear-gradient')
      const edge = (name) => row.evaluate((e, n) => Number(getComputedStyle(e).getPropertyValue(n)), name)
      await expect.poll(() => edge('--rail-r')).toBe(1)
      expect(await edge('--rail-l')).toBe(0)
      await row.evaluate((e) => { e.scrollLeft = e.scrollWidth })
      await expect.poll(() => edge('--rail-r')).toBe(0)
      expect(await edge('--rail-l')).toBe(1)
    })
  }
})
