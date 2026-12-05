// Nothing is cut off on a small phone: the project page's part index and the
// icon names in the icon library both fit their boxes at 360 and 375. The index
// also fits for a project with parts still to do, where three cells read
// "Not set", at 360, 375 and 390.
//
// ── MUTATIONS ───────────────────────────────────────────────────────────────
// 1. Put `grid-template-columns: 1fr 1fr` back on `.pjv-ix` in the 1199px band
//    and drop the 400px rule (project-v3.css): the index test fails at 360.
// 2. Remove the 640px `.ic.has-pack .ic-name` two-line rule (library.css): the
//    icon-name test fails.
// 3. Remove the 360-400px 11px `.ic-name` rule (library.css): the icon-name test
//    fails on arrow-down-on-square-stack.
// 4. Put `white-space: nowrap` back on `.pjv-ixn` in the 400px rule
//    (project-v3.css): the "Not set" test fails on Semantic colours.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const NOW = new Date().toISOString()
function finished(id, name) {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  design.fonts.heading.family = 'Manrope'
  design.fonts.body.family = 'Manrope'
  design.typeScale.base = 17
  design.typeScale.ratio = 1.333
  design.tints.scale = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  design.states.warning = 1
  return { id, name, design, createdAt: NOW, updatedAt: NOW }
}

// Only the palette is set: Type scale, Font pair and Semantic colours read "Not set".
function started(id, name) {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#895E11', '#6FB18F', '#FFB844', '#FFF8F4', '#5A3F12']
  return { id, name, design, createdAt: NOW, updatedAt: NOW }
}

/** Every index cell's content inside its own box, and nothing past the screen edge. */
const indexOverflow = (nav) => nav.evaluate((el) => {
  const out = []
  if (el.scrollWidth > el.clientWidth) out.push(`nav ${el.scrollWidth} > ${el.clientWidth}`)
  for (const a of el.querySelectorAll('.pjv-ixa')) {
    if (a.scrollWidth > a.clientWidth) out.push(`${a.textContent} ${a.scrollWidth} > ${a.clientWidth}`)
    const box = a.getBoundingClientRect()
    for (const part of a.querySelectorAll('.pjv-ixn, .pjv-ixm')) {
      const rg = document.createRange(); rg.selectNodeContents(part)
      const r = rg.getBoundingClientRect()
      if (r.right > box.right + 0.5 || r.left < box.left - 0.5) out.push(`${part.textContent} runs out of ${a.textContent}`)
    }
    if (box.right > document.documentElement.clientWidth) out.push(`${a.textContent} past the edge`)
  }
  return out
})

for (const [width, height] of [[360, 740], [375, 667], [390, 844]]) {
  test(`at ${width} a part still to do reads "Not set" inside its cell`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, `a designer reopening a started project on a ${width}px phone`)
    await signIn(page, { plan: 'free', projects: [started('reopen', 'Reopen me')] })
    await go(page, '/projects/reopen')
    const nav = page.getByRole('navigation', { name: 'Parts of this project' })
    await expect(nav).toBeVisible()
    await expect(nav.getByText('Not set')).toHaveCount(3)
    expect(await indexOverflow(nav), 'every index cell fits its box').toEqual([])
    // Cells in one row share a height, and each stays a 44px target.
    const heights = await nav.locator('.pjv-ixa').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
    for (const h of heights) expect(h).toBeGreaterThanOrEqual(44)
  })
}

for (const [width, height] of [[360, 740], [375, 667]]) {
  test.describe(`at ${width}`, () => {
    test.use({ viewport: { width, height } })

    test('the project index fits: no part name or value is cut off', async ({ page }) => {
      watch(page, `a designer reading a finished project on a ${width}px phone`)
      await signIn(page, { plan: 'free', projects: [finished('harbour', 'Harbour')] })
      await go(page, '/projects/harbour')
      const nav = page.getByRole('navigation', { name: 'Parts of this project' })
      await expect(nav).toBeVisible()
      const over = await nav.evaluate((el) => {
        const out = []
        if (el.scrollWidth > el.clientWidth) out.push(`nav ${el.scrollWidth} > ${el.clientWidth}`)
        for (const a of el.querySelectorAll('.pjv-ixa')) {
          if (a.scrollWidth > a.clientWidth) out.push(`${a.textContent} ${a.scrollWidth} > ${a.clientWidth}`)
          const r = a.getBoundingClientRect()
          if (r.right > document.documentElement.clientWidth) out.push(`${a.textContent} past the edge`)
        }
        return out
      })
      expect(over, 'every index row fits its box').toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })

    test('icon names fit their tiles', async ({ page }) => {
      watch(page, `a designer browsing icons on a ${width}px phone`)
      await go(page, '/create/icons')
      await expect(page.locator('.lib-surface .ig .ic-name').first()).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const cut = await page.locator('.lib-surface .ig .ic-name').evaluateAll((els) =>
        els
          .filter((el) => el.getClientRects().length)
          .filter((el) => el.scrollWidth > el.clientWidth)
          .map((el) => `${el.textContent} ${el.scrollWidth} > ${el.clientWidth}`))
      expect(cut, 'no icon name runs past its tile').toEqual([])
    })
  })
}
