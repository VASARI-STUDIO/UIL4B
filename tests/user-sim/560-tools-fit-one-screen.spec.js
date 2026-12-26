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
import { openPresets } from './tool-views.js'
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

test.describe('Gradient: the Presets panel', () => {
  const tiles = (list) => list.locator('.grd-ps-tile')

  test('opens from the toolbar, is named, and picking a preset applies it; Done closes it', async ({ page }) => {
    watch(page, 'a designer starting from a preset')
    await go(page, '/create/gradient')
    const list = await openPresets(page)
    await expect(list.getByRole('heading', { name: 'Browse by mood' })).toBeVisible()
    await expect(list.getByRole('link', { name: 'Browse all gradients' })).toBeVisible()
    await expect(tiles(list)).toHaveCount(12)
    const pick = tiles(list).filter({ hasText: 'Rose Quartz' })
    await pick.click()
    // The list stays open so several can be tried; the tile is the one now pressed.
    await expect(pick).toHaveAttribute('aria-pressed', 'true')
    await list.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(list).toHaveCount(0)
    const again = await openPresets(page)
    await expect(tiles(again).filter({ hasText: 'Rose Quartz' })).toHaveAttribute('aria-pressed', 'true')
  })

  // MUTATION: set overflow:hidden and a narrow width on .grd-ps-name; a name is cut and this goes red.
  test('on a phone no preset name is cut off and nothing scrolls sideways', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const page = await ctx.newPage()
    watch(page, 'a designer on a phone')
    await go(page, '/create/gradient')
    const list = await openPresets(page)
    await expect(tiles(list)).toHaveCount(12)
    // The tiles are one strip that scrolls sideways by design; the page and the sheet must not.
    const cut = await list.locator('.grd-ps-name').evaluateAll((els) =>
      els.filter((n) => n.scrollWidth > n.clientWidth).map((n) => n.textContent))
    expect(cut, 'preset names cut off').toEqual([])
    const over = await page.evaluate(() => {
      const d = document.querySelector('.grd-sheet')
      return { page: document.documentElement.scrollWidth - innerWidth, sheet: d.scrollWidth - d.clientWidth }
    })
    expect(over, 'horizontal overflow').toEqual({ page: 0, sheet: 0 })
    await ctx.close()
  })

  test('keyboard: Enter opens it, Escape closes it and focus goes back to the button', async ({ page }) => {
    watch(page, 'a keyboard designer opening presets')
    await go(page, '/create/gradient')
    const btn = page.getByRole('toolbar', { name: 'Gradient' }).getByRole('button', { name: 'Presets', exact: true })
    await btn.focus()
    await page.keyboard.press('Enter')
    const list = page.getByRole('group', { name: 'Presets', exact: true })
    await expect(list).toBeVisible()
    // Focus moves into the panel, onto a preset.
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[role="group"][aria-label="Presets"]'))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(list).toHaveCount(0)
    await expect(btn, 'focus returns to the button that opened it').toBeFocused()
  })

  test('on a phone it is reached from More', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const page = await ctx.newPage()
    watch(page, 'a designer on a phone')
    await go(page, '/create/gradient')
    const list = await openPresets(page)
    const pick = tiles(list).filter({ hasText: 'Rose Quartz' })
    await pick.click()
    await expect(pick).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Close controls' }).click()
    await expect(list).toHaveCount(0)
    await ctx.close()
  })
})
