// The Gradient preview's hero is as tall as its stage on a phone, so the whole gradient shows at once.
//
// MUTATION: give the phone hero its old fixed 700px viewport in GradientPreviewDialog.jsx, or put the second
// line back on a short stage (`short={false}`), and these fail. Keep the moved text's place in state instead of
// working it out from the scene's size, and the resize test fails.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { startLinear } from './gradient-controls.js'

test.beforeEach(({ page }) => startLinear(page))

for (const [width, height] of [[390, 664], [390, 600], [390, 568], [390, 752], [390, 844], [320, 568]]) {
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

test.describe('gradient preview when the screen changes', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('moved text stays in the picture, and its ring stays off the More below button', async ({ page }) => {
    watch(page, 'a designer whose browser bars come and go')
    // Pale at the top and dark at the foot, so Move text up has to send the text down.
    const stops = [['#FFFFFF', 0], ['#FFF3A0', 55], ['#101A4A', 75], ['#0B1030', 100]].map(([color, position]) => ({ color, position }))
    await page.addInitScript((g) => localStorage.setItem('vs-current-design', JSON.stringify({ gradient: g })), { type: 'linear', angle: 180, stops })
    await go(page, '/create/gradient')
    await page.getByRole('button', { name: 'Preview', exact: true }).first().tap()
    await page.getByRole('button', { name: 'Fix text' }).tap()
    await page.getByRole('button', { name: 'Move text up' }).tap()
    const inside = () => page.evaluate(() => {
      const t = document.querySelector('.gp-text').getBoundingClientRect()
      const s = document.querySelector('.tp-stage').getBoundingClientRect()
      return t.top >= s.top - 1 && t.bottom <= s.bottom + 1
    })
    await expect.poll(inside).toBe(true)
    await page.setViewportSize({ width: 390, height: 664 })
    await expect.poll(inside, 'after the screen gets shorter').toBe(true)
    await expect(page.getByRole('button', { name: 'Scroll the preview down' })).toHaveCount(0)
  })
})

for (const [width, height] of [[390, 600], [320, 568]]) {
  test.describe(`gradient preview from Discover at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('the whole gradient shows, with one filled button', async ({ page }) => {
      watch(page, 'a visitor opening a gradient from the library')
      await go(page, '/discover/gradients')
      await page.getByRole('button', { name: /^Preview/ }).first().tap()
      await expect(page.locator('.gp-hero')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Scroll the preview down' })).toHaveCount(0)
      const dock = await page.locator('.gpg .ps-dock').evaluate((el) => {
        const parts = [...el.querySelectorAll('.gpv-copy, .ps-tog')].map((b) => b.getBoundingClientRect())
        return {
          rows: new Set(parts.map((r) => Math.round(r.top + r.height / 2))).size,
          touching: parts.some((r, i) => i && r.left - parts[i - 1].right < 4),
          filled: [...el.querySelectorAll('.gpv-copy')].filter((b) => getComputedStyle(b).backgroundColor !== 'rgba(0, 0, 0, 0)').length,
        }
      })
      expect(dock).toEqual({ rows: 1, touching: false, filled: 0 })
    })
  })
}

for (const [width, height] of [[390, 664], [320, 568], [430, 700], [470, 700], [540, 700], [664, 390]]) {
  test.describe(`text fixes in the gradient tool's preview at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('the buttons keep their distance, and one at most is filled', async ({ page }) => {
      watch(page, 'a designer fixing hard-to-read text on a phone')
      const stops = [['#FFFFFF', 0], ['#FFF3A0', 100]].map(([color, position]) => ({ color, position }))
      await page.addInitScript((g) => localStorage.setItem('vs-current-design', JSON.stringify({ gradient: g })), { type: 'linear', angle: 180, stops })
      await go(page, '/create/gradient')
      await page.getByRole('button', { name: 'Preview', exact: true }).first().tap()
      const row = () => page.locator('.ps-dock-act button').evaluateAll((els) => els.map((el) => {
        const b = el.getBoundingClientRect()
        return { left: b.left, right: b.right, cut: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1, filled: getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)' }
      }))
      const check = async (count, filled) => {
        await expect(page.locator('.ps-dock-act button')).toHaveCount(count)
        await expect.poll(async () => (await row()).filter((b) => b.filled).length).toBe(filled)
        const at = await row()
        for (let i = 1; i < at.length; i += 1) expect(at[i].left - at[i - 1].right).toBeGreaterThanOrEqual(7.5)
        expect(at.at(-1).right).toBeLessThanOrEqual(width)
        expect(at.filter((b) => b.cut), 'every label shows whole, on one line').toEqual([])
      }
      await check(2, 1)
      await page.getByRole('button', { name: 'Fix text' }).tap()
      await check(3, 0)
      await page.getByRole('button', { name: 'Add scrim' }).tap()
      await check(3, 1)
    })
  })
}
