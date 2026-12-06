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
  test(`Contrast uses preserve the exact pair at ${width}px`, async ({ page }) => {
    const narrow = width < 768
    await setup(page, '/create/contrast?fg=222222&bg=ffffff', width, height)
    for (const [label, w, h] of [['App screen', 390, 844], ['Article', 960, 1200], ['Website hero', 1440, 810], ['Type specimen', 960, 720]]) {
      await selectUse(page, label, narrow)
      await frame(page, w, h)
      const value = await copy(page, label === 'Type specimen' ? 'Copy result' : 'Copy CSS pair')
      expect(value).toContain('#222222')
      expect(value.toUpperCase()).toContain('#FFFFFF')
    }
    await selectUse(page, 'App screen', narrow)
    await page.locator('#cc-fg').fill('#777777')
    await expect(shell(page).locator('.tap-contrast')).toHaveCSS('color', 'rgb(119, 119, 119)')
    const css = await copy(page, 'Copy CSS pair')
    expect(css).toContain('--color-text: #777777')
    expect(css).toContain('below WCAG 2.2 AA')
    await failedCopy(page, 'Copy CSS pair')
    await selectUse(page, 'Type specimen', narrow)
    const result = await copy(page, 'Copy result')
    expect(result).toContain('Normal text, AA 4.5:1: Fail')
    expect(result).toContain('Large text, AA 3:1: Pass')
    await expect(shell(page).locator('.tap-contrast-results')).toContainText('Normal text, AA: Fail')
    await failedCopy(page, 'Copy result')
  })
}
