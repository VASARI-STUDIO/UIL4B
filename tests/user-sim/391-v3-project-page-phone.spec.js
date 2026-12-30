// The project page on a phone: the one filled button is on the first screen, above the
// tab bar, and nothing runs off the side at 390 or 320.
//
// ── MUTATION ────────────────────────────────────────────────────────────────
// Drop the ws-solid button from the actions in ProjectDetail.jsx: the first-screen test fails.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const NOW = new Date().toISOString()
function halfBuilt() {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  return { id: 'half', name: 'Half Done', design, createdAt: NOW, updatedAt: NOW }
}

for (const width of [390, 320]) {
  test.describe(`at ${width}`, () => {
    test.use({ viewport: { width, height: 600 } })

    test('the next action is on the first screen, and nothing scrolls sideways', async ({ page }) => {
      watch(page, 'a designer on a phone')
      await signIn(page, { plan: 'free', projects: [halfBuilt()] })
      await go(page, '/projects/half')
      await expect(page.getByRole('heading', { level: 1, name: 'Half Done' })).toBeVisible()

      const next = page.locator('.pj-acts .ws-solid')
      await expect(next).toHaveText('Set the scale', { useInnerText: true })
      const box = await next.boundingBox()
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.y + box.height, 'above the tab bar').toBeLessThan((await page.locator('.pnav-tabs').boundingBox()).y)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sideways scroll').toBe(true)
    })
  })
}
