// Spec 244: matched toolbar controls, the phone dock gutter,
// the Back arrow and the Tints Pro cue.
//
// MUTATIONS (each should turn the named test red):
//   - put .tl-select back to its 12px radius in a toolbar          -> "toolbar controls share a height and a radius"
//   - put the dock padding back to var(--tl-pad)                   -> "Copy size keeps the page gutter"
//   - default ToolBack to /projects                                -> "Back goes to the tools index"
//   - hide .grd-pro-tag at 360                                     -> "Tints shows Pro at 360"
import { test, expect } from './base.js'
import { go, signIn, watch, openGradientControls } from './helpers.js'

test.describe('toolbar controls share a height and a radius', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the toolbar buttons and selects on the type tools line up', async ({ page }) => {
    watch(page, 'designer scanning a toolbar')
    for (const route of ['/create/palette', '/create/type-scale', '/create/font-pair']) {
      await go(page, route)
      const rows = await page.evaluate(() => [...document.querySelectorAll('[data-tool-toolbar] .tl-btn, [data-tool-toolbar] .tl-select')]
        .filter((el) => el.offsetWidth > 0)
        .map((el) => ({ h: Math.round(el.getBoundingClientRect().height), r: parseFloat(getComputedStyle(el).borderTopLeftRadius) > 17 })))
      expect(rows.length, route).toBeGreaterThan(1)
      expect(new Set(rows.map((r) => r.h)).size, `${route}: one height`).toBe(1)
      expect(new Set(rows.map((r) => r.r)).size, `${route}: one corner (pill)`).toBe(1)
    }
  })
})

test.describe('360px', () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true })

  test('Copy size keeps the page gutter', async ({ page }) => {
    watch(page, 'designer on a small phone')
    await go(page, '/create/aspect-ratio')
    const b = await page.getByRole('button', { name: 'Copy size' }).boundingBox()
    expect(b.x, 'left gutter').toBeGreaterThanOrEqual(16)
    expect(360 - (b.x + b.width), 'right gutter').toBeGreaterThanOrEqual(16)
  })

  test('Tints shows Pro at 360', async ({ page }) => {
    watch(page, 'free designer at 360')
    await signIn(page, { plan: 'free' })
    await go(page, '/create/gradient')
    await openGradientControls(page)
    const button = page.getByRole('button', { name: 'Tints of stop 1 (Pro)', exact: true })
    await expect(button).toBeVisible()
    await expect.poll(() => button.evaluate((el) => el.innerText.trim())).toBe('Pro')
  })
})

test.describe('Back', () => {
  test('Back goes to the tools index', async ({ page }) => {
    watch(page, 'designer leaving a tool')
    await go(page, '/create/palette')
    await go(page, '/create/aspect-ratio')
    const back = page.locator('[data-tool-toolbar]').getByRole('link', { name: 'Back to all tools' })
    await expect(back).toHaveAttribute('href', '/tools')
    await back.click()
    await expect(page).toHaveURL(/\/tools$/)
  })
})
