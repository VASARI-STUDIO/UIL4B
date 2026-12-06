// Status: not run. Chromium cannot be launched in this batch sandbox.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

for (const width of [390, 1440]) {
  test(`alt text destinations preserve edits at ${width}px`, async ({ page }) => {
    watch(page, 'an editor preparing image alternative text')
    await page.setViewportSize({ width, height: 900 })
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => {
      window.previewCopy = ''
      window.failCopy = false
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async text => { if (window.failCopy) throw new Error('Clipboard unavailable'); window.previewCopy = text },
      } })
      const click = HTMLAnchorElement.prototype.click
      HTMLAnchorElement.prototype.click = function () {
        if (this.download === 'alt-text.csv') { window.previewCsv = fetch(this.href).then(r => r.text()); return }
        return click.call(this)
      }
    })
    let calls = 0
    await page.route('**/api/ai', route => {
      if (route.request().method() !== 'POST') return route.fulfill({ json: {} })
      calls++
      return route.fulfill({ json: { altText: 'Blue image block' } })
    })
    await go(page, '/create/alt-text')
    const png = await page.evaluate(() => {
      const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 200
      canvas.getContext('2d').fillRect(0, 0, 320, 200)
      return canvas.toDataURL().split(',')[1]
    })
    await page.locator('.alt-dropzone input').setInputFiles({ name: 'boat & crew.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
    await page.getByRole('button', { name: 'Write alt text (1)', exact: true }).click()
    const row = page.getByLabel('Alt text for boat & crew.png')
    await expect(row).toHaveValue('Blue image block')
    const preview = page.locator('[data-tool-id="alt-text"]')
    const select = async name => {
      if (width < 768 && await preview.getByRole('button', { name: 'Back to uses' }).isVisible()) await preview.getByRole('button', { name: 'Back to uses' }).click()
      await preview.getByRole('navigation').getByRole('button', { name, exact: true }).focus()
      await page.keyboard.press('Space')
    }
    await select('Website image')
    await expect(preview.locator('.tp-viewport')).toHaveAttribute('data-logical-width', '320')
    await expect(preview.locator('.tp-viewport')).toHaveAttribute('data-logical-height', '200')
    await row.fill('A boat & its "crew"')
    await expect(preview.locator('.atp-scene img')).toHaveAttribute('alt', 'A boat & its "crew"')
    await preview.getByRole('button', { name: 'Copy alt text', exact: true }).click()
    await expect.poll(() => page.evaluate(() => window.previewCopy)).toBe('A boat & its "crew"')
    await select('CMS field')
    await expect(preview.locator('.tp-viewport')).toHaveAttribute('data-logical-width', '960')
    await expect(preview.locator('.tp-viewport')).toHaveAttribute('data-logical-height', '600')
    await preview.getByRole('button', { name: 'Copy HTML img snippet' }).click()
    await expect.poll(() => page.evaluate(() => window.previewCopy)).toBe('<img src="./boat &amp; crew.png" alt="A boat &amp; its &quot;crew&quot;">')
    await page.evaluate(() => { window.failCopy = true })
    await preview.getByRole('button', { name: 'Copy HTML img snippet' }).click()
    await expect(preview.locator('.tp-status')).toContainText('Export failed')
    await page.getByLabel('Decorative image', { exact: true }).check()
    await page.evaluate(() => { window.failCopy = false })
    await preview.getByRole('button', { name: 'Copy HTML img snippet' }).click()
    await expect.poll(() => page.evaluate(() => window.previewCopy)).toBe('<img src="./boat &amp; crew.png" alt="">')
    await select('Image handoff')
    await expect(preview.locator('.tp-viewport')).toHaveAttribute('data-logical-height', '720')
    await preview.getByRole('button', { name: 'Download alt-text.csv' }).click()
    await expect.poll(() => page.evaluate(() => window.previewCsv)).toBe('filename,alt_text\n"boat & crew.png",""')
    expect(calls).toBe(1)
  })
}
