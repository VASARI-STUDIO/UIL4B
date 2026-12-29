// The same picture added twice to Alt Text is listed once, so nobody pays for it twice.
import { test, expect } from './base.js'
import { accountReady, go, signIn, watch } from './helpers.js'

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

// BREAK: in AltTextGenerator.jsx set `const twin = null`.
test('a picture added twice is listed once and named, and a different one is still added', async ({ page }) => {
  watch(page, 'someone adding photos from a folder that holds a copy')
  await signIn(page, { plan: 'free' })
  await go(page, '/create/alt-text')
  await accountReady(page)
  const picture = async (colour) => Buffer.from(await page.evaluate((fill) => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200
    const x = c.getContext('2d'); x.fillStyle = fill; x.fillRect(0, 0, 320, 200)
    return c.toDataURL('image/png').split(',')[1]
  }, colour), 'base64')
  const input = page.locator('.alt-dropzone input[type="file"]')
  const blue = await picture('#1c40f2')
  await input.setInputFiles([
    { name: 'one.png', mimeType: 'image/png', buffer: blue },
    { name: 'copy.png', mimeType: 'image/png', buffer: blue },
  ])
  await expect(page.getByText('copy.png is the same picture as one.png, so it was not added')).toBeVisible({ timeout: 10000 })
  await expect(page.locator('.alt-row-ready')).toHaveCount(1)
  await page.locator('input[type="file"]').first().setInputFiles([{ name: 'red.png', mimeType: 'image/png', buffer: await picture('#c8452f') }])
  await expect(page.locator('.alt-row-ready')).toHaveCount(2)
})
