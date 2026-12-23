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

// Every scene's name is whole in the top bar and in the scene button, and the top bar holds no clipped second line.
// Fails on: one-line names ("Orders dash…" in the scene button, "Editorial …" and "Kettlebir…" in the top bar).
for (const [w, h] of [[320, 568], [360, 640], [390, 664], [430, 740]]) {
  test.describe(`preview scene names at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true })
    for (const tool of ['Palette', 'Type Scale']) {
      test(`${tool}: every name is whole`, async ({ page }) => {
        await signIn(page, { plan: 'pro' })
        await TOOLS[tool](page)
        const pick = page.locator('.ps--phone .ps-pick')
        await pick.click()
        const tabs = page.locator('.ps-sheet [data-scene-id]')
        const count = await tabs.count()
        expect(count).toBeGreaterThan(1)
        for (let i = 0; i < count; i++) {
          if (i) await pick.click()
          await tabs.nth(i).click()
          await expect(page.locator('.ps-sheet')).toHaveCount(0)
          const cut = await page.evaluate(() => [...document.querySelectorAll('.ps--phone .ps-title--keyed, .ps--phone .ps-title--keyed :is(b, small), .ps--phone .ps-pick-n')]
            .filter((el) => el.checkVisibility() && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2))
            .map((el) => `${el.className || el.tagName}: ${el.innerText}`))
          expect(cut, `scene ${i + 1}`).toEqual([])
          const bars = await page.evaluate(() => ['.ps-head', '.ps-pick'].map((s) => Math.round(document.querySelector(`.ps--phone ${s}`).getBoundingClientRect().height)))
          expect(bars, 'the bars keep their height').toEqual([60, 48])
        }
      })
    }
  })
}
