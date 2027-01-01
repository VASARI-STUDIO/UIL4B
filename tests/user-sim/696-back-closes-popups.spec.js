// A PHONE'S BACK BUTTON CLOSES THE SIGN-IN OR PRO POPUP BEFORE WHAT IS UNDER IT.
//
// Sign-in runs against the auth double, which answers when a spec tells it to.
// It does not show how long the real service or its window takes.
//
// What breaks it, in the source:
//   - the useBackOnPhone call in LoginPopup.jsx: Back closes the sheet under the popup
//   - `controlRef` on its AuthForm: Back on the password closes the popup
//   - the useCloseOnBack call in ProUpgradeModal.jsx, with `back: false` on its dialog: Back closes the editor under the popup
import { test, expect } from './base.js'
import { go, watch, signIn, continueWithEmail, openChosenDialog, overlaysSettled } from './helpers.js'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } })

const PERSONA = 'someone on a phone pressing Back with a popup open'
const here = (page) => { const u = new URL(page.url()); return u.pathname + u.search }
const overlays = (page) => page.evaluate(() => (history.state?.__overlays || []).length)
const popup = (page) => page.locator('.ui-login')
const sheet = (page) => page.locator('.lbry-sheet-layer [role="dialog"]')
const email = (page) => popup(page).locator('#ui-login-email')
const password = (page) => popup(page).locator('#ui-login-password')
// Community and Discover load the sign-in code late, so wait for the double first.
const holdSignIn = async (page, ms) => {
  await page.waitForFunction(() => !!window.__UIL4B_TEST_AUTH__)
  await page.evaluate((wait) => { window.__UIL4B_TEST_AUTH__.delays.signIn = wait }, ms)
}
const logIn = (page) => page.evaluate(() => [...document.querySelectorAll('button, a')]
  .find((el) => el.getClientRects().length && /^\s*log in\s*$/i.test(el.textContent)).click())

async function sheetWithSignIn(page) {
  await go(page, '/info')
  await go(page, '/discover/gradients')
  await page.locator('.lbry-filtersbtn').first().tap()
  await expect(sheet(page)).toBeVisible()
  await expect.poll(() => overlays(page)).toBe(1)
  await logIn(page)
  await expect(popup(page)).toBeVisible()
  await expect.poll(() => overlays(page), 'the popup has its own entry').toBe(2)
}

for (const size of [{ width: 390, height: 664 }, { width: 390, height: 600 }, { width: 360, height: 640 }]) {
  test(`sign-in over a sheet at ${size.width}x${size.height}: Back closes the popup, then the sheet, then leaves`, async ({ page }) => {
    watch(page, PERSONA)
    await page.setViewportSize(size)
    await sheetWithSignIn(page)
    await page.goBack()
    await expect(popup(page)).toHaveCount(0)
    await expect(sheet(page)).toBeVisible()
    await page.goBack()
    await expect(sheet(page)).toBeHidden()
    expect(here(page)).toBe('/discover/gradients')
    await page.goBack()
    await expect.poll(() => here(page)).toBe('/info')
  })
}

test('sign-in opened from the menu sheet: Back closes it and stays on the page', async ({ page }) => {
  watch(page, PERSONA)
  await openChosenDialog(page)
  await expect(popup(page)).toBeVisible()
  await expect.poll(() => overlays(page)).toBe(1)
  await page.goBack()
  await expect(popup(page)).toHaveCount(0)
  expect(here(page)).toBe('/learn/help')
})

test('Back on the password goes to the email, still typed, and Back again closes the popup', async ({ page }) => {
  watch(page, PERSONA)
  await sheetWithSignIn(page)
  await email(page).fill('someone@example.test')
  await continueWithEmail(page, popup(page))
  await page.goBack()
  await expect(password(page)).toHaveCount(0)
  await expect(email(page)).toHaveValue('someone@example.test')
  await expect.poll(() => overlays(page), 'the popup took its entry back').toBe(2)
  await page.goBack()
  await expect(popup(page)).toHaveCount(0)
  await expect(sheet(page)).toBeVisible()
})

for (const way of ['password', 'Google']) {
  test(`Back while a ${way} sign-in is running changes nothing, and the sign-in finishes`, async ({ page }) => {
    watch(page, PERSONA)
    await signIn(page, { plan: 'free', lateSignIn: true })
    await sheetWithSignIn(page)
    await holdSignIn(page, 2500)
    if (way === 'password') {
      await continueWithEmail(page, popup(page))
      await password(page).fill('a-long-test-password')
      await password(page).press('Enter')
    } else {
      await popup(page).locator('.auth-google-btn').click()
    }
    await expect(popup(page).getByRole('button', { name: 'Close' })).toBeDisabled()
    for (let i = 0; i < 2; i += 1) {
      await page.goBack()
      await expect.poll(() => overlays(page), 'the popup took its entry back').toBe(2)
      await expect(popup(page)).toBeVisible()
    }
    await expect(popup(page)).toHaveCount(0, { timeout: 10_000 })
    expect(await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signedIn)).toBe(true)
    await expect(sheet(page)).toBeVisible()
    await expect.poll(() => overlays(page)).toBe(1)
    expect(here(page)).toBe('/discover/gradients')
  })
}

async function finish(page, { create = false } = {}) {
  if (create) await popup(page).getByRole('button', { name: /create one$/i }).click()
  await email(page).fill('new.person@uil4b.test')
  await continueWithEmail(page, popup(page))
  await password(page).fill('a-long-test-password')
  await password(page).press('Enter')
  await expect(popup(page)).toHaveCount(0, { timeout: 15_000 })
}

// Long enough for a step back still on its way to undo the page change.
async function staysOn(page, where) {
  await expect.poll(() => here(page)).toBe(where)
  await overlaysSettled(page, 'the sign-in popup')
  await page.waitForTimeout(600)
  expect(here(page)).toBe(where)
  await expect(popup(page)).toHaveCount(0)
}

test('a new account made in the popup lands on onboarding and stays there', async ({ page }) => {
  watch(page, PERSONA)
  await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
  await go(page, '/create/type-scale')
  await logIn(page)
  await finish(page, { create: true })
  await staysOn(page, '/onboarding')
})

test('signing in to pay stays on checkout with the plan that was chosen', async ({ page }) => {
  watch(page, PERSONA)
  await signIn(page, { plan: 'free', lateSignIn: true })
  await go(page, '/plans')
  await go(page, '/checkout?plan=monthly')
  await page.locator('main').getByRole('button', { name: /log in|sign in|account/i }).first().click()
  await expect(popup(page)).toBeVisible()
  const at = here(page)
  await finish(page)
  await staysOn(page, at)
  expect(at).toContain('plan=monthly')
})

test('signing in on a page that needs an account opens that page', async ({ page }) => {
  watch(page, PERSONA)
  await signIn(page, { plan: 'free', lateSignIn: true })
  await go(page, '/info')
  await go(page, '/projects')
  await logIn(page)
  await finish(page)
  await staysOn(page, '/projects')
  await page.goBack()
  await expect.poll(() => here(page)).toBe('/info')
})

// ── The Pro popup ────────────────────────────────────────────────────────────

const editor = (page) => page.locator('.ied-ground')
const pro = (page) => page.getByRole('dialog', { name: 'Mix any ends and corners', exact: true })

async function proOverEditor(page) {
  await signIn(page, { plan: 'free' })
  await go(page, '/info')
  await go(page, '/create/icons')
  await page.locator('.ig .ic').first().click()
  await expect(editor(page)).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => overlays(page)).toBe(1)
  await page.getByRole('radiogroup', { name: 'Corners' }).getByRole('radio', { name: /^Sharp/ }).click()
  await expect(pro(page)).toBeVisible()
  await expect.poll(() => overlays(page), 'the Pro popup has its own entry').toBe(2)
}

test('Pro popup over the icon editor: Back closes the popup, then the editor', async ({ page }) => {
  watch(page, PERSONA)
  await proOverEditor(page)
  await page.goBack()
  await expect(pro(page)).toBeHidden()
  await expect(editor(page)).toBeVisible()
  await expect.poll(() => overlays(page)).toBe(1)
  await page.goBack()
  await expect(editor(page)).toBeHidden()
  expect(new URL(page.url()).pathname).toBe('/create/icons')
})

test('See all plans in the Pro popup opens Plans, and Back returns to the tool without it', async ({ page }) => {
  watch(page, PERSONA)
  await proOverEditor(page)
  await pro(page).getByRole('link', { name: 'See all plans' }).click()
  await staysOn(page, '/plans')
  await page.goBack()
  await expect.poll(() => new URL(page.url()).pathname).toBe('/create/icons')
  await expect(pro(page)).toBeHidden()
})

test('on a computer Back leaves the page, as before', async ({ page }) => {
  watch(page, 'someone on a laptop')
  await page.setViewportSize({ width: 1280, height: 800 })
  await go(page, '/info')
  await go(page, '/discover/gradients')
  await logIn(page)
  await expect(popup(page)).toBeVisible()
  expect(await overlays(page)).toBe(0)
  await page.goBack()
  await expect.poll(() => here(page)).toBe('/info')
})
