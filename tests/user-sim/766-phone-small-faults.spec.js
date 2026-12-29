// Two small phone faults.
//
// Mutations, one per check:
//   - delete the `.v3d-frame:has(> .v3d-empty)` rule in model-converter.css: "every
//     button is whole" fails at 390x600, 320x568 and 664x390;
//   - delete the `.pgl-section-head::before` rule in library-v3.css: "no card shows
//     above the stuck heading" fails.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const [width, height] of [[390, 600], [320, 568], [664, 390]]) {
  test.describe(`3D converter at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('every button is whole inside the empty box, formats open or shut', async ({ page }) => {
      watch(page, 'someone opening the 3D converter on a short phone')
      await go(page, '/create/3d-converter')
      const read = () => page.evaluate(() => {
        const box = document.querySelector('.v3d-frame').getBoundingClientRect()
        const empty = document.querySelector('.v3d-empty')
        return {
          room: Math.min(...[...empty.children].map((el) => {
            const r = el.getBoundingClientRect()
            return Math.min(box.bottom - r.bottom, r.top - box.top)
          })),
          hidden: empty.scrollHeight - empty.clientHeight,
        }
      })
      await expect(page.getByRole('button', { name: 'Try a sample' })).toBeVisible()
      for (const open of [false, true]) {
        if (open) await page.getByText('Supported formats').tap()
        const now = await read()
        expect(now.room, 'space between the box edge and the nearest item').toBeGreaterThanOrEqual(8)
        expect(now.hidden, 'nothing scrolls inside the box').toBeLessThanOrEqual(1)
      }
    })
  })
}

for (const [width, height] of [[390, 664], [664, 390]]) {
  test.describe(`Palette Library at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('no card shows between the top bar and the stuck heading', async ({ page }) => {
      watch(page, 'someone scrolling the palettes on a phone')
      await go(page, '/discover/palettes')
      await expect(page.locator('.pgl-section .lbry-card').first()).toBeVisible()
      // Several places, so a card's colours are certain to pass under the strip.
      const seen = await page.evaluate(async () => {
        const section = document.querySelector('.pgl-section')
        const head = section.querySelector('.pgl-section-head')
        const start = section.getBoundingClientRect().top + window.scrollY
        const out = { stuck: 0, hits: [] }
        for (let y = 200; y <= 600; y += 80) {
          window.scrollTo({ top: start + y, behavior: 'instant' })
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
          const h = head.getBoundingClientRect()
          const bar = document.querySelector('.pnav').getBoundingClientRect().bottom
          if (Math.abs(h.top - parseFloat(getComputedStyle(head).top)) > 1.5) continue
          out.stuck += 1
          for (let at = bar + 1; at < h.top; at += 2) {
            for (const x of [h.left + 12, h.left + h.width / 4, h.right - 40]) {
              const el = document.elementFromPoint(x, at)
              if (el?.closest('.lbry-card')) out.hits.push(`${Math.round(x)},${Math.round(at)} at scroll ${y}`)
            }
          }
        }
        return out
      })
      expect(seen.stuck, 'the heading was stuck while we looked').toBeGreaterThan(2)
      expect(seen.hits).toEqual([])
    })
  })
}
