// TINT: THE PAGE SCROLLS ONLY WHEN ITS CONTENT DOES NOT FIT.
//
// 1. At 1440x900 (light and dark) and 768x1024 the document is no taller than the
//    window and nothing inside the page scrolls on its own: the scale takes what
//    the toolbar, the other colours and the controls leave.
// 2. At 390x844 it is the same, and the controls are not on the page: they open in
//    the Adjust sheet.
// 3. At 390x500, where the Adjust sheet is taller than its room, its last control
//    can still be scrolled to and used.
import { test, expect } from './base.js'
import { go, watch, openTintControls, tintCells } from './helpers.js'

const open = async (browser, scheme, width, height) => {
  const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width, height } })
  const page = await ctx.newPage()
  watch(page, `someone tuning a tint scale at ${width}x${height}`)
  await go(page, '/create/tint')
  await expect(tintCells(page)).toHaveCount(11, { timeout: 20000 })
  return { ctx, page }
}

// Every element that scrolls on its own (an inner scroller with more content
// than box), and how far the page overflows the window.
const measure = (page) => page.evaluate(() => ({
  tall: document.documentElement.scrollHeight - window.innerHeight,
  sideways: document.documentElement.scrollWidth - window.innerWidth,
  scrollers: [...document.querySelectorAll('body *')].filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1)
    .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${el.scrollHeight}>${el.clientHeight}`),
}))

test.describe('the Tint page scrolls only when it must', () => {
  for (const [scheme, width, height] of [['light', 1440, 900], ['dark', 1440, 900], ['light', 768, 1024], ['light', 390, 844]]) {
    test(`${width}x${height} ${scheme}: the whole tool fits without scrolling`, async ({ browser }) => {
      const { ctx, page } = await open(browser, scheme, width, height)
      const m = await measure(page)
      expect(m.scrollers, 'something inside the page scrolls on its own').toEqual([])
      expect(m.sideways, 'the page scrolls sideways').toBeLessThanOrEqual(0)
      expect(m.tall, `the page is ${m.tall}px taller than the window`).toBeLessThanOrEqual(0)
      await expect(page.getByRole('slider', { name: /^(Lightness|Saturation)$/ })).toHaveCount(width < 768 ? 0 : 2)
      await ctx.close()
    })
  }

  test('390x500: the last control in the Adjust sheet can be reached', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'light', 390, 500)
    await openTintControls(page)
    const linear = page.getByRole('radio', { name: 'Linear', exact: true })
    await linear.scrollIntoViewIfNeeded()
    // Nothing may sit over it: the press has to land on the control itself.
    await expect.poll(() => linear.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return r.top >= 0 && r.bottom <= window.innerHeight && !!hit && el.contains(hit)
    })).toBe(true)
    await linear.click()
    await expect(linear).toHaveAttribute('aria-checked', 'true')
    await ctx.close()
  })
})
