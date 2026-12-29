// Change password starts empty every time it is opened, asks for the current password, and hands
// focus back to Change when it closes.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'

const NAMES = ['Current password', 'New password', 'Confirm new password']
const section = (page) => page.locator('#set-account')
const change = (page) => section(page).getByRole('button', { name: 'Change password' })
const field = (page, name) => section(page).getByLabel(name, { exact: true })

async function open(page, opts) {
  await signIn(page, { plan: 'free', ...opts })
  await go(page, '/settings?section=account')
  await change(page).click()
}
async function type(page, words = ['old-pass-1', 'new-pass-1', 'new-pass-2']) {
  for (const [i, name] of NAMES.entries()) await field(page, name).fill(words[i])
}
async function empty(page) {
  await change(page).click()
  for (const name of NAMES) await expect(field(page, name)).toHaveValue('')
  await expect(section(page).getByRole('alert')).toHaveCount(0)
}

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test.describe(`at ${width}`, () => {
    test.use({ viewport: { width, height } })

    test('Cancel clears it and returns focus', async ({ page }) => {
      watch(page, 'a person who changes their mind about a new password')
      await open(page)
      await type(page)
      await section(page).getByRole('button', { name: 'Update password' }).click()
      await expect(section(page).getByRole('alert')).toHaveText('Passwords do not match')
      await section(page).getByRole('button', { name: 'Cancel' }).click()
      await expect(change(page)).toBeFocused()
      await empty(page)
    })

    test('a saved password closes it, clears it and returns focus', async ({ page }) => {
      await open(page)
      await type(page, ['old-pass-1', 'new-pass-1', 'new-pass-1'])
      await section(page).getByRole('button', { name: 'Update password' }).click()
      await expect(section(page).getByText('Password updated')).toBeVisible()
      await expect(change(page)).toBeFocused({ timeout: 5000 })
      await empty(page)
    })

    test('an empty current password is asked for and nothing is sent', async ({ page }) => {
      await open(page)
      await type(page, ['', 'new-pass-1', 'new-pass-1'])
      await section(page).getByRole('button', { name: 'Update password' }).click()
      await expect(section(page).getByRole('alert')).toHaveText('Enter your current password.')
      await expect(field(page, 'Current password')).toBeFocused()
      expect(await page.evaluate(() => window.__UIL4B_TEST_AUTH__.calls.filter((c) => /assword|eauth/.test(JSON.stringify(c))).length)).toBe(0)
    })
  })
}

test('leaving the section clears it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await type(page)
  await page.locator('#settab-accessibility').click()
  await expect(section(page)).toBeHidden()
  for (const name of NAMES) await expect(field(page, name)).toHaveCount(0)
  await page.locator('#settab-account').click()
  await empty(page)
})

test('Back to the settings list on a phone clears it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free' })
  await go(page, '/settings')
  await page.locator('#settab-account').click()
  await change(page).click()
  await type(page)
  await page.goBack()
  await expect(section(page)).toBeHidden()
  for (const name of NAMES) await expect(field(page, name)).toHaveCount(0)
  await page.locator('#settab-account').click()
  await empty(page)
})

for (const next of [null, { uid: 'test-uid-next', email: 'next.person@uil4b.test' }]) {
  test(`${next ? 'another account' : 'a sign-out'} clears it`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page)
    await type(page)
    await page.evaluate((to) => { const auth = window.__UIL4B_TEST_AUTH__; if (to) auth.switchTo(to); else auth.signOutNow() }, next)
    await expect.poll(() => page.locator('input[type="password"]').evaluateAll((all) => all.map((el) => el.value).join(''))).toBe('')
    if (next) await empty(page)
  })
}

test.describe('the reset link', () => {
  test.use({ viewport: { width: 390, height: 664 } })
  const takes = (page, ms) => page.evaluate((wait) => { window.__UIL4B_TEST_AUTH__.delays.passwordReset = wait }, ms)
  const link = (page) => section(page).getByRole('button', { name: /password reset link|Sending/ })
  const sent = (page) => section(page).getByText('Reset link sent.')

  test('focus stays on the link while it sends and after', async ({ page }) => {
    watch(page, 'someone who forgot their password and uses a keyboard')
    await open(page)
    await takes(page, 600)
    await link(page).focus()
    await page.keyboard.press('Enter')
    await expect(link(page)).toHaveText('Sending…')
    await expect(link(page)).toBeFocused()
    await expect(sent(page)).toBeVisible()
    await expect(link(page)).toBeFocused()
  })

  test('one press sends one email, held down or pressed again while it sends', async ({ page }) => {
    await open(page)
    await takes(page, 300)
    const sends = () => page.evaluate(() => window.__UIL4B_TEST_AUTH__.calls.filter((c) => (c.name || c) === 'sendPasswordResetEmail').length)
    await link(page).focus()
    await page.keyboard.down('Enter')
    for (let i = 0; i < 12; i++) { await page.keyboard.down('Enter'); await page.waitForTimeout(80) }
    await page.keyboard.up('Enter')
    await expect(sent(page)).toBeVisible()
    expect(await sends()).toBe(1)
    await link(page).evaluate((el) => { el.click(); el.click() })
    await page.waitForTimeout(700)
    expect(await sends()).toBe(2)
  })

  test('an answer that comes after Cancel says nothing on a new form', async ({ page }) => {
    await open(page)
    await takes(page, 1200)
    await link(page).click()
    await section(page).getByRole('button', { name: 'Cancel' }).click()
    await change(page).click()
    await expect(link(page)).toHaveText('Email me a password reset link')
    await page.waitForTimeout(1800)
    await expect(sent(page)).toHaveCount(0)
  })

  test('a refused send says so and can be tried again', async ({ page }) => {
    await open(page)
    await link(page).click()
    await expect(section(page).getByRole('alert')).toContainText('could not be sent')
    await takes(page, 50)
    await link(page).click()
    await expect(sent(page)).toBeVisible()
  })
})
