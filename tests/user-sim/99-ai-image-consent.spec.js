// Before anything is uploaded to the Alt Text tool, the page says the image
// goes to Google Gemini and links to the Terms section that says what the
// provider may do with it.
import { test, expect } from './base.js'
import { accountReady, go, signIn } from './helpers.js'

for (const width of [390, 1440]) {
  test(`${width}px: the Gemini notice is visible under the dropzone and describes it`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await signIn(page, { plan: 'free' })
    await go(page, '/create/alt-text')
    await accountReady(page)

    const notice = page.locator('#alt-ai-consent')
    await expect(notice).toBeVisible()
    await expect(notice).toContainText('sent to Google Gemini')
    await expect(notice).not.toContainText('Google may use them')
    await expect(notice.locator('a')).toHaveAttribute('href', '/terms#terms-s8')

    const zone = page.locator('.alt-dropzone')
    await expect(zone).toHaveAttribute('aria-describedby', 'alt-ai-consent')
    const [n, z] = [await notice.boundingBox(), await zone.boundingBox()]
    // The notice is a caption under the drop box (outside it, so no control sits inside another), read before any upload.
    expect(n.y, 'the notice sits under the dropzone').toBeGreaterThanOrEqual(z.y + z.height - 1)
    expect(n.y - (z.y + z.height), 'and close to it').toBeLessThanOrEqual(40)
  })
}
