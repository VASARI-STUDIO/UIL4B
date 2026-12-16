// V3 Libraries: after a filter change the page keeps the results heading below
// the sticky toolbar. Choosing a filter from a scrolled page left the H1 hidden
// under the toolbar tray.
//
// MUTATION this file goes red on: drop the scroll-margin rule or the scroll
// after a filter change in the gallery pages: the heading box lands under the
// toolbar and the assertion goes red.
//
// The search tests at the end go red on the other half: put `behavior: 'auto'`
// back in useResultsScroll's native fallback and, with the smooth scroller not
// yet mounted, a phone stops short and the heading sits under the toolbar.
import { test, expect } from './base.js'
import { go, watch, restAfterMove, restingScrollY } from './helpers.js'
import { pickGradientType } from './gallery-filter-helpers.js'

for (const vp of [
  { name: '1440', use: { viewport: { width: 1440, height: 900 } } },
  { name: '390', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
]) {
  test.describe(`toolbar clearance at ${vp.name}`, () => {
    test.use(vp.use)

    test('choosing Radial from a scrolled page leaves the results heading clear of the toolbar', async ({ page }) => {
      watch(page, 'a visitor scrolling the gradient library and then filtering')
      await go(page, '/discover/gradients')
      await page.evaluate(() => window.scrollTo(0, 600))
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
      await pickGradientType(page, 'Radial')
      const heading = page.locator('#grg-grid-heading')
      const toolbar = page.locator('.lbry-toolbar').first()
      await expect.poll(async () => {
        const h = await heading.boundingBox()
        const t = await toolbar.boundingBox()
        return h && t ? Math.round(h.y - (t.y + t.height)) : -9999
      }, { timeout: 5000, message: 'the heading sits at or below the toolbar' }).toBeGreaterThanOrEqual(0)
    })
  })
}

// Typing a search shrinks the list on every keystroke. Before the smooth scroller
// (Lenis) mounts, useResultsScroll falls back to a native scroll; a smooth one,
// restarted per keystroke, stops short of the heading's scroll margin and leaves
// it under the sticky toolbar. Lenis mounts from an idle callback
// (src/hooks/useSmoothScroll.js), so one that never fires keeps it unmounted.
const holdIdleCallbacks = () => {
  const held = []
  window.requestIdleCallback = (cb) => held.push(cb)
  window.cancelIdleCallback = () => {}
  window.__heldIdle = held
}

const SEARCH_PAGES = [
  { route: '/discover/palettes', label: 'Search palettes', heading: '#pgl-grid-heading' },
  { route: '/discover/gradients', label: 'Search gradients', heading: '#grg-grid-heading' },
]

for (const motion of ['no-preference', 'reduce']) {
  for (const lib of SEARCH_PAGES) {
    test.describe(`search from a scrolled page, smooth scroller unmounted, motion ${motion}`, () => {
      test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: motion })

      test(`${lib.route}: typing blue leaves the results heading on its scroll margin`, async ({ page }) => {
        watch(page, 'a phone visitor searching a library before the smooth scroller mounts')
        await page.addInitScript(holdIdleCallbacks)
        await go(page, lib.route)
        await expect(page.locator('html')).not.toHaveClass(/lenis/)

        // Focus the field where it sits, then scroll away: on a phone the bar is not
        // sticky, and clicking it from down the page would first scroll back up to it.
        await page.getByLabel(lib.label, { exact: true }).first().click()
        await page.mouse.move(200, 400)
        await page.mouse.wheel(0, 1600)
        const scrolled = await restingScrollY(page, 'the library after a wheel scroll')
        expect(scrolled, 'the page scrolled far enough to hide the results heading').toBeGreaterThan(1000)

        await page.keyboard.type('blue', { delay: 60 })
        await restAfterMove(page, scrolled, 'the library after typing a search')

        await expect(page.locator('html')).not.toHaveClass(/lenis/)
        const { top, margin, toolbarBottom } = await page.evaluate((sel) => {
          const h = document.querySelector(sel)
          return {
            top: h.getBoundingClientRect().top,
            margin: parseFloat(getComputedStyle(h).scrollMarginTop),
            toolbarBottom: document.querySelector('.lbry-toolbar').getBoundingClientRect().bottom,
          }
        }, lib.heading)
        expect(Math.abs(top - margin), `heading top ${top}px should sit on its scroll margin ${margin}px`).toBeLessThanOrEqual(8)
        expect(top, `heading top ${top}px should be below the toolbar bottom ${toolbarBottom}px`).toBeGreaterThanOrEqual(toolbarBottom)
      })
    })
  }
}
