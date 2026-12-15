// SPEC 541: THE LIBRARY MASTHEAD IS THE GRADIENT SLAB, AND THE TOOLBAR IS ITS OWN ROW, AT 1440.
//
// The library masthead (.dgh-hero) paints its violet-to-teal glow on ::before (an approved
// exception to the no-gradient rule), and the library toolbar sits under it as a separate
// row: not inside the masthead, not joined to its bottom edge.
//
// MUTATION (each turns this red): restore the flat band with
//   git show 87ec05e5f~2:src/styles/pages/library-flat-hero.css > src/styles/pages/library-flat-hero.css
// and import it again in DiscoverGalleryHero.jsx. The flat band draws no gradient and joins the toolbar flush.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ viewport: { width: 1440, height: 900 } })

for (const route of ['/discover/palettes', '/discover/gradients', '/create/icons', '/create/emoji']) {
  test(`${route}: the masthead has a gradient and the toolbar is a separate row`, async ({ page }) => {
    watch(page)
    await go(page, route)
    // The Icon Library's toolbar is the bubble (`.ibub`); the others are `.lbry-toolbar`.
    const barSel = route === '/create/icons' ? '.ibub' : '.lbry-toolbar'
    const hero = page.locator('.dgh-hero').first()
    await expect(hero).toBeVisible()
    await expect(page.locator(barSel).first()).toBeVisible()

    const r = await page.evaluate((barSel) => {
      const h = [...document.querySelectorAll('.dgh-hero')].find((e) => e.offsetParent !== null)
      const bar = [...document.querySelectorAll(barSel)].find((e) => e.offsetParent !== null)
      const hb = h.getBoundingClientRect()
      const tb = bar.getBoundingClientRect()
      const bg = getComputedStyle(h, '::before').backgroundImage
      return {
        bg,
        inside: h.contains(bar),
        gap: Math.round(tb.top - hb.bottom),
        corners: [getComputedStyle(bar).borderTopLeftRadius, getComputedStyle(bar).borderTopRightRadius],
        stuckAttr: bar.hasAttribute('data-stuck'),
      }
    }, barSel)
    expect(r.bg, 'the masthead glow is a gradient').toMatch(/gradient\(/)
    expect(r.inside, 'the toolbar is inside the masthead').toBe(false)
    expect(r.gap, 'the toolbar starts below the masthead, not flush with its bottom edge').toBeGreaterThan(0)
    expect(r.corners, 'the toolbar has its own top corners, not a squared join').not.toEqual(['0px', '0px'])
    expect(r.stuckAttr, 'the toolbar has no stuck state').toBe(false)
  })
}
