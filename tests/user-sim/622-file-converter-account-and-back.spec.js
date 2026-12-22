// /create/file-converter signed out on a phone: the account needed to download is
// named beside the file picker, and Back on the sign-up sheet closes the sheet
// only, so the converted file is still there.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'a shop owner converting a photo on a phone'
const ROUTE = '/create/file-converter'
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64')

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

test('the account line is beside the picker in every mode, before any file', async ({ page }) => {
  watch(page, PERSONA)
  await go(page, ROUTE)
  for (const mode of await page.getByRole('tab').all()) {
    await mode.tap()
    await expect(page.locator('.fc-mode:not([hidden]) .fc-drop-account')).toHaveText('Downloading needs a free account.')
  }
})

test('Back closes the sign-up sheet, keeps the file, and leaves no entry behind', async ({ page }) => {
  watch(page, PERSONA)
  await go(page, '/tools')
  await go(page, ROUTE)
  await page.locator('.fc-mode:not([hidden]) .fc-drop input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: PNG })
  await page.getByRole('button', { name: /^Convert/ }).first().tap()
  const download = page.getByRole('button', { name: /^Download/ }).first()
  const sheet = page.getByRole('dialog')

  for (let attempt = 0; attempt < 2; attempt += 1) {
    await download.tap()
    await expect(sheet).toBeVisible()
    await page.goBack()
    await expect(sheet).toHaveCount(0)
    await expect(page).toHaveURL(/\/create\/file-converter$/)
    await expect(download).toBeVisible()
  }

  // Closed with its own button, the sheet takes its entry with it.
  await download.tap()
  await sheet.getByRole('button', { name: 'Close' }).tap()
  await expect(sheet).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/\/tools$/)
})
