// The Gradient preview's hero is as tall as its stage on a phone, so the whole gradient shows at once.
//
// MUTATION: give the phone hero its old fixed 700px viewport in GradientPreviewDialog.jsx, or put the second
// line back on a short stage (`short={false}`), and these fail.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const [width, height] of [[390, 664], [390, 600], [390, 844]]) {
  test.describe(`gradient preview at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('the hero fits its stage and our own gradient passes its text check', async ({ page }) => {
      watch(page, 'a designer previewing a gradient on a phone')
      await go(page, '/create/gradient')
      await page.getByRole('button', { name: 'Preview', exact: true }).first().tap()
      const hero = page.locator('.gp-hero')
      await expect(hero).toBeVisible()
      await expect(page.getByRole('button', { name: 'Scroll the preview down' })).toHaveCount(0)
      const measure = () => page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect()
        return { hero: box('.gp-hero').bottom, stage: box('.tp-stage').bottom, buttons: box('.gp-ctas').bottom }
      })
      await expect.poll(async () => { const m = await measure(); return Math.abs(m.hero - m.stage) }, 'the gradient ends where the stage ends').toBeLessThanOrEqual(1)
      const at = await measure()
      expect(at.buttons, 'the buttons are whole').toBeLessThan(at.stage)
      await expect(page.locator('.gpv .ps-info')).toContainText(/Hero text \d/)
      await expect(page.locator('.gpv .ps-info'), 'the starting gradient passes').not.toContainText('needs')
      const check = page.locator('.gpv').getByRole('button', { name: 'Check text' })
      await expect(check, 'a gradient that passes is seen uncovered').toHaveAttribute('aria-pressed', 'false')
      await expect(page.locator('.gpv-ring')).toHaveCount(0)
      await check.tap()
      await expect(page.locator('.gpv-ring')).toBeVisible()
    })
  })
}
