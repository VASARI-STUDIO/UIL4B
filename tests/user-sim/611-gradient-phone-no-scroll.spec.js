// GRADIENT ON A PHONE: THE PAGE FITS ONE SCREEN.
//
// Below 768 the stops, shape, fill, code and random settings each open in one bottom sheet, and the picture
// takes the room between the toolbar and the bottom row, so the page itself has nothing to scroll.
//
// At 390x844 and 360x740, sheet closed and sheet open: the document is no taller than the window
// (1px of rounding allowed), nothing scrolls sideways, and the controls are not in the page flow.
//
// MUTATION (proved red): the stage-fit rule undone, `.grd .grd-stage { height: 900px !important }`
// -> both "sheet closed" tests and both "sheet open" tests go red on the page height.
import { test, expect } from './base.js'
import { go, watch, openGradientControls } from './helpers.js'
import { openRandomSettings, startLinear } from './gradient-controls.js'

test.beforeEach(({ page }) => startLinear(page))

const SCREENS = [[390, 844], [360, 740]]

for (const [w, h] of SCREENS) {
  test.describe(`Gradient at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })

    const measure = (page) => page.evaluate(() => ({
      docH: document.documentElement.scrollHeight,
      winH: window.innerHeight,
      sideways: document.documentElement.scrollWidth - window.innerWidth,
      panelInPage: !!document.querySelector('.grd-side') || [...document.querySelectorAll('.grd-st')].some((e) => !e.closest('.grd-sheet')),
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
      await expect(page.locator('.grd-sheet .grd-st').first()).toBeVisible()
      const m = await measure(page)
      expect(m.docH, `the page is ${m.docH - m.winH}px taller than the window`).toBeLessThanOrEqual(m.winH + 1)
      expect(m.sideways, 'the page scrolls sideways').toBeLessThanOrEqual(0)
    })
  })
}

// THE OPEN SHEET LEAVES THE PICTURE ROOM.
//
// With a sheet open the picture shrinks above it and the sheet's body scrolls inside. The bottom row steps
// aside while a sheet is open and is back, with the picture at its closed height, once it closes.
// The design keeps at least 52 of picture above a sheet on screens under 640 high, with the tab bar in view.
const FIT = [[320, 568, 72], [360, 740, 96], [390, 560, 52], [390, 844, 96]]

for (const [w, h, floor] of FIT) {
  test.describe(`Gradient sheet room at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })

    test(`the open sheet leaves at least ${floor}px of stage, the page does not scroll, and closing restores the bottom row and the stage`, async ({ page }) => {
      watch(page, `a designer on a ${w}x${h} phone opening the controls`)
      await go(page, '/create/gradient')
      await expect(page.locator('.grd-sheet-pill')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const state = () => page.evaluate(() => {
        const vis = (s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0 }
        const st = document.querySelector('.grd-stage').getBoundingClientRect()
        const sh = document.querySelector('.grd-sheet')
        return {
          stageH: Math.round(st.height), stageTop: st.top, stageBottom: st.bottom,
          sheetTop: sh ? sh.getBoundingClientRect().top : null,
          row: vis('.grd-modes'),
          docH: document.documentElement.scrollHeight, winH: window.innerHeight,
        }
      })
      const before = await state()
      await openGradientControls(page)
      const open = await state()
      const visible = Math.min(open.stageBottom, open.sheetTop) - Math.max(open.stageTop, 0)
      expect(visible, `stage visible above the sheet (${Math.round(visible)}px)`).toBeGreaterThanOrEqual(floor)
      expect(open.docH, 'the page scrolls with the sheet open').toBeLessThanOrEqual(open.winH + 1)

      await page.keyboard.press('Escape')
      await expect(page.locator('.grd-sheet')).toHaveCount(0)
      const after = await state()
      expect(before.row, 'the bottom row is there with the sheet closed').toBe(true)
      expect(after.row, 'the bottom row is back').toBe(true)
      expect(Math.abs(after.stageH - before.stageH), `closed stage ${before.stageH}px before, ${after.stageH}px after`).toBeLessThanOrEqual(1)
    })
  })
}

test.describe('Gradient bottom row behind the open sheet', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('a tap where Copy CSS was meets the sheet, and the button is live again after close', async ({ page }) => {
    watch(page, 'a designer tapping where Copy CSS was, with a sheet open')
    await go(page, '/create/gradient')
    await expect(page.locator('.grd-sheet-pill')).toBeVisible()
    const copy = page.getByRole('button', { name: 'Copy CSS', exact: true })
    const at = await copy.boundingBox()
    await openGradientControls(page)
    await expect(copy, 'no Copy CSS behind the sheet').toHaveCount(0)
    const met = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.grd-sheet'), [at.x + at.width / 2, at.y + at.height / 2])
    expect(met, 'the sheet covers where Copy CSS was').toBe(true)
    await page.locator('.grd-sheet-x').tap()
    await expect(page.locator('.grd-sheet')).toHaveCount(0)
    await expect(page.locator('.grd-sheet-pill'), 'focus is on the Stops button').toBeFocused()
    await expect(copy, 'Copy CSS is back').toBeEnabled()
  })
})

// RANDOM SETTINGS ARE A SHEET TOO, AND LEAVE THE PICTURE THE SAME ROOM.
test.describe('Gradient Random settings sheet at 390x560', () => {
  test.use({ viewport: { width: 390, height: 560 }, hasTouch: true, isMobile: true })

  test('the Random settings sheet leaves at least 52px of stage above it', async ({ page }) => {
    watch(page, 'a designer opening Random settings on a short phone')
    await go(page, '/create/gradient')
    await openRandomSettings(page)
    await expect(page.locator('.grd-sheet .grd-gen'), 'the settings are in the sheet').toBeVisible()
    const visible = await page.evaluate(() => {
      const st = document.querySelector('.grd-stage').getBoundingClientRect()
      const sh = document.querySelector('.grd-sheet').getBoundingClientRect()
      return Math.min(st.bottom, sh.top) - Math.max(st.top, 0)
    })
    expect(visible, `stage visible above the sheet (${Math.round(visible)}px)`).toBeGreaterThanOrEqual(52)
  })
})
