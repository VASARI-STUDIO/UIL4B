import { openRandomSettings } from './gradient-controls.js'
// /create/gradient: Random's Hue, Tone and Colours rows are one line each on a laptop screen,
// with More options open. (The in-page "Preview as" switch this file once covered is gone;
// the Preview dialog is covered by gradient-preview-stage.)
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const ROUTE = '/create/gradient'
const panelOf = (page) => page.getByRole('complementary', { name: 'Gradient controls' })
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

async function open(page) {
  await go(page, ROUTE)
  await expect(page.getByRole('heading', { level: 1, name: 'Gradient' })).toBeVisible()
  await expect(panelOf(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await settle(page)
}

test.describe("Random's rows fit on one line on a laptop", () => {
  for (const [w, h] of [[1280, 720], [1440, 900]]) {
    test.describe(`${w}x${h}`, () => {
      test.use({ viewport: { width: w, height: h } })
      test(`Random's Hue, Tone and Colours rows are one line at ${w}x${h}, with More options open`, async ({ page }) => {
        watch(page, 'a designer on a laptop reading Random\'s options')
        await open(page)
        await openRandomSettings(page)
        const gen = page.locator('.grd-gen')
        await gen.getByRole('button', { name: 'More options' }).click()
        await expect(gen.getByRole('button', { name: 'Fewer options' })).toBeVisible()
        for (const row of ['Hue', 'Tone', 'Colours']) {
          const radios = gen.getByRole('radiogroup', { name: row, exact: true }).getByRole('radio')
          const n = await radios.count()
          expect(n, `${row} has its options`).toBeGreaterThanOrEqual(3)
          const tops = []
          const heights = []
          for (let i = 0; i < n; i++) {
            const box = await radios.nth(i).boundingBox()
            tops.push(Math.round(box.y))
            heights.push(Math.round(box.height))
          }
          expect(Math.max(...tops) - Math.min(...tops), `${row}: chip tops ${tops.join(',')}`).toBeLessThanOrEqual(1)
        }
      })
    })
  }
})
