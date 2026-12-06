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
  test(`font pair uses and current CSS at ${width}px`, async ({ page }) => {
    watch(page, 'font pair preview')
    await page.setViewportSize({ width, height: 900 })
    await clipboard(page)
    await go(page, '/create/font-pair')
    const preview = page.locator('[data-tool-id="font-pair"]')
    for (const [label, w, h] of [['Website hero', 1440, 810], ['Article', 960, 1200], ['App screen', 390, 844], ['Letterforms', 960, 720]]) await choose(page, preview, label, w, h)
    const copy = preview.getByRole('button', { name: 'Copy pair CSS', exact: true })
    await copy.click()
    const before = await page.evaluate(() => window.previewClipboard)
    expect(before).toContain('--font-heading:')
    await page.locator('#fpr-text-stage').fill('Collect from the side entrance')
    await expect(preview.locator('.tpf-scene')).toContainText('Collect from the side entrance')
    if (width < 768) await page.locator('.fpr-pill').filter({ hasText: 'Heading' }).click()
    await page.getByRole('button', { name: /^Heading weight:/ }).click()
    const option = page.getByRole('listbox', { name: 'Heading weight', exact: true }).locator('[role="option"]:not([aria-selected="true"])').first()
    const weight = await option.getAttribute('data-value')
    await option.click()
    if (width < 768) await page.getByRole('button', { name: 'Close heading family' }).click()
    await expect(preview.locator('.tpf-scene h1')).toHaveCSS('font-weight', weight)
    await copy.click()
    await expect.poll(() => page.evaluate(() => window.previewClipboard)).toContain(`--weight-heading: ${weight};`)
    expect(await page.evaluate(() => window.previewClipboard)).not.toBe(before)
    await page.evaluate(() => { window.failPreviewCopy = true })
    await copy.click()
    await expect(preview.locator('.tp-status')).toContainText(/failed|could not|try again/i)
    await expect(preview.locator('.tpf-scene')).toContainText('Collect from the side entrance')
  })
}
