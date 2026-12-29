// /create/aspect-ratio: a size handed over in the address, a zero ratio
// explained where it was typed, and a typed ratio left as typed.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { SIZES } from './converter-phone-helpers.js'

const ROUTE = '/create/aspect-ratio'
test.use({ hasTouch: true, isMobile: true })
const width = (page) => page.getByRole('textbox', { name: 'Type width' })
const height = (page) => page.getByRole('textbox', { name: 'Type height' })

for (const viewport of SIZES) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport })

    // BREAK: in RatioCalculator.jsx start `rw`, `rh` and `known` from the fixed
    // 1920 and 1080 again.
    test('takes a whole size from the address and ignores a bad one', async ({ page }) => {
      watch(page, 'someone resizing a picture they just converted')
      await go(page, `${ROUTE}?w=480&h=854`)
      await expect(width(page)).toHaveValue(/^480/)
      await expect(height(page)).toHaveValue(/^854/)
      for (const q of ['w=0&h=900', 'w=12.5&h=900', 'w=900&h=999999', 'w=abc&h=900', 'w=900']) {
        await go(page, `${ROUTE}?${q}`)
        await expect(width(page), q).toHaveValue(/^1920/)
        await expect(height(page), q).toHaveValue(/^1080/)
      }
    })

    // BREAK: remove the `!validRatio && <p className="rc-known-err">` line under
    // the ratio row, or return `CANONICAL[r] || r` from ratioLabel.
    test('says what is wrong beside a zero, and keeps 7:3', async ({ page }) => {
      watch(page, 'someone typing their own ratio')
      await go(page, ROUTE)
      const w = page.getByLabel('Ratio width')
      const h = page.getByLabel('Ratio height')
      await w.fill('0')
      const error = page.getByRole('alert').filter({ hasText: 'greater than 0' })
      await expect(error).toBeInViewport()
      const [a, b] = [await w.boundingBox(), await error.boundingBox()]
      expect(b.y - (a.y + a.height)).toBeLessThan(24)
      await w.fill('7')
      await h.fill('3')
      await expect(error).toHaveCount(0)
      await expect(page.locator('.arc-stat--lead .arc-stat-v').first()).toHaveText('7:3')
      await w.fill('21')
      await h.fill('9')
      await expect(page.locator('.arc-stat--lead .arc-stat-v').first()).toHaveText('21:9')
    })
  })
}
