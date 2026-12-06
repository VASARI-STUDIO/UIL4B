import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

// Not run: Chromium cannot be launched in this sandbox.
async function clipboard(page) {
  await page.addInitScript(() => {
    window.previewClipboard = ''
    window.failPreviewCopy = false
    document.execCommand = () => false
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async text => {
        if (window.failPreviewCopy) throw new Error('Clipboard unavailable')
        window.previewClipboard = text
      },
    } })
  })
}
async function choose(page, preview, label, width, height) {
  const back = preview.getByRole('button', { name: 'Back to uses', exact: true })
  if (await back.isVisible()) await back.click()
  const button = preview.getByRole('navigation').getByRole('button', { name: label, exact: true })
  await button.focus()
  await page.keyboard.press('Enter')
  const viewport = preview.locator('.tp-viewport')
  await expect(viewport).toHaveAttribute('data-logical-width', String(width))
  await expect(viewport).toHaveAttribute('data-logical-height', String(height))
  await expect.poll(async () => Number(await viewport.getAttribute('data-fit-scale'))).toBeGreaterThan(0)
  const box = await viewport.boundingBox()
  expect(Math.abs(box.width / box.height - width / height)).toBeLessThan(0.002)
}

for (const width of [1440, 390]) {
  test(`selected font uses and CSS at ${width}px`, async ({ page }) => {
    watch(page, 'selected font preview')
    await page.setViewportSize({ width, height: 900 })
    await clipboard(page)
    await go(page, '/create/font-gallery')
    await page.locator('.fg-card-open').first().click()
    const dialog = page.getByRole('dialog')
    const preview = dialog.locator('[data-tool-id="font-gallery"]')
    for (const [label, w, h] of [['Page heading', 1440, 810], ['Reading text', 960, 1200], ['App labels', 390, 844], ['Letterforms', 960, 720]]) await choose(page, preview, label, w, h)
    const copy = preview.getByRole('button', { name: 'Copy font CSS', exact: true })
    await copy.click()
    const before = await page.evaluate(() => window.previewClipboard)
    expect(before).toContain('@import')
    await dialog.getByLabel('Scene text', { exact: true }).fill('Collect from the side entrance')
    await expect(preview.locator('.tpg-scene')).toContainText('Collect from the side entrance')
    const weightSelect = dialog.getByLabel('Scene weight')
    const current = await weightSelect.inputValue()
    const other = await weightSelect.locator('option').evaluateAll((options, current) => options.find(option => option.value !== current)?.value, current)
    expect(other, 'fixture family has more than one weight').toBeTruthy()
    await weightSelect.selectOption(other)
    await expect(preview.locator('.tpg-scene')).toHaveCSS('font-weight', other)
    await copy.click()
    await expect.poll(() => page.evaluate(() => window.previewClipboard)).toContain(`font-weight: ${other};`)
    expect(await page.evaluate(() => window.previewClipboard)).not.toBe(before)
    await page.evaluate(() => { window.failPreviewCopy = true })
    await copy.click()
    await expect(preview.locator('.tp-status')).toContainText(/failed|could not|try again/i)
    await expect(preview.locator('.tpg-scene')).toContainText('Collect from the side entrance')
  })
}
