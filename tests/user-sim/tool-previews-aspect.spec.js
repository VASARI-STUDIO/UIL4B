import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

// Status: not run. Chromium cannot be launched in this sandbox.
const shell = page => page.locator('.tp-shell')
async function selectUse(page, label, narrow) {
  const copies = await page.evaluate(() => window.previewCopies.length)
  if (narrow && await shell(page).getByRole('button', { name: 'Back to uses' }).isVisible()) {
    await shell(page).getByRole('button', { name: 'Back to uses' }).click()
  }
  const button = shell(page).getByRole('navigation', { name: 'Preview uses' }).getByRole('button', { name: label, exact: true })
  await button.focus()
  await page.keyboard.press('Enter')
  if (narrow) await expect(shell(page).getByRole('heading', { name: label, exact: true })).toBeFocused()
  else await expect(button).toHaveAttribute('aria-current', 'true')
  expect(await page.evaluate(() => window.previewCopies.length)).toBe(copies)
}
async function frame(page, width, height) {
  const viewport = shell(page).locator('.tp-viewport')
  await expect(viewport).toHaveAttribute('data-logical-width', String(width))
  await expect(viewport).toHaveAttribute('data-logical-height', String(height))
  await expect.poll(async () => Number(await viewport.getAttribute('data-fit-scale'))).toBeGreaterThan(0)
  const bounds = await viewport.boundingBox()
  expect(Math.abs(bounds.width / bounds.height - width / height)).toBeLessThan(0.003)
}
async function setup(page, route, width, height) {
  watch(page, 'designer checking live tool previews')
  await page.setViewportSize({ width, height })
  await page.addInitScript(() => {
    window.previewCopies = []
    window.previewCopyFails = false
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async value => {
        if (window.previewCopyFails) throw new Error('Clipboard refused')
        window.previewCopies.push(value)
      },
    } })
    localStorage.setItem('vs-t', 'light')
  })
  await go(page, route)
  await expect(shell(page)).toBeVisible()
}
async function copy(page, name) {
  await shell(page).getByRole('button', { name, exact: true }).click()
  await expect(shell(page).locator('.tp-status')).toHaveText('Export complete.')
  return page.evaluate(() => window.previewCopies.at(-1))
}
async function failedCopy(page, name) {
  const before = await page.evaluate(() => window.previewCopies.length)
  await page.evaluate(() => { window.previewCopyFails = true })
  await shell(page).getByRole('button', { name, exact: true }).click()
  await expect(shell(page).locator('.tp-status')).toContainText('Export failed.')
  expect(await page.evaluate(() => window.previewCopies.length)).toBe(before)
  await page.evaluate(() => { window.previewCopyFails = false })
  await copy(page, name)
}

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`Aspect destinations and live exports at ${width}px`, async ({ page }) => {
    const narrow = width < 768
    await setup(page, '/create/aspect-ratio', width, height)
    await selectUse(page, 'Video frame', narrow)
    await frame(page, 1920, 1080)
    expect(await copy(page, 'Copy size')).toBe('1920 \u00d7 1080')
    await selectUse(page, 'Social canvas', narrow)
    await frame(page, 1080, 1350)
    await page.getByLabel('Width in pixels', { exact: true }).fill('1200')
    await frame(page, 1200, 1350)
    await expect(shell(page).locator('.tap-aspect')).toContainText('1200')
    expect(await copy(page, 'Copy size')).toBe('1200 \u00d7 1350')
    await selectUse(page, 'Print sheet', narrow)
    await frame(page, 2480, 3508)
    expect(await copy(page, 'Copy physical size')).toBe('209.97 \u00d7 297.01 mm at 300 PPI')
    await page.getByLabel('Pixels per inch').fill('150')
    await expect(shell(page).locator('.tap-aspect')).toContainText('419.95')
    expect(await copy(page, 'Copy physical size')).toBe('419.95 \u00d7 594.02 mm at 150 PPI')
    await page.getByLabel('Pixels per inch').fill('')
    await expect(shell(page).getByRole('button', { name: 'Copy physical size' })).toBeDisabled()
    await page.getByLabel('Pixels per inch').fill('300')
    await failedCopy(page, 'Copy physical size')
    await selectUse(page, 'Social canvas', narrow)
    await frame(page, 1200, 1350)
    await failedCopy(page, 'Copy size')
    await page.getByLabel('Width in pixels', { exact: true }).fill('0')
    await expect(page.getByRole('status').filter({ hasText: 'Enter positive, finite dimensions' })).toBeVisible()
    await page.getByLabel('Width in pixels', { exact: true }).fill('1200')
    await expect(shell(page)).toBeVisible()
  })
}
