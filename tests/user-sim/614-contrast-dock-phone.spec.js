// CONTRAST CHECKER, THE PHONE DOCK WITH A SAVED PALETTE.
//
// Below 768 the dock holds the scene button ("Text"), the "On your palette" toggle and "Check sizes". With a
// saved palette the toggle is a 44x44 icon button (its name stays as the aria-label) so the scene button keeps
// its word and "Check sizes" is not clipped. Without a palette the toggle does not exist.
//
// Widths are the narrowest phones we support (320, 360), the usual one (390) and a large one (430).
//
// BREAK: put src/styles/pages/contrast.css back to the state of c869c8427 (drop the `.cc-around` block at the
// end); the toggle is a wide text button again, the dock overflows (scrollWidth 330 in 294 at 320) and the
// scene button shrinks to a dash, so the overflow, "Text" and width assertions fail.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PALETTE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220']
const URL = '/create/contrast?fg=0B0C0E&bg=F59E0B&from=palette&fgRole=near-black&bgRole=secondary'

const seed = (page) => page.addInitScript((colors) => {
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: colors[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors },
  }))
}, PALETTE)

test.describe('Contrast dock on a phone', () => {
  for (const width of [320, 360, 390, 430]) {
    test(`with a saved palette the dock fits and keeps its words at ${width}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true })
      const page = await ctx.newPage()
      watch(page, `a phone ${width}px wide with a saved palette`)
      await seed(page)
      await go(page, URL)
      await page.evaluate(() => document.fonts.ready)
      const dock = page.locator('.cc .ps-dock')
      await expect(dock).toBeVisible()

      const toggle = dock.getByRole('button', { name: /^On (your palette|UI L4B)$/ })
      await expect(toggle, 'the toggle is there, named').toHaveCount(1)
      const tb = await toggle.boundingBox()
      expect(tb.width, 'toggle width').toBeGreaterThanOrEqual(44)
      expect(tb.height, 'toggle height').toBeGreaterThanOrEqual(44)

      const scene = dock.locator('.ps-pick')
      await expect(scene.locator('.ps-pick-n'), 'the scene button still says Text').toHaveText('Text')
      expect((await scene.boundingBox()).width, 'scene button width').toBeGreaterThanOrEqual(60)

      const m = await dock.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }))
      expect(m.sw, `dock scrollWidth ${m.sw} in clientWidth ${m.cw}`).toBeLessThanOrEqual(m.cw)
      await ctx.close()
    })
  }

  test('with no palette there is no On your palette toggle in the dock', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const page = await ctx.newPage()
    watch(page, 'a phone with no saved palette')
    await go(page, '/create/contrast?fg=AAAAAA&bg=FFFFFF')
    await expect(page.locator('.cc .ps-dock')).toBeVisible()
    await expect(page.locator('.cc .ps-dock').getByRole('button', { name: /^On (your palette|UI L4B)$/ })).toHaveCount(0)
    await ctx.close()
  })
})
