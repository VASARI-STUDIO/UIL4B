// /create/icons on a phone: a search typed from deep in the grid brings the
// search field and the first results back under the nav.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

test('typing from mid-grid lands on the start of the results with the field in view', async ({ page }) => {
  watch(page, 'a developer looking for a home icon on a phone')
  await go(page, '/create/icons')
  const field = page.getByRole('searchbox', { name: 'Search icons' })
  await expect(page.locator('.ig .ic:not(.ig-skel)').nth(40)).toBeAttached()
  await page.evaluate(() => window.scrollTo(0, 1500))
  await field.evaluate((el) => el.focus({ preventScroll: true }))
  await page.keyboard.type('home')
  await expect(field).toBeInViewport({ ratio: 1 })
  // The search row sits flush under the nav, neither tucked under it nor
  // somewhere down the screen, with the first results below.
  await expect(page.locator('.ig .ic:not(.ig-skel)').first()).toBeInViewport()
  const gap = () => page.evaluate(() => {
    const nav = parseFloat(getComputedStyle(document.querySelector('.ig-band-sentinel')).scrollMarginTop) || 56
    return Math.abs(document.querySelector('.ig-band').getBoundingClientRect().top - nav)
  })
  await expect.poll(gap).toBeLessThanOrEqual(3)
  await expect(field).toBeFocused()
})
