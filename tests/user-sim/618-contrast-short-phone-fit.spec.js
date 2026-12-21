// CONTRAST CHECKER, SHORT PHONES FIT WITHOUT SCROLLING (CON-05).
//
// The preview frame used to keep a fixed 320px floor, so on 320x640, 360x740 and 390x740 the page scrolled to
// reach the dock. Now the floor is peek + dock height + 2 (peek 96px, 72px at 340 wide and under) and a short
// phone (<=767 wide, <=700 tall) tightens its gaps, ratio strip (64px) and hides the ratio note.
// 320x568 may still scroll a few px (the peek floor wins). 390x844 keeps the old frame (>= 320).
//
// BREAK: restore src/pages/ContrastChecker.jsx (FRAME_MIN_PHONE = 320 in useFitFrame) and the end of
// src/styles/pages/contrast.css from origin/main 802dcc7b2; the page scrolls at 320x640, 360x740 and 390x740
// and the no-scroll, dock-in-viewport and peek assertions fail.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PALETTE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220']
const URL = '/create/contrast?fg=0B0C0E&bg=F59E0B&from=palette&fgRole=near-black&bgRole=secondary'

const open = async (browser, { width, height }, theme, saved) => {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, colorScheme: theme })
  await ctx.addInitScript(([t, colors, withPalette]) => {
    try { localStorage.setItem('vs-t', t) } catch { /* private mode */ }
    if (withPalette) {
      localStorage.setItem('vs-current-design', JSON.stringify({
        palette: { base: colors[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors },
      }))
    }
  }, [theme, PALETTE, saved])
  const page = await ctx.newPage()
  watch(page, `a ${width}x${height} phone, ${theme}, ${saved ? 'saved palette' : 'no palette'}`)
  await go(page, saved ? URL : '/create/contrast?fg=0B0C0E&bg=F59E0B')
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.cc .ps-dock')).toBeVisible()
  await expect(page.locator('html'), 'the theme under test is applied').toHaveAttribute('data-theme', theme)
  await page.waitForTimeout(150) // frame height is set in a layout effect plus one resize pass
  return { ctx, page }
}

const measure = (page) => page.evaluate(() => {
  const dock = document.querySelector('.cc .ps-dock').getBoundingClientRect()
  const frame = document.querySelector('.cc .cc-frame').getBoundingClientRect()
  return {
    sh: document.documentElement.scrollHeight, ih: window.innerHeight,
    dockTop: dock.top, dockBottom: dock.bottom, dockLeft: dock.left, dockRight: dock.right, iw: window.innerWidth,
    peek: dock.top - frame.top, frameH: frame.height,
  }
})

const SHORT = [{ width: 320, height: 640 }, { width: 360, height: 740 }, { width: 390, height: 740 }]

test.describe('Contrast fits short phones', () => {
  for (const vp of SHORT) {
    for (const theme of ['light', 'dark']) {
      for (const saved of [false, true]) {
        test(`${vp.width}x${vp.height} ${theme}, ${saved ? 'with' : 'without'} a saved palette: no scroll, dock in view, peek kept`, async ({ browser }) => {
          const { ctx, page } = await open(browser, vp, theme, saved)
          const m = await measure(page)
          expect(m.sh, `scrollHeight ${m.sh} in innerHeight ${m.ih}`).toBeLessThanOrEqual(m.ih + 1)
          expect(m.dockTop, 'dock top inside the viewport').toBeGreaterThanOrEqual(0)
          expect(m.dockBottom, 'dock bottom inside the viewport').toBeLessThanOrEqual(m.ih + 0.5)
          expect(m.dockLeft).toBeGreaterThanOrEqual(0)
          expect(m.dockRight).toBeLessThanOrEqual(m.iw + 0.5)
          expect(m.peek, `preview peek ${m.peek}`).toBeGreaterThanOrEqual((vp.width <= 340 ? 72 : 96) - 1)

          // Inputs, ratio and pass/fail are on screen (not just in the DOM).
          for (const sel of ['.cc-hex-input', '.cc-ratio-num', '.cc-ratio-verdict']) {
            const boxes = await page.locator(`.cc ${sel}`).evaluateAll((els) => els
              .map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
              .map((r) => ({ t: r.top, b: r.bottom, l: r.left, r: r.right })))
            expect(boxes.length, `${sel} rendered`).toBeGreaterThan(0)
            for (const b of boxes) {
              expect(b.t, `${sel} top`).toBeGreaterThanOrEqual(0)
              expect(b.b, `${sel} bottom`).toBeLessThanOrEqual(m.ih)
              expect(b.l).toBeGreaterThanOrEqual(0)
              expect(b.r).toBeLessThanOrEqual(m.iw + 0.5)
            }
          }
          await expect(page.locator('.cc .cc-hex-input').first()).toBeVisible()
          await expect(page.locator('.cc .cc-ratio-num')).toBeVisible()
          await expect(page.locator('.cc .cc-ratio-verdict')).toBeVisible()

          const targets = await page.locator('.cc .ps-dock button:visible').evaluateAll((els) => els.map((e) => {
            const r = e.getBoundingClientRect()
            return { name: e.getAttribute('aria-label') || e.textContent.trim(), w: r.width, h: r.height }
          }))
          expect(targets.length, 'dock has buttons').toBeGreaterThan(0)
          for (const t of targets) {
            expect(t.w, `${t.name} width`).toBeGreaterThanOrEqual(43.5)
            expect(t.h, `${t.name} height`).toBeGreaterThanOrEqual(43.5)
          }
          await ctx.close()
        })
      }
    }
  }

  test('320x568 may scroll a little, but the peek is kept', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 320, height: 568 }, 'light', true)
    const m = await measure(page)
    expect(m.sh - m.ih, `scroll ${m.sh - m.ih}px`).toBeLessThanOrEqual(12)
    expect(m.peek, `peek ${m.peek}`).toBeGreaterThanOrEqual(71)
    await ctx.close()
  })

  test('390x844 keeps the frame at or above the old 320px floor', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 390, height: 844 }, 'light', true)
    const m = await measure(page)
    expect(m.frameH, `frame ${m.frameH}`).toBeGreaterThanOrEqual(320)
    await ctx.close()
  })
})
