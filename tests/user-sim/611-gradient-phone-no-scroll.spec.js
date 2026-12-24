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
import { openRandomSettings } from './gradient-controls.js'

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

// THE OPEN SHEET LEAVES THE STAGE ROOM, AND THE DOCK BEHIND IT IS INERT.
//
// The sheet has no 340px floor: with it open at least 96px of the stage show above it (72px at 340 and
// narrower), and its body scrolls inside. On the short screens the type bar and preview bar step aside while
// it is open (html.grd-sheet-tight) and are back, with the stage at its closed height, once it closes.
// Hand-checked from measurements: 320x568 sheet 333 / stage 104; 360x740 336/150; 390x560 333/96; 390x844 440/150.
//
// BREAK: put `--grd-sheet-max` back on its old floor in GradientGenerator.jsx (a 340px minimum instead of
// `Math.min(sheetMax, avail - stageMin)`); the stage-room test goes red at 320x568 and 390x560. Drop the
// `dock.setAttribute('inert', '')` line from the sheet-open layout effect; the dock test goes red.
const FIT = [[320, 568, 72], [360, 740, 96], [390, 560, 96], [390, 844, 96]]

for (const [w, h, floor] of FIT) {
  test.describe(`Gradient sheet room at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })

    test(`the open sheet leaves at least ${floor}px of stage, the page does not scroll, and closing restores the bars and the stage`, async ({ page }) => {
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
          type: vis('.grd-geometry-bar'), preview: vis('.grd-preview-bar'),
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
      expect(after.type, 'the type bar is back').toBe(before.type)
      expect(after.preview, 'the preview bar is back').toBe(before.preview)
      expect(Math.abs(after.stageH - before.stageH), `closed stage ${before.stageH}px before, ${after.stageH}px after`).toBeLessThanOrEqual(1)
    })
  })
}

test.describe('Gradient dock behind the open sheet', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the dock is inert while the sheet is open, the sheet covers it, and it is live again after close', async ({ page }) => {
    watch(page, 'a designer tapping the dock behind the open sheet')
    await go(page, '/create/gradient')
    await expect(page.locator('.grd-sheet-pill')).toBeVisible()
    const dock = page.locator('.tl-dock')
    await expect(dock, 'the dock is live before').not.toHaveAttribute('inert', /.*/)
    await openGradientControls(page)
    await expect(dock).toHaveAttribute('inert', '')
    await expect(dock).toHaveAttribute('aria-hidden', 'true')
    // The sheet stands over the dock, so a finger where Copy was meets the sheet, never Copy.
    const met = await dock.locator('button', { hasText: /^Copy/ }).first().evaluate((el) => {
      const b = el.getBoundingClientRect()
      return !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('.grd-sheet')
    })
    expect(met, 'the sheet covers the dock').toBe(true)
    await page.locator('.grd-sheet-x').tap()
    await expect(page.locator('.grd-sheet')).toHaveCount(0)
    await expect(dock).not.toHaveAttribute('inert', /.*/)
    await expect(dock).not.toHaveAttribute('aria-hidden', /.*/)
    await expect(page.locator('.grd-sheet-pill'), 'focus is on the pill').toBeFocused()
    await expect(dock.getByRole('button', { name: /^Copy/ }).first(), 'the dock is live again').toBeEnabled()
  })
})

// TAPPING CONTROLS WITH THE RANDOM TRAY OPEN COLLAPSES THE TRAY AND KEEPS THE STAGE.
//
// BREAK: drop the tray collapse from the Controls tap in GradientGenerator.jsx; the tray count stays 1 and the
// sheet fits the stage badly at this height, so both assertions go red.
test.describe('Gradient Controls with the Random tray open at 390x560', () => {
  test.use({ viewport: { width: 390, height: 560 }, hasTouch: true, isMobile: true })

  test('tapping Controls collapses the tray and keeps at least 96px of stage above the sheet', async ({ page }) => {
    watch(page, 'a designer with the Random tray open tapping Controls on a short phone')
    await go(page, '/create/gradient')
    await openRandomSettings(page)
    await expect(page.locator('.grd-tune-tray'), 'the tray is open first').toBeVisible()
    await openGradientControls(page)
    await expect(page.locator('.grd-tune-tray'), 'the tray is collapsed').toHaveCount(0)
    const visible = await page.evaluate(() => {
      const st = document.querySelector('.grd-stage').getBoundingClientRect()
      const sh = document.querySelector('.grd-sheet').getBoundingClientRect()
      return Math.min(st.bottom, sh.top) - Math.max(st.top, 0)
    })
    expect(visible, `stage visible above the sheet (${Math.round(visible)}px)`).toBeGreaterThanOrEqual(96)
  })
})
