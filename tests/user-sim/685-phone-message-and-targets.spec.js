// The message on a phone, and two small touch targets.
//
// Mutations, one per check:
//   - delete the `html body .toast.toast{inset-block…}` rule in global.css: both
//     "shows at the top" checks fail;
//   - drop `width:fit-content;margin-inline:auto` from that rule: "leaves the
//     sheet's Close clear" fails;
//   - delete the two `.toast.toast` transform rules: "sits in the middle" fails;
//   - remove the `brief` cap in useToast.js: "a plain confirmation leaves" fails;
//   - delete the `.ht-tabs { overflow: visible; }` rule in home-try.css: "the
//     preview tabs take a 44px tap" fails.

import { test, expect } from './base.js'
import { go } from './helpers.js'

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

  test('a plain confirmation leaves after 2.5 seconds, an error stays', async ({ page }) => {
    await go(page, '/seo')
    const long = 'Copied every one of the tags for this page to the clipboard'
    await raise(page, long)
    await expect(page.locator('.toast.show')).toBeVisible()
    await page.waitForTimeout(3000)
    await expect(page.locator('.toast.show')).toHaveCount(0)
    await raise(page, long, 'error')
    await page.waitForTimeout(3000)
    await expect(page.locator('.toast.show')).toBeVisible()
  })
})

test.describe('tap targets on a touch tablet', () => {
  test.use({ viewport: { width: 768, height: 900 }, hasTouch: true, isMobile: true })

  test('the preview tabs take a 44px tap', async ({ page }) => {
    await go(page, '/')
    // The sections below the first screen arrive on the first scroll.
    await page.mouse.wheel(0, 700)
    const tab = page.locator('.ht-tabs [role="tab"]').first()
    await expect(tab).toBeAttached()
    await tab.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await expect.poll(() => tab.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const x = r.left + r.width / 2
      const y = r.top + r.height / 2
      return [-21.5, 21.5].every((d) => el.contains(document.elementFromPoint(x, y + d)))
    })).toBe(true)
  })
})
