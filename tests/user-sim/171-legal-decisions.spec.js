// Legal, pricing and login decisions, seen from the visitor's side.
//
//   * /login: the h1 reads "Log in or create an account" and the email step says
//     a password comes next. The popup keeps its own heading.
//   * /plans: Free is described as every code copy plus images of palettes, tints
//     and status colours: what the app gives, not an image from every tool.
//   * Type Scale: a signed-out visitor switches to SCSS and Tailwind and gets the
//     code, with no upgrade layer. (The checkout withdrawal line is asserted in
//     v3-pro-checkout.spec.js, where the Stripe stand-in lives.)
//
// Mutation that turns each red: change the heading string; drop the `emailNote`
// prop in LoginPage; put a Pro gate on the format pills in TypeScale.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { showTypeScaleCode } from './type-scale-view.js'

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

test('/plans tells Free it can copy every code snippet, and names the images it can save', async ({ page }) => {
  watch(page, 'a visitor comparing plans')
  await go(page, '/plans')
  await expect(page.getByText('Every code copy, plus images of your palettes, tints and status colours').first()).toBeVisible()
  await expect(page.getByText('One image format or code snippet')).toHaveCount(0)
  await expect(page.getByText(/image download (from|per|for) (each|every)? ?tool/)).toHaveCount(0)
})

test('Type Scale: a signed-out visitor copies code in every format with no upgrade layer', async ({ page }) => {
  watch(page, 'a signed-out visitor switching code formats')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/type-scale')
  await showTypeScaleCode(page)
  const formats = [['Tailwind v4', /@theme/], ['Tailwind v3', /fontSize/], ['SCSS', /\$/], ['CSS variables', /--/]]
  for (const [label, shape] of formats) {
    await page.getByRole('button', { name: label, exact: true }).click()
    await expect(page.locator('#tsc-export'), `${label} shows its code`).toHaveText(shape)
    // The Code panel is itself a dialog; any other dialog would be an upgrade or sign-in layer.
    await expect(page.getByRole('dialog').filter({ hasNot: page.getByRole('group', { name: 'Export format' }) }), `${label} did not open an upgrade layer`).toHaveCount(0)
    await expect(page.getByText(/Upgrade to Pro|Get Pro|See what Pro adds|Log in to copy/i), `${label} shows no wall copy`).toHaveCount(0)
  }
})
