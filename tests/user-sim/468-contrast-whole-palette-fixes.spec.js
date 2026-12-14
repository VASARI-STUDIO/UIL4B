// CONTRAST CHECKER: the whole palette, and fixes that stay inside it.
//
//   W1  a nine-colour palette gives eleven swatches (nine plus White and Near black),
//       in one scrolling row that never wraps
//   W2  a failing palette colour is fixed with a step of its own tint ramp, and
//       "Apply to palette" writes it back; the builder's Undo puts the old colour back
//   W3  a direct visit (no hand-off) offers no "Apply to palette"
//
// MUTATIONS (each turns the tests named red):
//   kitFrom cuts the palette at seven colours again   -> "W1"
//   the swatch row loses .rail-overflow / wraps again -> "W1"
//   fixes always use the nearest-lightness hex        -> "W2"
//   the Apply button is left out                      -> "W2"
//   the Apply button shows without a hand-off         -> "W3"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openContrastPairs } from './tool-views.js'

const NINE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220', '#9F1239', '#65A30D', '#7C2D12', '#6D28D9']

const seed = (page, colours) => page.addInitScript((c) => {
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: c[0], harmony: 'auto', extraColors: c.slice(5), locked: [], activeIdx: 0, colors: c },
  }))
}, colours)

test.describe('Contrast Checker with the whole palette', () => {
  test('W1 every palette colour is a swatch, in one row', async ({ page }) => {
    watch(page, 'a designer with a nine-colour palette')
    await seed(page, NINE)
    await go(page, '/create/contrast')
    await openContrastPairs(page)
    await expect(page.locator('.cc-swatch')).toHaveCount(NINE.length + 2)
    const row = await page.locator('.cc-swatches').evaluate((el) => ({
      rail: el.classList.contains('rail-overflow'),
      tops: [...el.children].map((c) => c.offsetTop),
      scrollbar: getComputedStyle(el).scrollbarWidth,
    }))
    expect(row.rail).toBe(true)
    expect(new Set(row.tops).size, 'one row').toBe(1)
    expect(row.scrollbar).not.toBe('none')
  })

  test('W2 a fix is a step of the colour\'s own tints, and Apply writes it to the palette', async ({ page }) => {
    watch(page, 'a designer fixing Secondary on the page ground')
    await seed(page, NINE)
    await go(page, '/create/contrast?fg=F59E0B&bg=F7F7F4&from=palette&fgRole=secondary&bgRole=subtle')
    const first = page.locator('.cc-fixes-live .cc-fix').first()
    await expect(first.locator('.cc-fix-line')).toHaveText(/^Use .+ (50|[1-9]00|950) \(#[0-9A-F]{6}\)/)
    const hex = (await first.locator('.cc-fix-line strong').textContent()).toUpperCase()
    await first.getByRole('button', { name: 'Apply to palette' }).click()
    await expect(page.getByRole('link', { name: 'Back to palette' })).toHaveAttribute('title', 'Back to your palette. 1 change applied.')

    await page.getByRole('link', { name: 'Back to palette' }).click()
    const secondHex = () => page.locator('.plb-col').nth(1).locator('.plb-hex').first()
    await expect(secondHex()).toHaveText(new RegExp(hex.slice(1), 'i'))
    // The builder's own Undo; the checker's toast has an Undo of its own.
    await page.locator('.plb-undo').click()
    await expect(secondHex()).toHaveText(/F59E0B/i)
  })

  test('W3 a direct visit has no Apply to palette', async ({ page }) => {
    watch(page, 'someone opening the checker from the tools list')
    await seed(page, NINE)
    await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF')
    await expect(page.locator('.cc-fixes-live .cc-fix').first()).toBeVisible()
    await expect(page.getByRole('button', { name: /Apply to palette/ })).toHaveCount(0)
  })
})
