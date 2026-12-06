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

import { setSeed } from './palette-helpers.js'
for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`Palette destinations share adjusted colours and CSS at ${width}px`, async ({ page }) => {
    const narrow = width < 768
    await setup(page, '/create/palette?c=1f3a5f,4a7fb0,e8833a,f2efe9,0e1a2b', width, height)
    for (const [label, w, h] of [['Website hero', 1440, 810], ['Product page', 1440, 900], ['App screen', 390, 844], ['Email', 600, 800]]) {
      await selectUse(page, label, narrow)
      await frame(page, w, h)
      const css = await copy(page, 'Copy CSS variables')
      expect(css).toContain('--color-primary:')
      expect(css).toContain('@media (prefers-color-scheme: dark)')
    }
    await selectUse(page, 'Website hero', narrow)
    const before = await copy(page, 'Copy CSS variables')
    const paintedBefore = await shell(page).locator('.tap-palette').getAttribute('style')
    await setSeed(page, '#226644')
    const after = await copy(page, 'Copy CSS variables')
    expect(after).not.toBe(before)
    await expect(shell(page).locator('.tap-palette')).not.toHaveAttribute('style', paintedBefore)
    const primary = await page.locator('.plb-hex').first().innerText()
    expect(after.toUpperCase()).toContain(primary.toUpperCase())
    await failedCopy(page, 'Copy CSS variables')
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    await selectUse(page, 'Product page', narrow)
    await page.getByLabel('Product colour role').selectOption('accent')
    const garment = shell(page).locator('.rc')
    await expect(garment).toHaveAttribute('data-role', 'accent')
    await selectUse(page, 'App screen', narrow)
    await page.getByLabel('Form state').selectOption('selected')
    await expect(shell(page).locator('.tap-palette-check')).toHaveAttribute('data-selected', 'true')
  })
}
