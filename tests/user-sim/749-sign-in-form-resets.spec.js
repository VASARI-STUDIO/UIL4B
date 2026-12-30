// The password step of log in and sign up starts empty each time it is reached.
import { test, expect } from './base.js'
import { go, watch, signIn, openChosenDialog } from './helpers.js'

const email = (scope) => scope.locator('#ui-login-email')
const password = (scope) => scope.locator('#ui-login-password')
const button = (scope, name) => scope.getByRole('button', { name })

async function toPassword(scope, address) {
  await email(scope).fill(address)
  await button(scope, 'Continue with email').click()
  await expect(password(scope)).toBeVisible()
}
async function fill(scope) {
  await toPassword(scope, 'first.person@uil4b.test')
  await password(scope).fill('typed-pass-1')
  await button(scope, 'Show password').click()
}
async function fresh(scope) {
  await toPassword(scope, 'next.person@uil4b.test')
  await expect(password(scope)).toHaveValue('')
  await expect(password(scope)).toHaveAttribute('type', 'password')
}

for (const [name, viewport] of [['a computer', { width: 1440, height: 900 }], ['a phone', { width: 390, height: 664 }]]) {
  test.describe(`on ${name}`, () => {
    test.use({ viewport })

    for (const path of ['/login', '/login?signup=1']) {
      test(`Change on ${path} starts the password again`, async ({ page }) => {
        watch(page, 'a visitor who typed the wrong email')
        await go(page, path)
        const form = page.locator('main.pf')
        await fill(form)
        await button(form, 'Change email address').click()
        await expect(email(form)).toHaveValue('first.person@uil4b.test')
        await fresh(form)
      })
    }

    test('the log-in pop-up starts it again after Change, and after it closes', async ({ page }) => {
      watch(page, 'a visitor logging in from a tool')
      await openChosenDialog(page)
      const form = page.locator('.ui-login')
      await fill(form)
      await button(form, 'Change email address').click()
      await fresh(form)
      await password(form).fill('typed-pass-2')
      for (let i = 0; i < 3 && await form.count(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(500) }
      await expect(form).toHaveCount(0)
      await openChosenDialog(page)
      await fresh(form)
    })
  })
}

test('the reset screen and back starts it again', async ({ page }) => {
  await go(page, '/login')
  const form = page.locator('main.pf')
  await fill(form)
  await button(form, /Forgot/).click()
  await expect(password(form)).toHaveCount(0)
  await button(form, /Back to log in/).click()
  await expect(password(form)).toHaveValue('')
  await expect(password(form)).toHaveAttribute('type', 'password')
})

test('moving between log in and sign up keeps the email and what was typed', async ({ page }) => {
  await go(page, '/login')
  const form = page.locator('main.pf')
  await fill(form)
  await button(form, /Create one/).click()
  await expect(button(form, /Create account/)).toBeVisible()
  await expect(form).toContainText('first.person@uil4b.test')
  await expect(password(form)).toHaveValue('typed-pass-1')
})

test('logging in after a change of email still works', async ({ page }) => {
  await signIn(page, { plan: 'free', lateSignIn: true })
  await go(page, '/login')
  const form = page.locator('main.pf')
  await fill(form)
  await button(form, 'Change email address').click()
  await fresh(form)
  await password(form).fill('typed-pass-2')
  await button(form, /^Log in$/).click()
  await expect.poll(() => page.evaluate(() => window.__UIL4B_TEST_AUTH__.signedIn)).toBe(true)
  await expect.poll(() => new URL(page.url()).pathname).not.toBe('/login')
})
