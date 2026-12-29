// Change email starts again every time the section or the account is left.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'

const section = (page) => page.locator('#set-account')
const edit = (page) => section(page).getByRole('button', { name: 'Edit email' })
const address = (page) => section(page).getByLabel('New email address')
const password = (page) => section(page).getByLabel('Your password')
const save = (page) => section(page).getByRole('button', { name: 'Save' })
const TO = 'new.address@uil4b.test'

async function fill(page) {
  await edit(page).click()
  await address(page).fill(TO)
  await section(page).getByRole('button', { name: 'Next' }).click()
  await password(page).fill('typed-pass-1')
}
async function open(page, opts) {
  await signIn(page, { plan: 'free', ...opts })
  await go(page, '/settings?section=account')
  await fill(page)
}
async function fresh(page) {
  await edit(page).click()
  await expect(address(page)).toBeVisible()
  await expect(password(page)).toHaveCount(0)
  await address(page).fill(TO)
  await section(page).getByRole('button', { name: 'Next' }).click()
  await expect(password(page)).toHaveValue('')
}
const away = async (page) => { await page.locator('#settab-accessibility').click(); await expect(section(page)).toBeHidden() }
const back = (page) => page.locator('#settab-account').click()

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('leaving the section starts it again', async ({ page }) => {
    watch(page, 'a person who leaves an email change half done')
    await open(page)
    await away(page)
    await expect(page.locator('input[type="password"]')).toHaveCount(0)
    await back(page)
    await fresh(page)
  })

  test('another account starts it again', async ({ page }) => {
    await open(page)
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.switchTo({ uid: 'test-uid-next', email: 'next.person@uil4b.test' }))
    await expect(section(page)).toContainText('next.person@uil4b.test')
    await fresh(page)
  })

  test('a change on its way still finishes after the section is left', async ({ page }) => {
    await open(page)
    await page.evaluate(() => { window.__UIL4B_TEST_AUTH__.delays.reauthenticate = 1500 })
    await save(page).click()
    await away(page)
    await expect(page.locator('input[type="password"]').first()).toHaveValue('')
    await expect.poll(() => page.evaluate(() => window.__UIL4B_TEST_AUTH__.mail.length)).toBe(1)
    await back(page)
    await expect(section(page).getByText(`Confirmation link sent to ${TO}`)).toBeVisible()
    await fresh(page)
  })

  test('another account sees nothing of a change still on its way', async ({ page }) => {
    await open(page)
    await page.evaluate(() => { window.__UIL4B_TEST_AUTH__.delays.reauthenticate = 1500 })
    await save(page).click()
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.switchTo({ uid: 'test-uid-next', email: 'next.person@uil4b.test' }))
    await expect(section(page)).toContainText('next.person@uil4b.test')
    await page.waitForTimeout(2200)
    await expect(section(page)).not.toContainText(TO)
    await expect(section(page).getByRole('alert')).toHaveCount(0)
    await fresh(page)
  })

  test('a refusal that comes after leaving is there to read, on an empty form', async ({ page }) => {
    await open(page, { authFail: { reauthenticateWithCredential: 'auth/wrong-password' } })
    await page.evaluate(() => { window.__UIL4B_TEST_AUTH__.delays.reauthenticate = 1200 })
    await save(page).click()
    await away(page)
    await page.waitForTimeout(1600)
    await back(page)
    await expect(section(page).getByRole('alert')).toBeVisible()
    await expect(password(page)).toHaveValue('')
  })

  test('a wrong password keeps the form open where it was', async ({ page }) => {
    await open(page, { authFail: { reauthenticateWithCredential: 'auth/wrong-password' } })
    await save(page).click()
    await expect(section(page).getByRole('alert')).toBeVisible()
    await expect(password(page)).toBeVisible()
    await section(page).getByRole('button', { name: 'Back' }).click()
    await expect(address(page)).toHaveValue(TO)
  })
})

test('Back to the settings list on a phone starts it again', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free' })
  await go(page, '/settings')
  await page.locator('#settab-account').click()
  await fill(page)
  await page.goBack()
  await expect(section(page)).toBeHidden()
  await expect(page.locator('input[type="password"]')).toHaveCount(0)
  await page.locator('#settab-account').click()
  await fresh(page)
})
