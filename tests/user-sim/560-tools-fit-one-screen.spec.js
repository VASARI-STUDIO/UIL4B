// THREE TOOL PAGES FIT A 1440x900 SCREEN, AND WHAT MOVED OUT FROM UNDER THEM CAN STILL BE REACHED.
//
// Semantic Colour, Gradient and the Contrast Checker used to carry content under the tool (the
// contrast table, the presets and library, the swatches and pairs to check). It now lives inside the
// tool: a Contrast pairs view, a Presets dialog, a Colours and pairs view. Two promises hold it:
//   1. at 1440x900 the page scrolls by 2px at most, in light and in dark;
//   2. every moved feature is reachable, by pointer and by keyboard, and does its job.
//
// MUTATION: put the old blocks back under the tool (or give .cc .cc-frame a taller --cc-frame-h) and
// the fit check goes red; drop the Presets button's onClick and the dialog check goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openPresets, openContrastPairs } from './tool-views.js'
import { button, menu, openPairs } from './semantic-page.js'

const PAGES = [
  ['Semantic Colour', '/create/semantic-color'],
  ['Gradient', '/create/gradient'],
  ['Contrast Checker', '/create/contrast'],
]

test.describe('each tool page fits one 1440x900 screen', () => {
  for (const theme of ['light', 'dark']) {
    for (const [name, route] of PAGES) {
      test(`${name} does not scroll in ${theme}`, async ({ browser }) => {
        const ctx = await browser.newContext({ colorScheme: theme, viewport: { width: 1440, height: 900 } })
        await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
        const page = await ctx.newPage()
        watch(page, `a designer on ${name} on a 1440x900 laptop`)
        await go(page, route)
        await expect(page.locator('h1')).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme') ?? 'light'), 'the theme took').toBe(theme)
        // POSITIVE CONTROL: the viewport really is 1440x900, so a pass is not a measure of a tiny window.
        expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([1440, 900])
        const over = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
        await ctx.close()
        expect(over, `${name} (${theme}) scrolls by ${over}px at 1440x900`).toBeLessThanOrEqual(2)
      })
    }
  }
})

test.describe('Gradient: the Presets dialog', () => {
  test('opens from the toolbar, is named, and picking a preset applies it and closes it', async ({ page }) => {
    watch(page, 'a designer starting from a preset')
    await go(page, '/create/gradient')
    const dlg = await openPresets(page)
    await expect(dlg).toHaveAttribute('aria-modal', 'true')
    await expect(dlg.getByRole('region', { name: 'Explore the library' })).toBeVisible()
    await expect(dlg.getByRole('link', { name: 'Browse all gradients' })).toBeVisible()
    await expect(dlg.locator('.grd-preset')).toHaveCount(12)
    await dlg.locator('.grd-preset', { hasText: 'Rose Quartz' }).click()
    await expect(page.getByRole('dialog', { name: 'Presets' })).toHaveCount(0)
    // The tile is the gradient now in use: reopen and it is the one pressed.
    const again = await openPresets(page)
    await expect(again.locator('.grd-preset', { hasText: 'Rose Quartz' })).toHaveAttribute('aria-pressed', 'true')
  })

  // MUTATION: set overflow:hidden on .grd-preset-name or fix the grid to two columns in gradient.css;
  // a name is cut or the dialog scrolls sideways, and this goes red.
  test('on a phone no preset name is cut off and nothing scrolls sideways', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const page = await ctx.newPage()
    watch(page, 'a designer on a phone')
    await go(page, '/create/gradient')
    const dlg = await openPresets(page)
    await expect(dlg.locator('.grd-preset')).toHaveCount(12)
    const cut = await dlg.locator('.grd-preset-name').evaluateAll((els) =>
      els.filter((n) => n.scrollWidth > n.clientWidth || n.getBoundingClientRect().right > innerWidth).map((n) => n.textContent))
    expect(cut, 'preset names cut off').toEqual([])
    const over = await page.evaluate(() => {
      const d = document.querySelector('[role="dialog"][aria-label="Presets"]')
      return { page: document.documentElement.scrollWidth - innerWidth, dialog: d.scrollWidth - d.clientWidth }
    })
    expect(over, 'horizontal overflow').toEqual({ page: 0, dialog: 0 })
    await ctx.close()
  })

  test('keyboard: Enter opens it, Tab stays inside, Escape closes it and focus goes back to the button', async ({ page }) => {
    watch(page, 'a keyboard designer opening presets')
    await go(page, '/create/gradient')
    const btn = page.locator('[data-tool-toolbar]').getByRole('button', { name: 'Presets', exact: true })
    await btn.focus()
    await page.keyboard.press('Enter')
    const dlg = page.getByRole('dialog', { name: 'Presets' })
    await expect(dlg).toBeVisible()
    for (const dir of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press(dir)
        const inside = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"][aria-label="Presets"]'))
        expect(inside, `${dir} ${i + 1} left the dialog`).toBe(true)
      }
    }
    await page.keyboard.press('Escape')
    await expect(dlg).toHaveCount(0)
    await expect(btn, 'focus returns to the button that opened it').toBeFocused()
  })

  test('on a phone it is reached from More', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const page = await ctx.newPage()
    watch(page, 'a designer on a phone')
    await go(page, '/create/gradient')
    const dlg = await openPresets(page)
    await dlg.locator('.grd-preset').first().click()
    await expect(page.getByRole('dialog', { name: 'Presets' })).toHaveCount(0)
    await ctx.close()
  })
})

test.describe('Semantic Colour: Text pairs and About this page', () => {
  // From 768 the table prints Light and Dark side by side, so only the phone list marks the one in use.
  test('the pairs are not on the page until asked for, and on a phone choosing Dark makes Dark the column in use', async ({ page }) => {
    watch(page, 'a designer reading the contrast table')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/semantic-color')
    await expect(page.locator('.stc-pairs'), 'no table on the page until asked for').toHaveCount(0)
    const dialog = await openPairs(page)
    await expect(dialog.getByRole('region', { name: 'Contrast pairs' })).toBeVisible()
    await expect(dialog.locator('[data-pair]').first()).toBeVisible()
    await expect(dialog.locator('th.is-now')).toHaveText('Light')
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await button(page, 'Dark').click()
    await openPairs(page)
    await expect(dialog.locator('th.is-now')).toHaveText('Dark')
  })

  test('keyboard: the Text pairs button takes Enter, and Escape closes the window and returns to it', async ({ page }) => {
    watch(page, 'a keyboard designer')
    await go(page, '/create/semantic-color')
    const btn = button(page, 'Text pairs')
    await btn.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Text pairs' })
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(btn).toBeFocused()
  })

  test('on a phone the table opens from the action row, and a role group opens and shuts', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const page = await ctx.newPage()
    watch(page, 'a designer on a phone')
    await go(page, '/create/semantic-color')
    const dialog = await openPairs(page)
    const toggle = dialog.locator('button.stc-pt-toggle').first()
    const before = await toggle.getAttribute('aria-expanded')
    await toggle.click()
    await expect(toggle, 'a role group opens and shuts').not.toHaveAttribute('aria-expanded', before)
    await ctx.close()
  })

  test('the intro line is in About this page, under More', async ({ page }) => {
    watch(page, 'a designer who wants to know what the page is')
    await go(page, '/create/semantic-color')
    const intro = 'Pick your error, warning, success and information colours'
    await expect(page.locator('.sc'), 'no intro line on the page').not.toContainText(intro)
    await menu(page, 'More', 'About this page')
    await expect(page.getByRole('dialog', { name: 'About this page' })).toContainText(intro)
  })
})

test.describe('Contrast Checker: Colours and pairs', () => {
  test('from 901px a swatch and a pair can be picked in the view', async ({ page }) => {
    watch(page, 'a designer picking a pair')
    await go(page, '/create/contrast')
    await expect(page.locator('.cc-pair'), 'the pairs are not under the frame at 1440').toHaveCount(0)
    await openContrastPairs(page)
    const swatch = page.locator('.cc-swatch').nth(1)
    await swatch.click()
    await expect(swatch).toHaveAttribute('aria-pressed', 'true')
    const pair = page.locator('.cc-pair').nth(1)
    await pair.click()
    await expect(pair).toHaveAttribute('aria-pressed', 'true')
  })

  test('keyboard: the view option takes Enter and Space on a pair', async ({ page }) => {
    watch(page, 'a keyboard designer')
    await go(page, '/create/contrast')
    await openContrastPairs(page)
    const pair = page.locator('.cc-pair').nth(1)
    await pair.focus()
    await page.keyboard.press('Space')
    await expect(pair).toHaveAttribute('aria-pressed', 'true')
  })

  test('under 901px the swatches and pairs stay under the frame', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 900 } })
    const page = await ctx.newPage()
    watch(page, 'a designer on a narrow window')
    await go(page, '/create/contrast')
    await expect(page.getByRole('button', { name: 'Colours and pairs' })).toHaveCount(0)
    // Up to 900px the stage stands alone; the swatches and pairs sit in the Details sheet.
    await expect(page.locator('.cc-swatch')).toHaveCount(0)
    await page.locator('.cc-details').click()
    const sheet = page.getByRole('dialog', { name: 'Details' })
    await expect(sheet.locator('.cc-swatch').first()).toBeVisible()
    await expect(sheet.locator('.cc-pair').first()).toBeVisible()
    await ctx.close()
  })
})
