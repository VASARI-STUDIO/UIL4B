// A COMPLETE PROJECT HAS ONE EXPORT BUTTON, AND IT IS THE ONE FILLED BUTTON ON THE PAGE.
//
// ── MUTATION ────────────────────────────────────────────────────────────────
// Give Save current the ws-solid class in ProjectDetail.jsx: two fills, and the count fails.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

function completeProject() {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  design.fonts.heading.family = 'Manrope'
  design.fonts.body.family = 'Manrope'
  design.typeScale.base = 17
  design.typeScale.ratio = 1.333
  design.tints.scale = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  design.states.warning = 1 // a decision on a role: the semantic colours part is set
  const now = new Date().toISOString()
  return { id: 'two-buttons', name: 'Harbour', design, createdAt: now, updatedAt: now }
}

for (const { width, height } of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`one filled button, Export project, at ${width}`, async ({ page }) => {
    watch(page, 'a designer with a finished project')
    await page.setViewportSize({ width, height })
    await signIn(page, { plan: 'free', projects: [completeProject()] })
    await go(page, '/projects/two-buttons')
    await expect(page.getByRole('heading', { level: 1, name: 'Harbour' })).toBeVisible()

    await expect(page.locator('#main').getByRole('button', { name: 'Export project', exact: true })).toHaveCount(1)
    const filled = await page.locator('.pj').evaluate((root) => {
      const probe = document.createElement('span')
      probe.style.background = 'var(--t0)'
      root.append(probe)
      const ink = getComputedStyle(probe).backgroundColor
      probe.remove()
      return [...root.querySelectorAll('a, button')].filter((el) => getComputedStyle(el).backgroundColor === ink).map((el) => el.textContent)
    })
    expect(filled).toEqual(['Export project'])
  })
}
