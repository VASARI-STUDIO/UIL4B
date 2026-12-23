// On a phone, a preview's size note reads "Shown at N%" or "Actual size" and is never cut off.
// Fails on: with the long note ("390 px wide, shown at 92%") the note is wider than its box.
// Tint keeps its note for screen readers only on a phone, so it is not here.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { clickPaletteAction } from './palette-helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'

const TOOLS = {
  Palette: async (page) => { await go(page, '/create/palette'); await clickPaletteAction(page, 'Preview') },
  'Type Scale': async (page) => { await go(page, '/create/type-scale'); await openTypeScalePreview(page) },
}

for (const [w, h] of [[320, 568], [360, 640], [390, 664]]) {
  test.describe(`preview size note at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true })
    for (const [tool, open] of Object.entries(TOOLS)) {
      test(`${tool}: short, and whole wherever it shows`, async ({ page }) => {
        await signIn(page, { plan: 'pro' })
        await open(page)
        const note = page.locator('.ps [data-scale-label]').first()
        await expect(note).toHaveText(/^(Shown at \d+%|Actual size)$/)
        await expect.poll(() => note.evaluate((el) => (el.checkVisibility() ? el.scrollWidth - el.clientWidth : 0))).toBeLessThanOrEqual(1)
      })
    }
  })
}
