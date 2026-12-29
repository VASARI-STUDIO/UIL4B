// On a phone, with the keyboard up in Font Gallery search, the compare bar covered what
// was left of the results. It steps aside while the search field has focus.
//
// MUTATION: drop the `:has(.fg-search input:focus)` rule from font-gallery.css.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const FONTS = ['Inter', 'Lora', 'Roboto', 'Open Sans', 'Karla', 'Rubik'].map((family, popularity) => (
  { family, category: 'sans-serif', variants: [400, 700], subsets: ['latin'], popularity }
))

async function pickOne(page, width, height) {
  await page.setViewportSize({ width, height })
  await page.route('**/api/fonts', (route) => route.fulfill({ json: { fonts: FONTS } }))
  await go(page, '/create/font-gallery')
  await page.locator('.fg-card-compare').first().click()
  await expect(page.locator('.fg-compare-tray')).toBeVisible()
}

for (const width of [320, 390]) {
  test(`at ${width} the compare bar is away while the search has focus, and back after`, async ({ page }) => {
    watch(page, 'someone searching for a second font to compare')
    await pickOne(page, width, 664)
    const bar = page.locator('.fg-compare-tray'), search = page.getByRole('searchbox', { name: 'Search font families' })
    await search.click()
    // The keyboard takes about 290px.
    await page.setViewportSize({ width, height: 374 })
    await expect(bar).toBeHidden()
    await search.fill('r')
    await expect(bar).toBeHidden()
    await search.blur()
    await page.setViewportSize({ width, height: 664 })
    await expect(bar).toBeVisible()
    await expect(bar).toContainText('Inter')
  })
}

test('on a computer the compare bar stays while searching', async ({ page }) => {
  watch(page, 'someone comparing fonts on a computer')
  await pickOne(page, 1440, 900)
  await page.getByRole('searchbox', { name: 'Search font families' }).click()
  await page.waitForTimeout(300)
  await expect(page.locator('.fg-compare-tray')).toBeVisible()
})
