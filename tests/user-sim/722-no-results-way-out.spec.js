// A search that finds nothing says so, with one way out, straight under the search: on screen on a
// phone, above the tab bar, without scrolling.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { isHeldRoute } from '../../src/data/legacyRoutes.js'

test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })
// 600 high is a phone with its browser's bars showing.
const SIZES = [[390, 664], [390, 600], [320, 600]]

const PAGES = [
  ['Palette Library', '/discover/palettes', 'Clear search'],
  ['Gradient Library', '/discover/gradients', 'Clear search'],
  ['Button Library', '/discover/buttons', 'Clear search'],
  ['Community', '/community', 'Clear search'],
  ['Credits', '/credits', 'Show all credits'],
  ['Font Gallery', '/create/font-gallery', 'Clear search'],
].filter(([, route]) => !isHeldRoute(route))

for (const [width, height] of SIZES) for (const [name, route, out] of PAGES) {
  // Seen to fail: on Credits with the button taken out, and on the libraries with the phone rules for
  // `.lbry-empty` taken out of library-v3.css.
  test(`${name} at ${width}x${height}: nothing found, and the way out is on screen and works`, async ({ page }) => {
    watch(page, `someone whose search finds nothing on ${route}`)
    await page.setViewportSize({ width, height })
    // The font list answers, so its “showing a bundled list” notice is not on the page.
    await page.route('**/api/fonts', (r) => r.fulfill({ json: { fonts: ['Inter', 'Lora', 'Karla'].map((name) => ({ name, category: 'sans-serif', variants: ['regular'], subsets: ['latin'] })) } }))
    await go(page, route)
    const field = page.locator('main').locator('input[type="search"]:visible, input[type="text"]:visible').first()
    await field.fill('zzqxkw')
    const button = page.locator('main').getByRole('button', { name: out }).filter({ hasText: /./ })
    await expect(button).toBeVisible()
    await field.blur()
    await expect.poll(() => button.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const x = r.left + r.width / 2
      return [r.top + 2, r.bottom - 2].every((y) => el.contains(document.elementFromPoint(x, y)))
    }), { message: 'the whole button is on screen and nothing covers it' }).toBe(true)
    await button.tap()
    await expect(field).toHaveValue('')
    await expect.poll(() => page.evaluate(() => document.activeElement !== document.body), { message: 'focus is not lost to the page' }).toBe(true)
    await expect(button).toHaveCount(0)
  })
}

// Seen to fail with the second link back in HelpCentre.jsx.
test('Help: a search that finds nothing offers support once', async ({ page }) => {
  watch(page, 'someone whose question is not in Help')
  await go(page, '/learn/help')
  await page.locator('main input[type="search"]:visible').first().fill('zzqxkw')
  await expect(page.getByText(/Nothing matches “zzqxkw”/)).toBeVisible()
  await expect(page.locator('main').getByRole('link', { name: 'Contact support', exact: true })).toHaveCount(1)
})
