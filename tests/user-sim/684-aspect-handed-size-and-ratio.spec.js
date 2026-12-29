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

// Seen to fail: make figureField in RatioCalculator.jsx render nothing while `out` is null.
test.describe('390, typing the size where it is read', () => {
  test.use({ viewport: { width: 390, height: 664 } })
  test('the big figure takes a new size and keeps focus while emptied', async ({ page }) => {
    watch(page, 'someone tapping the big number to change it')
    await go(page, ROUTE)
    await expect(width(page)).toHaveAttribute('inputmode', 'numeric')
    await width(page).tap()
    await width(page).fill('')
    await expect(width(page)).toBeFocused()
    await width(page).fill('1280')
    await expect(height(page)).toHaveValue('720')
    await height(page).tap()
    await height(page).fill('2160')
    await expect(width(page)).toHaveValue('3840')
    // A decimal keeps its whole pixels, and the figures stay large: global.css would hold them at 16px.
    // Typed key by key: `fill` sends the whole string at once and cannot catch the point being lost.
    await width(page).fill('')
    await width(page).pressSequentially('12.5')
    await expect(width(page)).toHaveValue('12.5')
    await width(page).blur()
    await expect(width(page)).toHaveValue('12')
    expect(await width(page).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(24)
    for (const name of ['Copy width', 'Copy height']) {
      const b = await page.getByRole('button', { name }).boundingBox()
      expect(Math.min(b.width, b.height), name).toBeGreaterThanOrEqual(44)
    }
  })
})
