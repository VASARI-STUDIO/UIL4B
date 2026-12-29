// When something fails or a search finds nothing, the page says what happened in
// plain words and offers one way on.
import { test, expect } from './base.js'
import { accountReady, go, signIn, watch } from './helpers.js'

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

// BREAK: in AltTextGenerator.jsx put back `HTTP ${r.status}`.
test('alt text that fails says so without a status code', async ({ page }) => {
  watch(page, 'someone whose alt text could not be written')
  await signIn(page, { plan: 'free' })
  await page.route('**/api/ai**', (route) => (route.request().method() === 'POST'
    ? route.fulfill({ status: 500, contentType: 'application/json', body: '{}' })
    : route.fallback()))
  await go(page, '/create/alt-text')
  await accountReady(page)
  const picture = Buffer.from(await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200
    const x = c.getContext('2d'); x.fillStyle = '#1c40f2'; x.fillRect(0, 0, 320, 200)
    return c.toDataURL('image/png').split(',')[1]
  }), 'base64')
  await page.locator('.alt-dropzone input[type="file"]').setInputFiles([{ name: 'one.png', mimeType: 'image/png', buffer: picture }])
  const row = page.locator('.alt-row').first()
  await row.getByRole('button', { name: 'Write', exact: true }).click()
  await expect(row).toContainText('The service isn’t answering. Wait a minute, then try again.')
  await expect(row).not.toContainText('HTTP')
  await expect(row.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('alt.png') })
})

// BREAK: in Feedback.jsx show `receipt.subject` whatever it holds.
test('a report with no subject shows no inbox label once it fails', async ({ page }) => {
  watch(page, 'someone whose feature request did not send')
  await page.route('**/api/support**', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
  await go(page, '/feedback?type=feature')
  await page.locator('.fb-panel textarea').fill('Please add a grid tool.')
  await page.locator('.fb-panel button[type="submit"]').click()
  await expect(page.locator('.fb-receipt')).toContainText('Not sent yet')
  await expect(page.locator('.fb-receipt')).not.toContainText('Submission')
  await page.screenshot({ path: test.info().outputPath('report.png') })
})

// BREAK: in HelpCentre.jsx put the second Contact support link back.
test('a help search with no match offers support once and clears itself', async ({ page }) => {
  watch(page, 'someone searching help for a word that is not there')
  await go(page, '/learn/help')
  const box = page.getByRole('searchbox')
  await box.fill('zzqx')
  await expect(page.getByText('Nothing matches “zzqx”')).toBeVisible()
  await expect(page.locator('main').getByRole('link', { name: 'Contact support' })).toHaveCount(1)
  const clear = page.getByRole('button', { name: 'Clear search' })
  await expect(clear).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: test.info().outputPath('help.png') })
  await clear.tap()
  await expect(box).toHaveValue('')
  await expect(page.locator('h1')).toBeFocused()
})

// BREAK: in Credits.jsx take the "Show all credits" button out.
test('a credits search with no match brings the full list back in one press', async ({ page }) => {
  watch(page, 'someone looking for a licence that is not listed')
  await go(page, '/credits')
  const box = page.locator('.crd-search-input')
  await box.fill('zzqx')
  await expect(page.locator('.crd-search-status')).toHaveText('Nothing here matches “zzqx”.')
  const all = page.getByRole('button', { name: 'Show all credits' })
  await expect(all).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: test.info().outputPath('credits.png') })
  await all.focus()
  await page.keyboard.press('Enter')
  await expect(box).toHaveValue('')
  await expect(box).toBeFocused()
  await expect(all).toHaveCount(0)
})

// BREAK: in meshFormats.js put back "it does not start with the GLB signature".
test('a file that is not a 3D model is refused in plain words', async ({ page }) => {
  watch(page, 'someone opening the wrong file')
  await go(page, '/create/3d-converter')
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'chair.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('not a model') })
  const error = page.getByTestId('v3d-error')
  await expect(error).toContainText('chair.glb could not be read as GLB: what is inside is not GLB. Export it from your 3D app again, or choose another file.')
  await expect(error).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: test.info().outputPath('model.png') })
})
