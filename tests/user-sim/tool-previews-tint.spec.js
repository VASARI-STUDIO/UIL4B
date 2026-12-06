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
  test(`Tint destinations read the selected ramp and copy all scales at ${width}px`, async ({ page }) => {
    const narrow = width < 768
    await setup(page, '/create/tint', width, height)
    for (const [label, w, h] of [['Class page', 1440, 900], ['App controls', 390, 844], ['Dark panel', 960, 720]]) {
      await selectUse(page, label, narrow)
      await frame(page, w, h)
      expect(await copy(page, 'Copy CSS scales')).toContain('--tint-600:')
    }
    await selectUse(page, 'Class page', narrow)
    const before = await copy(page, 'Copy CSS scales')
    const paintedBefore = await shell(page).locator('.tap-tint').getAttribute('style')
    await page.getByLabel('Base colour 1 hex', { exact: true }).fill('#226644')
    await page.getByLabel('Base colour 1 hex', { exact: true }).press('Tab')
    const after = await copy(page, 'Copy CSS scales')
    expect(after).not.toBe(before)
    await expect(shell(page).locator('.tap-tint')).not.toHaveAttribute('style', paintedBefore)
    await expect(page.locator('.tap-tint-source')).toContainText('#226644')
    const pageColour = after.match(/--tint-50: (#[0-9a-f]{6})/i)[1]
    expect(await shell(page).locator('.tap-tint').evaluate(el => el.style.background)).toBe(await page.evaluate(hex => {
      const el = document.createElement('div'); el.style.background = hex; return el.style.background
    }, pageColour))
    await failedCopy(page, 'Copy CSS scales')
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    await page.getByRole('button', { name: 'Add a colour', exact: true }).click()
    const multiple = await copy(page, 'Copy CSS scales')
    expect(multiple).toContain('--tint-1-600:')
    expect(multiple).toContain('--tint-2-600:')
    await expect(page.locator('.tt-cell')).toHaveCount(11)
  })
}
