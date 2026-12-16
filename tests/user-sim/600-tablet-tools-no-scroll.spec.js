// Font Pair, Type Scale and Gradient at tablet widths: the page is one screen, with no scroll.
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
  { route: '/create/type-scale', stage: '.ps-pane-stage' },
  { route: '/create/gradient', stage: '.grd-stage' },
]
const SIZES = [
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
]
// Overridable so the mutation run can use a short screen without editing the table.
const HEIGHT = process.env.TABLET_TEST_HEIGHT ? Number(process.env.TABLET_TEST_HEIGHT) : 0

for (const { route, stage } of TOOLS) {
  for (const { width, height: h } of SIZES) {
    const height = HEIGHT || h
    test.describe(`${route} at ${width}x${height}`, () => {
      test.use({ viewport: { width, height } })

      test('the page does not scroll, the stage is at least 280px tall and the toolbar is one row', async ({ page }) => {
        watch(page, 'someone opening a tool on a tablet')
        await go(page, route)
        const box = page.locator(stage).first()
        await expect(box).toBeVisible()
        // Let the first layout settle: two frames, then read.
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

        const over = await page.evaluate(() => {
          const el = document.scrollingElement || document.documentElement
          return el.scrollHeight - el.clientHeight
        })
        expect(over, `the page scrolls by ${over}px`).toBeLessThanOrEqual(0)

        const sh = (await box.boundingBox()).height
        expect(sh, `the stage is ${sh}px tall`).toBeGreaterThanOrEqual(280)

        const centres = await page.locator('.tl-toolbar').first().evaluate((bar) =>
          [...bar.children]
            .filter((c) => { const r = c.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(c).visibility !== 'hidden' })
            .map((c) => { const r = c.getBoundingClientRect(); return Math.round(r.top + r.height / 2) }))
        expect(centres.length, 'the toolbar has children').toBeGreaterThan(0)
        expect(Math.max(...centres) - Math.min(...centres), `toolbar child centres ${centres}`).toBeLessThanOrEqual(2)
      })
    })
  }
}
