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
  test(`scale destinations and CSS at ${width}px`, async ({ page }) => {
    watch(page, 'type scale destination preview')
    await page.setViewportSize({ width, height: 900 })
    await clipboard(page)
    await go(page, '/create/type-scale')
    const preview = page.locator('[data-tool-id="type-scale"]')
    for (const [label, w, h] of [['Website page', 1440, 900], ['App screen', 390, 844], ['Reading page', 960, 1200], ['Scale proof', 960, 1200]]) await choose(page, preview, label, w, h)
    await choose(page, preview, 'Website page', 1440, 900)
    const copy = preview.getByRole('button', { name: 'Copy scale CSS', exact: true })
    await copy.click()
    const before = await page.evaluate(() => window.previewClipboard)
    expect(before).toContain('--text-base:')
    const heading = preview.locator('.tps-scene h1')
    const oldSize = await heading.evaluate(el => getComputedStyle(el).fontSize)
    if (width < 768) await page.locator('.tl-dock .tsc-dock-ratio').click()
    const base = page.getByRole('slider', { name: 'Base font size in pixels', exact: true })
    await base.focus()
    await page.keyboard.press('ArrowRight')
    if (width < 768) await page.locator('#tsc-sheet').getByRole('button', { name: 'Done', exact: true }).click()
    await expect.poll(() => heading.evaluate(el => getComputedStyle(el).fontSize)).not.toBe(oldSize)
    await copy.click()
    await expect.poll(() => page.evaluate(() => window.previewClipboard)).not.toBe(before)
    await page.evaluate(() => { window.failPreviewCopy = true })
    await copy.click()
    await expect(preview.locator('.tp-status')).toContainText(/failed|could not|try again/i)
  })
}
