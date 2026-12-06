// Status: not run. Chromium cannot be launched in this batch sandbox.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const width of [390, 1440]) {
  test(`emoji destinations and live Unicode at ${width}px`, async ({ page }) => {
    watch(page, 'a writer checking an emoji in text')
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => {
      window.previewCopy = ''
      window.failCopy = false
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async text => { if (window.failCopy) throw new Error('Clipboard unavailable'); window.previewCopy = text },
      } })
    })
    await go(page, '/create/emoji')
    const search = page.locator('input[type="search"]')
    await search.click()
    await search.fill('waving hand')
    await page.locator('.emoji-cell[title^="Details for ??"]').click()
    const dialog = page.getByRole('dialog', { name: /waving hand/i })
    const preview = dialog.locator('[data-tool-id="emoji"]')
    const select = async name => {
      if (width < 768 && await preview.getByRole('button', { name: 'Back to uses' }).isVisible()) await preview.getByRole('button', { name: 'Back to uses' }).click()
      const button = preview.getByRole('navigation').getByRole('button', { name, exact: true })
      await button.focus()
      await page.keyboard.press('Enter')
    }
    for (const [name, w, h] of [['Message', 390, 240], ['Button label', 640, 200], ['Text heading', 960, 240]]) {
      await select(name)
      await expect(preview.locator('.tp-viewport')).toHaveAttribute('data-logical-width', String(w))
      await expect(preview.locator('.tp-viewport')).toHaveAttribute('data-logical-height', String(h))
    }
    await dialog.getByLabel('Heading text').fill('Keep this note')
    await expect(preview.locator('.ep-heading')).toContainText('Keep this note')
    await dialog.getByRole('button', { name: 'Medium skin tone', exact: true }).click()
    await expect(preview.locator('.ep-glyph')).toHaveText('????')
    await preview.getByRole('button', { name: 'Copy emoji from preview' }).click()
    await expect.poll(() => page.evaluate(() => window.previewCopy)).toBe('????')
    await page.evaluate(() => { window.failCopy = true })
    await preview.getByRole('button', { name: 'Copy emoji from preview' }).click()
    await expect(preview.locator('.tp-status')).toContainText('Export failed')
    await expect(preview.locator('.ep-glyph')).toHaveText('????')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })
}
