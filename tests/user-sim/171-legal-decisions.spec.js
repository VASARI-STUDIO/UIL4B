// Legal, pricing and login decisions, seen from the visitor's side.
//
//   * /login: the h1 reads "Log in or create an account" and the email step says
//     a password comes next. The popup keeps its own heading.
//   * /plans: Free is described as CSS from the tools plus images of palettes, tints
//     and status colours: what the app gives, not an image from every tool.
//   The checkout withdrawal line is asserted in v3-pro-checkout.spec.js, and Type
//   Scale's one free code format in 767-type-scale-one-free-format.spec.js.
//
// Mutation that turns each red: change the heading string; drop the `emailNote`
// prop in LoginPage.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const width of [390, 1440]) {
  test(`/login says it is for logging in or creating an account, and that a password comes next, at ${width}`, async ({ page }) => {
    watch(page, `a new visitor on /login at ${width}`)
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/login')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Log in or create an account')
    const note = page.locator('main').getByText('Next, you’ll set or enter a password.')
    await expect(note).toBeVisible()
    // The line sits under the email field, before Continue.
    const field = await page.locator('#ui-login-email').boundingBox()
    const noteBox = await note.boundingBox()
    const next = await page.getByRole('button', { name: 'Continue with email' }).boundingBox()
    expect(noteBox.y, 'the line is under the email field').toBeGreaterThanOrEqual(field.y + field.height - 1)
    expect(noteBox.y + noteBox.height, 'the line is above Continue').toBeLessThanOrEqual(next.y + 1)
    const size = await note.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    expect(size, 'the 12px floor').toBeGreaterThanOrEqual(12)
  })
}

test('/plans tells Free it can copy the CSS, and names the images it can save', async ({ page }) => {
  watch(page, 'a visitor comparing plans')
  await go(page, '/plans')
  await expect(page.getByText('CSS from every colour and type tool, plus images of your palettes, tints and status colours').first()).toBeVisible()
  await expect(page.getByText('One image format or code snippet')).toHaveCount(0)
  await expect(page.getByText(/image download (from|per|for) (each|every)? ?tool/)).toHaveCount(0)
})
