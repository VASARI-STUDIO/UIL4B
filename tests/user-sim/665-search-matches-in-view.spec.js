// Matches stay in view above a phone keyboard, and the tool whose name was typed comes first.
import { test, expect } from './base.js'
import { go } from './helpers.js'

const SHORT = { hasTouch: true, isMobile: true }

// The homepage searches from the top bar: a phone on its side.
test('/: a match in the top bar search is in view at 844x340', async ({ browser }) => {
  const context = await browser.newContext({ ...SHORT, viewport: { width: 844, height: 340 } })
  const page = await context.newPage()
  await go(page, '/')
  await page.locator('.pnav-find').click()
  await page.locator('.cp-input').fill('tint')
  await expect(page.locator('.cp-item').first()).toBeInViewport({ ratio: 0.9 })
  await context.close()
})

for (const [path, input, hit, term, width = 390] of [
  ['/tools', '#tm-q', '.tm-row', 'tint'],
  ['/learn/help', '#hlf-q', '.hlr-hit', 'export'],
]) {
  test(`${path}: a match is in view at ${width}x340`, async ({ browser }) => {
    const context = await browser.newContext({ ...SHORT, viewport: { width, height: 340 } })
    const page = await context.newPage()
    await go(page, path)
    // Put the field on the bottom edge and focus it without scrolling, so only the search itself
    // can bring a match into view. A click would scroll the field clear of the tab bar first.
    await page.locator(input).evaluate((el) => { el.scrollIntoView({ block: 'end', behavior: 'instant' }); el.focus({ preventScroll: true }) })
    await expect(page.locator(input)).toBeInViewport({ ratio: 0.9 })
    await expect(page.locator(input)).toBeFocused()
    const scrollY = () => page.evaluate(() => Math.round(window.scrollY))
    const twoFrames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    await page.keyboard.type(term[0])
    await twoFrames()
    const lifted = await scrollY()
    // Mutation: lift to the header alone, ignoring the page's scroll padding: the second letter
    // then scrolls again.
    for (const letter of term.slice(1)) {
      await page.keyboard.type(letter)
      await twoFrames()
      expect(await scrollY(), `the page moved on "${letter}"`).toBe(lifted)
    }
    // Mutation: remove the useLiftSearch call for this field.
    await expect(page.locator(hit).first()).toBeInViewport({ ratio: 0.5 })
    await context.close()
  })
}

test('/tools: "tint" lists Tint first and Enter opens it', async ({ page }) => {
  await go(page, '/tools')
  await page.locator('#tm-q').fill('tint')
  // Mutation: drop ranked() and Palette leads; drop onKeyDown and the address stays on /tools.
  await expect(page.locator('.tm-row .tm-name').first()).toHaveText('Tint')
  await page.locator('#tm-q').press('Enter')
  await expect(page).toHaveURL(/\/create\/tint$/)
})
