// Font Pair, Type Scale, Gradient, Contrast Checker, Color Studio and Tint at tablet widths: the page is one screen, with no scroll.
//
// At 768x1024 and 1024x768 each tool shows its stage with room to work (280px or more),
// the page itself does not scroll, and no toolbar row wraps (every child shares one vertical centre).
//
// MUTATION: run the same checks at 768x600 (the page then scrolls or the stage shrinks under 280px),
// or put `flex-wrap: wrap` on `.tl .tl-toolbar` in tool-layout.css.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const TOOLS = [
  { route: '/create/font-pair', stage: '.ps-pane-stage' },
  { route: '/create/type-scale', stage: '#tsc-view-panel' },
  // The design's picture is 204px high at 1024x768, so Gradient has its own floor there.
  { route: '/create/gradient', stage: '.grd-stage', bar: '[role="toolbar"][aria-label="Gradient"]', floors: { 1024: 200 } },
  { route: '/create/contrast', stage: '.cc-stage', bar: '.cc .tf-bar' },
  { route: '/create/semantic-color', stage: '.sc-board', bar: '.tf-bar' },
  { route: '/create/tint', stage: '.tn-scale', bar: '.tn .tf-bar' },
]
const SIZES = [
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  // 12.9-inch iPad Pro, a touch screen (some rules only apply to touch).
  { width: 1366, height: 1024, hasTouch: true },
]
// Overridable so the mutation run can use a short screen without editing the table.
const HEIGHT = process.env.TABLET_TEST_HEIGHT ? Number(process.env.TABLET_TEST_HEIGHT) : 0

for (const { route, stage, bar: toolbar = '.tl-toolbar', floors = {} } of TOOLS) {
  for (const { width, height: h, hasTouch = false } of SIZES) {
    const height = HEIGHT || h
    const floor = floors[width] || 280
    test.describe(`${route} at ${width}x${height}`, () => {
      test.use({ viewport: { width, height }, hasTouch })

      test(`the page does not scroll, the stage is at least ${floor}px tall and the toolbar is one row`, async ({ page }) => {
        watch(page, 'someone opening a tool on a tablet')
        await go(page, route)
        const box = page.locator(stage).first()
        await expect(box).toBeVisible()
        // Wait for fonts and the first layout to settle: poll until the page and the stage meet the bar.
        await page.evaluate(() => document.fonts.ready)
        const pageOver = () => page.evaluate(() => {
          const el = document.scrollingElement || document.documentElement
          return el.scrollHeight - el.clientHeight
        })
        await expect.poll(pageOver, { message: 'the page scrolls' }).toBeLessThanOrEqual(0)
        await expect.poll(async () => (await box.boundingBox()).height, { message: `the stage is under ${floor}px tall` }).toBeGreaterThanOrEqual(floor)

        const centres = await page.locator(toolbar).first().evaluate((bar) =>
          [...bar.children]
            .filter((c) => { const r = c.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(c).visibility !== 'hidden' })
            .map((c) => { const r = c.getBoundingClientRect(); return Math.round(r.top + r.height / 2) }))
        expect(centres.length, 'the toolbar has children').toBeGreaterThan(0)
        expect(Math.max(...centres) - Math.min(...centres), `toolbar child centres ${centres}`).toBeLessThanOrEqual(2)
      })
    })
  }
}
