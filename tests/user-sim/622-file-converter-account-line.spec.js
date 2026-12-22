// /create/file-converter signed out on a phone: the account needed to download is
// named beside the file picker.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'a shop owner converting a photo on a phone'
const ROUTE = '/create/file-converter'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

test('the account line is beside the picker in every mode, before any file', async ({ page }) => {
  watch(page, PERSONA)
  await go(page, ROUTE)
  for (const mode of await page.getByRole('tab').all()) {
    await mode.tap()
    await expect(page.locator('.fc-mode:not([hidden]) .fc-drop-account')).toHaveText('Downloading needs a free account.')
  }
})

