// SPEC 540: THE PALETTE LIBRARY TOOLBAR, AT REST AND STUCK, AT 1440.
//
// At rest the toolbar is the bottom half of the masthead's band: 0 / 0 / 16 / 16 corners, a hairline.
// Scrolled away from the masthead it floats: data-stuck="true", 16px on every corner, a hairline, no shadow.
//
// MUTATIONS (each should turn the stuck test red):
//   - delete the `.lbry-toolbar[data-stuck="true"]{border-radius:16px}` rule in library-flat-hero.css: the corners stay 0/0/16/16;
//   - stop LibraryToolbar.jsx setting `data-stuck`: the attribute is never "true".
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ viewport: { width: 1440, height: 900 } })

const read = (page) => page.evaluate(() => {
  const el = document.querySelector('.lbry-toolbar')
  const cs = getComputedStyle(el)
  return {
    stuck: el.getAttribute('data-stuck'),
    corners: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius],
    shadow: cs.boxShadow,
    border: [cs.borderTopWidth, cs.borderBottomWidth],
    borderColour: cs.borderTopColor,
  }
})

test.describe('Palette Library toolbar', () => {
  test('at rest it joins the masthead: square top, 16px bottom corners, a hairline', async ({ page }) => {
    watch(page)
    await go(page, '/discover/palettes')
    await expect(page.locator('.lbry-toolbar')).toBeVisible()
    const r = await read(page)
    expect(r.stuck, 'not stuck at the top of the page').not.toBe('true')
    expect(r.corners).toEqual(['0px', '0px', '16px', '16px'])
    expect(r.border).toEqual(['1px', '1px'])
  })

  test('scrolled 800px it is stuck: 16px on every corner, a hairline, no shadow', async ({ page }) => {
    watch(page)
    await go(page, '/discover/palettes')
    await expect(page.locator('.lbry-toolbar')).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 800))
    await expect(page.locator('.lbry-toolbar')).toHaveAttribute('data-stuck', 'true')
    const r = await read(page)
    expect(r.corners).toEqual(['16px', '16px', '16px', '16px'])
    expect(r.shadow, 'no shadow').toBe('none')
    expect(r.border).toEqual(['1px', '1px'])
    expect(r.borderColour, 'the hairline is visible').not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/)
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(page.locator('.lbry-toolbar'), 'back at the top it joins the masthead again').not.toHaveAttribute('data-stuck', 'true')
    expect((await read(page)).corners).toEqual(['0px', '0px', '16px', '16px'])
  })
})

test.describe('Emoji Library toolbar', () => {
  test('at rest it is flush under the masthead with 0 / 0 / 16 / 16 corners', async ({ page }) => {
    watch(page)
    await go(page, '/create/emoji')
    await expect(page.locator('.lbry-toolbar')).toBeVisible()
    const flush = await page.evaluate(() => {
      const bar = document.querySelector('.lbry-toolbar').getBoundingClientRect()
      const hero = document.querySelector('.dgh-hero').getBoundingClientRect()
      return Math.abs(hero.bottom - bar.top)
    })
    expect(flush, 'the toolbar starts where the masthead ends').toBeLessThanOrEqual(1)
    const r = await read(page)
    expect(r.stuck).not.toBe('true')
    expect(r.corners).toEqual(['0px', '0px', '16px', '16px'])
  })

  test('scrolled 800px it is stuck with 16px on every corner', async ({ page }) => {
    watch(page)
    await go(page, '/create/emoji')
    await expect(page.locator('.lbry-toolbar')).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 800))
    await expect(page.locator('.lbry-toolbar')).toHaveAttribute('data-stuck', 'true')
    expect((await read(page)).corners).toEqual(['16px', '16px', '16px', '16px'])
  })
})
