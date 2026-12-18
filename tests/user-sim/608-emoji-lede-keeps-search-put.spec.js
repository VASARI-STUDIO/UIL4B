// SWITCHING BETWEEN THE ICON AND EMOJI TABS DOES NOT MOVE THE SEARCH BOX, AT 320 AND 390.
//
// The short lede under each library's title is one line at a phone width: the Icons one is
// "Recolour, restyle, then copy clean SVG." and the Emoji one is "Every emoji by category, ready
// to copy." When the Emoji lede wrapped to two lines, the search box sat 26px lower on Emoji than
// on Icons and jumped as the tab changed. This pins the search box to the same y on both tabs,
// and the Emoji lede to one line.
//
// MUTATION (turns both cases red): put the long sentence back as emojiLibrary.subtitleShort in
// src/locales/en.json ("Every emoji by category. Click one to open it and copy.").
import { test, expect } from './base.js'
import { go } from './helpers.js'

const SEARCH = 'input[type="search"], input[type="text"]'

async function searchTop(page, route) {
  await go(page, route)
  await expect(page.locator(SEARCH).first()).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(500)
  return page.locator(SEARCH).first().evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY))
}

for (const [width, ctx] of [
  [320, { viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true }],
  [390, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
]) {
  test.describe(`at ${width}`, () => {
    test.use(ctx)

    test('the search box is at the same height on Icons and Emoji', async ({ page }) => {
      const icons = await searchTop(page, '/create/icons')
      const emoji = await searchTop(page, '/create/emoji')
      expect(emoji, 'the Emoji search box is where the Icons one is').toBe(icons)
    })

    test('the Emoji lede is one line', async ({ page }) => {
      await go(page, '/create/emoji')
      const lede = page.getByText('Every emoji by category, ready to copy.', { exact: true })
      await expect(lede).toBeVisible({ timeout: 20_000 })
      const lines = await lede.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
      expect(lines, 'one line of text').toBe(1)
    })
  })
}
