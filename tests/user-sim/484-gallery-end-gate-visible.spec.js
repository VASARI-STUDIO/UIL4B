// The end gate of the palette and gradient libraries is seen once it is scrolled into view.
// It animates its own heading, text and button on the way in; the section itself must never
// be left hidden by the site-wide [data-reveal] rule, which only an `.is-in` class undoes.
// To see it fail, delete the `.geg[data-reveal]` rule in src/styles/pages/library-v3.css.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'signed-out visitor reaching the end of a library'

for (const route of ['/discover/palettes', '/discover/gradients']) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`${route} at ${viewport.width}: the end gate shows its heading once scrolled to`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport, reducedMotion: 'no-preference' })
      const page = await ctx.newPage()
      watch(page, PERSONA)
      await go(page, route)
      const gate = page.locator('.geg').first()
      await expect(gate).toHaveCount(1)
      await gate.scrollIntoViewIfNeeded()
      // The reveal waits for the gate to be a third in view, then eases in over 300ms plus delays.
      await expect(gate).toHaveAttribute('data-reveal', 'in', { timeout: 5_000 }).catch(() => {})
      await expect.poll(() => gate.evaluate((el) => Number(getComputedStyle(el).opacity)), { timeout: 3_000 }).toBe(1)
      const heading = gate.locator('.geg-h')
      await expect(heading).toBeVisible()
      await expect.poll(() => heading.evaluate((el) => Number(getComputedStyle(el).opacity)), { timeout: 3_000 }).toBe(1)
      await ctx.close()
    })
  }
}
