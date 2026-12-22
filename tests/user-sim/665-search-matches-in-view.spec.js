// Matches stay in view above a phone keyboard, and the tool whose name was typed comes first.
import { test, expect } from './base.js'

const SHORT = { viewport: { width: 390, height: 340 }, hasTouch: true, isMobile: true }

for (const [path, input, hit, term] of [
  ['/', 'input.hcmd-input', '.hcmd-row', 'tint'],
  ['/tools', '#tm-q', '.tm-row', 'tint'],
  ['/learn/help', '#hlf-q', '.hlr-hit', 'export'],
]) {
  test(`${path}: a match is in view at 390x340`, async ({ browser }) => {
    const context = await browser.newContext(SHORT)
    const page = await context.newPage()
    await page.goto(path)
    await page.locator(input).click()
    await page.keyboard.type(term)
    // Mutation: remove the useLiftSearch call for this field.
    await expect(page.locator(hit).first()).toBeInViewport({ ratio: 0.5 })
    await context.close()
  })
}

test('/tools: "tint" lists Tint first and Enter opens it', async ({ page }) => {
  await page.goto('/tools')
  await page.locator('#tm-q').fill('tint')
  // Mutation: drop ranked() and Palette leads; drop onKeyDown and the address stays on /tools.
  await expect(page.locator('.tm-row .tm-name').first()).toHaveText('Tint')
  await page.locator('#tm-q').press('Enter')
  await expect(page).toHaveURL(/\/create\/tint$/)
})
