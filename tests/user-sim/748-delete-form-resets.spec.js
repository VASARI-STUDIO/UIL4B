// The Delete account dialog starts again every time the section or the account is left.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'

const section = (page) => page.locator('#set-account')
const opener = (page) => section(page).getByRole('button', { name: 'Delete account' })
const dialog = (page) => page.getByRole('dialog', { name: /and everything in it/ })
const password = (page) => page.locator('#del-confirm-pw')
const confirm = (page) => dialog(page).getByRole('button', { name: 'Permanently delete' })
const hold = (page, ms) => page.evaluate((wait) => { window.__UIL4B_TEST_AUTH__.delays.reauthenticate = wait }, ms)

async function fill(page) {
  await opener(page).click()
  await dialog(page).getByLabel(/I understand/).check()
  await password(page).fill('typed-pass-1')
}
async function open(page, opts) {
  await signIn(page, { plan: 'free', ...opts })
  await go(page, '/settings?section=account')
  await fill(page)
}
async function fresh(page) {
  await expect(dialog(page)).toHaveCount(0)
  await opener(page).click()
  await expect(password(page)).toHaveValue('')
  await expect(dialog(page).getByLabel(/I understand/)).not.toBeChecked()
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
}
// The dialog covers the tabs, so the section is changed the way a shortcut or a link does it.
const away = async (page) => { await page.locator('#settab-accessibility').dispatchEvent('click'); await expect(section(page)).toBeHidden() }
const back = (page) => page.locator('#settab-account').click()
const scrolls = (page) => page.evaluate(() => getComputedStyle(document.documentElement).overflowY !== 'hidden')

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('leaving the section starts it again', async ({ page }) => {
    watch(page, 'a person who leaves Delete account half filled in')
    await open(page)
    await away(page)
    await expect(password(page)).toHaveCount(0)
    expect(await scrolls(page)).toBe(true)
    await back(page)
    await fresh(page)
  })

  test('another account starts it again', async ({ page }) => {
    await open(page)
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.switchTo({ uid: 'test-uid-next', email: 'next.person@uil4b.test' }))
    await expect(section(page)).toContainText('next.person@uil4b.test')
    expect(await scrolls(page)).toBe(true)
    await fresh(page)
  })

  test('another account sees nothing of a delete still on its way', async ({ page }) => {
    await open(page, { authFail: { reauthenticateWithCredential: 'auth/wrong-password' } })
    await hold(page, 1500)
    await confirm(page).click()
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.switchTo({ uid: 'test-uid-next', email: 'next.person@uil4b.test' }))
    await expect(section(page)).toContainText('next.person@uil4b.test')
    await page.waitForTimeout(2200)
    await expect(section(page).getByRole('alert')).toHaveCount(0)
    await fresh(page)
  })

  test('a refusal that comes after leaving is there to read, with an empty field', async ({ page }) => {
    await open(page, { authFail: { reauthenticateWithCredential: 'auth/wrong-password' } })
    await hold(page, 1200)
    await confirm(page).click()
    await away(page)
    await expect(password(page)).toHaveValue('')
    expect(await scrolls(page)).toBe(true)
    await page.waitForTimeout(1600)
    await back(page)
    await expect(dialog(page).getByRole('alert')).toBeVisible()
    await expect(password(page)).toHaveValue('')
    await page.keyboard.press('Escape')
    await fresh(page)
  })

  test('a delete on its way still finishes after the section is left', async ({ page }) => {
    let asked = 0
    await page.route('**/api/delete-account', (route) => { asked++; return route.fulfill({ json: { ok: true } }) })
    await open(page)
    await hold(page, 1200)
    await confirm(page).click()
    await away(page)
    await expect.poll(() => page.evaluate(() => window.__UIL4B_TEST_AUTH__.signedIn)).toBe(false)
    expect(asked).toBe(1)
    expect(await scrolls(page)).toBe(true)
  })

  test('a wrong password keeps the dialog open where it was', async ({ page }) => {
    await open(page, { authFail: { reauthenticateWithCredential: 'auth/wrong-password' } })
    await confirm(page).click()
    await expect(dialog(page).getByRole('alert')).toBeVisible()
    await expect(dialog(page).getByLabel(/I understand/)).toBeChecked()
    await dialog(page).getByRole('button', { name: 'Cancel' }).click()
    await fresh(page)
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 } })
  const enter = async (page, opts) => {
    await signIn(page, { plan: 'free', ...opts })
    await go(page, '/settings')
    await page.locator('#settab-account').click()
    await fill(page)
  }

  test('Back closes the dialog and starts it again', async ({ page }) => {
    await enter(page)
    await page.goBack()
    await expect(section(page)).toBeVisible()
    await fresh(page)
  })

  test('Back during a delete stays on the dialog until the answer comes', async ({ page }) => {
    await enter(page, { authFail: { reauthenticateWithCredential: 'auth/wrong-password' } })
    await hold(page, 2500)
    await confirm(page).click()
    await page.goBack()
    await expect(dialog(page)).toBeVisible()
    expect(new URL(page.url()).pathname).toBe('/settings')
    await expect(dialog(page).getByRole('alert')).toBeVisible()
    await page.goBack()
    await fresh(page)
  })
})
