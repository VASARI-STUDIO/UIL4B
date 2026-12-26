// The log-in and sign-up form says what is wrong in its own words, on the field it is about:
//
//   1. An empty email: "Enter your email address.", the field marked invalid.
//   2. An email with no domain: the existing "doesn't look complete" message.
//   3. Sign-up with a 5-character password: "Use at least 6 characters." in the form's alert, the
//      field marked invalid. The browser's own bubble never stands in for it.
//   4. Log-in with no password: "Enter your password."
//   5. The password toggle is named "Show password" / "Hide password", and "Change" names the email.
//
// MUTATIONS (each seen red, then restored):
//   - AuthForm.jsx: drop `noValidate` from the password form  -> 3 and 4 go red (the bubble wins).
//   - AuthForm.jsx: drop the emptyEmail check  -> 1 goes red.
//   - AuthForm.jsx: drop the toggle's aria-label  -> 5 goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
})

const form = (page) => page.locator('main.pf')
const alert = (page) => page.locator('#ui-login-error')
// The message is the next thing under its field, and the field names it.
const under = async (page, field) => {
  await expect(field).toHaveAttribute('aria-describedby', 'ui-login-error')
  const [a, b] = [await field.boundingBox(), await alert(page).boundingBox()]
  const gap = b.y - (a.y + a.height)
  expect(gap, 'the message sits under its field').toBeGreaterThanOrEqual(0)
  expect(gap, 'the message sits beside its field').toBeLessThanOrEqual(12)
}

for (const width of [390, 1440]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('an empty or incomplete email is named on the email field', async ({ page }) => {
      watch(page, 'a visitor logging in')
      await go(page, '/login')
      const email = page.locator('#ui-login-email')
      await form(page).getByRole('button', { name: 'Continue with email' }).click()
      await expect(alert(page)).toHaveText('Enter your email address.')
      await expect(email).toHaveAttribute('aria-invalid', 'true')
      await under(page, email)
      await email.fill('someone@')
      await form(page).getByRole('button', { name: 'Continue with email' }).click()
      await expect(alert(page)).toContainText(/doesn.t look complete/)
      await under(page, email)
    })

    test('a short sign-up password and an empty log-in password are named in the form', async ({ page }) => {
      watch(page, 'a visitor creating an account')
      await go(page, '/login')
      await page.locator('#ui-login-email').fill('new.person@example.com')
      await form(page).getByRole('button', { name: 'Continue with email' }).click()
      const password = page.locator('#ui-login-password')
      await expect(password).toBeVisible()
      // Log in with nothing typed.
      await form(page).getByRole('button', { name: 'Log in', exact: true }).click()
      await expect(alert(page)).toHaveText('Enter your password.')
      await expect(password).toHaveAttribute('aria-invalid', 'true')
      await under(page, password)
      // The toggle and Change carry names that say what they act on.
      await expect(form(page).getByRole('button', { name: 'Show password' })).toBeVisible()
      await expect(form(page).getByRole('button', { name: 'Change email address' })).toBeVisible()
      // Switch to sign-up, keeping the email, and try a short password.
      await form(page).getByRole('button', { name: /Create one/ }).click()
      await expect(password).toBeVisible()
      await password.fill('12345')
      await form(page).getByRole('button', { name: /Create account/ }).click()
      await expect(alert(page)).toHaveText('Use at least 6 characters.')
      await expect(password).toHaveAttribute('aria-invalid', 'true')
      await under(page, password)
      expect(await password.evaluate((el) => el.validationMessage === '' || !el.matches(':invalid') || el.form.noValidate)).toBe(true)
    })
  })
}
