// GRADIENT ON A PHONE: SMALL FAULTS.
//
// 1. One Copy says "Copied" once: on the button, with one hidden status for a screen reader and no
//    toast. A refused clipboard still toasts.
// 2. In the full preview on a narrow phone, the scene picker shows the scene's name.
// 3. Opening "Random settings" on a short phone does not scroll the page.
//
// BREAK: pass no `quiet` from copyCode (test 1 sees a toast); drop the narrow-dock rule in
// gradient-preview-dialog.css (test 2); drop preventScroll on the tray's focus (test 3).
import { test, expect } from './base.js'
import { go, watch, openGradientControls } from './helpers.js'
import { openRandomSettings } from './gradient-controls.js'

const arrive = async (page, who) => {
  watch(page, who)
  await go(page, '/create/gradient')
  await expect(page.locator('.grd-stage')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

test.describe('Gradient copy on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] })

  test('one tap says Copied once, with no toast', async ({ page }) => {
    await arrive(page, 'a designer copying CSS on a phone')
    await page.locator('.grd-dock-copy').click()
    await expect(page.locator('.grd-dock-copy')).toHaveText('Copied')
    await expect(page.locator('.grd-copy-note')).toHaveCount(1)
    await expect(page.locator('.grd-copy-note')).toHaveText('Copied')
    await expect(page.locator('.toast').filter({ hasText: 'Copied' })).toHaveCount(0)
  })

  test('with the sheet open, only the sheet button says Copied', async ({ page }) => {
    await arrive(page, 'a designer copying CSS from the controls sheet')
    await openGradientControls(page)
    await page.locator('.grd-sheet .grd-code').getByRole('button', { name: /^Copy/ }).first().click()
    await expect(page.locator('.grd-copy-note')).toHaveText('Copied')
    await expect(page.locator('.grd-dock-copy')).not.toHaveText('Copied')
    await expect(page.locator('.toast').filter({ hasText: 'Copied' })).toHaveCount(0)
  })

  test('a refused clipboard still says so', async ({ page }) => {
    await arrive(page, 'a designer whose browser refuses the clipboard')
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refused')) }, configurable: true })
      document.execCommand = () => false
    })
    await page.locator('.grd-dock-copy').click()
    await expect(page.locator('.toast').filter({ hasText: 'Failed to copy' })).toBeVisible()
  })
})

for (const [w, h] of [[360, 640], [320, 568]]) {
  test.describe(`Gradient preview at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })

    test('the scene picker shows the scene name in full', async ({ page }) => {
      await arrive(page, 'a designer choosing a preview scene')
      await page.getByRole('button', { name: /^Preview/ }).first().click()
      const name = page.locator('.gpv .ps-pick-n')
      await expect(name).toHaveText('Hero')
      const cut = await name.evaluate((e) => e.scrollWidth - e.clientWidth)
      const width = await name.evaluate((e) => e.getBoundingClientRect().width)
      expect(width, 'the name has room').toBeGreaterThan(20)
      expect(cut, 'the name is not cut off').toBeLessThanOrEqual(1)
    })
  })
}

test.describe('Gradient Random settings at 390x560', () => {
  test.use({ viewport: { width: 390, height: 560 }, hasTouch: true, isMobile: true })

  test('opening it does not scroll the page', async ({ page }) => {
    await arrive(page, 'a designer opening Random settings on a short phone')
    await openRandomSettings(page)
    await expect(page.locator('.grd-tune-tray')).toBeFocused()
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })
})
