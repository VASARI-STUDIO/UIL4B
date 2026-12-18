// GRADIENT ON A PHONE: THE PAGE FITS ONE SCREEN.
//
// Below 768 the controls panel and the code well live in a bottom sheet (the Controls pill), and the
// stage takes the room between the toolbar and the dock, so the page itself has nothing to scroll.
// Before that, the stacked page ran about 1500px at 390x844.
//
// At 390x844 and 360x740, sheet closed and sheet open: the document is no taller than the window
// (1px of rounding allowed), nothing scrolls sideways, and the controls are not in the page flow.
//
// MUTATION (proved red): the stage-fit rule undone, `.grd .grd-stage { height: 900px !important }`
// -> both "sheet closed" tests and both "sheet open" tests go red on the page height.
import { test, expect } from './base.js'
import { go, watch, openGradientControls } from './helpers.js'

const SCREENS = [[390, 844], [360, 740]]

for (const [w, h] of SCREENS) {
  test.describe(`Gradient at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })

    const measure = (page) => page.evaluate(() => ({
      docH: document.documentElement.scrollHeight,
      winH: window.innerHeight,
      sideways: document.documentElement.scrollWidth - window.innerWidth,
      panelInPage: !!document.querySelector('.grd-panel') && !document.querySelector('.grd-sheet .grd-panel'),
    }))

    const arrive = async (page) => {
      watch(page, `a designer on a ${w}x${h} phone`)
      await go(page, '/create/gradient')
      await expect(page.locator('.grd-sheet-pill')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
    }

    test('the page does not scroll with the sheet closed, and the controls are not in the page', async ({ page }) => {
      await arrive(page)
      await expect(page.locator('.grd-sheet')).toHaveCount(0)
      const m = await measure(page)
      expect(m.docH, `the page is ${m.docH - m.winH}px taller than the window`).toBeLessThanOrEqual(m.winH + 1)
      expect(m.sideways, 'the page scrolls sideways').toBeLessThanOrEqual(0)
      expect(m.panelInPage, 'the controls panel is in the page flow instead of the sheet').toBe(false)
    })

    test('the page does not scroll with the sheet open either, and the panel is inside the sheet', async ({ page }) => {
      await arrive(page)
      await openGradientControls(page)
      await expect(page.locator('.grd-sheet .grd-panel')).toBeVisible()
      const m = await measure(page)
      expect(m.docH, `the page is ${m.docH - m.winH}px taller than the window`).toBeLessThanOrEqual(m.winH + 1)
      expect(m.sideways, 'the page scrolls sideways').toBeLessThanOrEqual(0)
    })
  })
}
