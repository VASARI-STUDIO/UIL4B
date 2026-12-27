// The message on a phone, and two small touch targets.
//
// Mutations, one per check:
//   - delete the `html body .toast.toast{inset-block…}` rule in global.css: both
//     "shows at the top" checks fail;
//   - drop `width:fit-content;margin-inline:auto` from that rule: "leaves the
//     sheet's Close clear" fails;
//   - delete the two `.toast.toast` transform rules: "sits in the middle" fails;
//   - cap `ms` at 2500 in useToast.js: "a long message stays" fails;
//   - delete the `.toast-x{display:none}` rule in global.css: "the header button
//     under a plain message" fails;
//   - delete the `.fpr-sheet-layer` toast rule in font-pair.css: "clear of the
//     sheet" fails;
//   - delete the `.ht-tabs { overflow: visible; }` rule in home-try.css: "the
//     preview tabs take a 44px tap" fails.

import { test, expect } from './base.js'
import { go, homeSectionsLoaded, restingScrollY, toTry } from './helpers.js'

const raise = (page, message, type = 'success') => page.evaluate(
  (detail) => window.dispatchEvent(new CustomEvent('uil4b:toast', { detail })),
  { message, type },
)

test.describe('the message on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('shows at the top, sits in the middle and lets taps through', async ({ page }) => {
    await go(page, '/seo')
    await raise(page, 'Copied')
    const toast = page.locator('.toast.show')
    await expect(toast).toBeVisible()
    await page.waitForTimeout(400)
    const box = await toast.boundingBox()
    expect(box.y, 'near the top').toBeLessThan(20)
    expect(Math.abs(box.x + box.width / 2 - 195), 'sits in the middle').toBeLessThanOrEqual(2)
    expect(await toast.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none')
  })

  test('shows at the top and leaves the sheet\'s Close clear', async ({ page }) => {
    await go(page, '/create/emoji')
    await page.locator('.emoji-cell').first().click()
    const sheet = page.getByRole('dialog')
    const close = sheet.getByRole('button', { name: /close/i }).first()
    await expect(close).toBeVisible()
    await raise(page, 'Copied')
    const toast = page.locator('.toast.show')
    await expect(toast).toBeVisible()
    await page.waitForTimeout(400)
    const t = await toast.boundingBox()
    const c = await close.boundingBox()
    expect(t.y).toBeLessThan(20)
    expect(t.x + t.width <= c.x || t.y + t.height <= c.y, 'Close is clear').toBe(true)
  })

  test('a long message stays long enough to read', async ({ page }) => {
    await go(page, '/seo')
    await raise(page, 'A gradient needs two different colours. Add another to the board first')
    await page.waitForTimeout(3200)
    await expect(page.locator('.toast.show')).toBeVisible()
    await expect(page.locator('.toast.show')).toHaveCount(0, { timeout: 4000 })
  })

  test('the header button under a plain message still works; an error keeps its Dismiss', async ({ page }) => {
    await go(page, '/seo')
    const search = page.getByRole('button', { name: 'Search tools and guides' })
    const at = await search.evaluate((el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })
    // Long enough to lie over the whole header.
    await raise(page, 'Copied every one of the tags for this page to the clipboard')
    await expect(page.locator('.toast.show')).toBeVisible()
    await page.waitForTimeout(400)
    expect(await search.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)), at), 'the tap reaches Search').toBe(true)
    await raise(page, 'Could not save', 'error')
    const dismiss = page.locator('.toast.show').getByRole('button', { name: 'Dismiss' })
    await dismiss.tap()
    await expect(page.locator('.toast.show')).toHaveCount(0)
  })
})

test.describe('the message on a tablet with a family sheet open', () => {
  test.use({ viewport: { width: 768, height: 900 }, hasTouch: true, isMobile: true })

  test('shows at the top, clear of the sheet', async ({ page }) => {
    await go(page, '/create/font-pair')
    await page.evaluate(() => {
      const layer = document.createElement('div')
      layer.className = 'fpr-sheet-layer'
      document.body.append(layer)
    })
    await raise(page, 'Copied')
    await expect(page.locator('.toast.show')).toBeVisible()
    await page.waitForTimeout(400)
    expect((await page.locator('.toast.show').boundingBox()).y).toBeLessThan(20)
  })
})

test.describe('tap targets on a touch tablet', () => {
  test.use({ viewport: { width: 768, height: 900 }, hasTouch: true, isMobile: true })

  test('the preview tabs take a 44px tap', async ({ page }) => {
    await go(page, '/')
    // Loaded by a key press, not a wheel: the page's smooth scroll keeps writing
    // its own position for a while and would carry the tab off screen again.
    await homeSectionsLoaded(page)
    const tab = page.locator('.ht-tabs [role="tab"]').first()
    await toTry(page)
    await page.locator('#ht-n-3').click()
    await expect(page.locator('#ht-n-3')).toHaveAttribute('aria-current', 'true')
    await restingScrollY(page, 'the page, with the tab centred')
    await expect.poll(() => tab.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const x = r.left + r.width / 2
      const y = r.top + r.height / 2
      return [-21.5, 21.5].every((d) => el.contains(document.elementFromPoint(x, y + d)))
    })).toBe(true)
  })
})
