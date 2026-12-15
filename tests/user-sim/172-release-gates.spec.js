// Release gates batch: walls that follow the one plan (limit row, meter, Pro catch)
// and the phone keyboard fix on the Brand Starter.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { AI_LIMITS } from '../../src/config/plans.js'

test.describe('Brand Starter on a phone, keyboard up', () => {
  test.use({ viewport: { width: 390, height: 780 } })

  test('Generate rides above the keyboard while the brief is typed', async ({ page }) => {
    // A stand-in visual viewport that shrinks by a keyboard's height on demand.
    await page.addInitScript(() => {
      const vv = new EventTarget()
      Object.assign(vv, { width: window.innerWidth, height: window.innerHeight, offsetTop: 0, scale: 1 })
      Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true })
      window.__keyboard = (px) => {
        vv.height = window.innerHeight - px
        vv.dispatchEvent(new Event('resize'))
      }
    })
    await go(page, '/create/auto-builder')
    const field = page.locator('#bs-brief')
    await field.focus()
    await page.evaluate(() => window.__keyboard(300))
    const foot = page.getByTestId('brand-starter-foot')
    await expect(foot).toHaveClass(/is-kb/)
    const box = await foot.boundingBox()
    // The row sits on the keyboard: its bottom edge is at the top of the keyboard.
    expect(Math.round(box.y + box.height)).toBe(780 - 300)
    await expect(page.getByTestId('brand-starter-generate')).toBeVisible()
    // Keyboard down: the row returns to the page.
    await page.evaluate(() => window.__keyboard(0))
    await expect(foot).not.toHaveClass(/is-kb/)
  })
})

test.describe('Limit row on the icon group index', () => {
  test('the faded cards behind the gate carry real group names, not bars', async ({ page }) => {
    await go(page, '/create/icons/groups')
    const fade = page.locator('[data-gate-fade]')
    await expect(fade).toHaveCount(1, { timeout: 15000 })
    // A withheld group's own name is on the faded card (it is already on the locked card above).
    await expect(fade.locator('.igp-card-name').first()).toBeAttached()
    await expect(fade).toHaveAttribute('aria-hidden', 'true')
  })
})

test.describe('Pro catch on the palette: try first, keep asks', () => {
  const EIGHT = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B,6B7280,10B981,F97316'

  test('a ninth colour is added, the catch names it, Undo takes it back', async ({ page }) => {
    await go(page, EIGHT)
    await expect(page.locator('.plb-hex')).toHaveCount(8)
    await page.getByRole('button', { name: 'Add a colour' }).click()
    const catchDialog = page.getByRole('dialog', { name: /Keep 9 colours/ })
    await expect(catchDialog).toBeVisible()
    await expect(catchDialog.getByRole('button', { name: 'Undo' })).toBeVisible()
    await catchDialog.getByRole('button', { name: 'Undo' }).click()
    await expect(catchDialog).toHaveCount(0)
    await expect(page.locator('.plb-hex')).toHaveCount(8)
  })

  test('contrast is free: no Pro dialog opens from the palette', async ({ page }) => {
    await go(page, EIGHT)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

test.describe('Meter: one line, from 3 of 5 used', () => {
  const seed = (page, used) => page.addInitScript((n) => {
    const d = new Date()
    const key = `vs-usage-alt-text-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    localStorage.setItem(key, String(n))
  }, used)

  test('hidden at 2 used, a count line at 3 used, a back-tomorrow line at 5', async ({ page }) => {
    await signIn(page, { plan: 'free' })
    await seed(page, 2)
    await go(page, '/create/alt-text')
    await expect(page.locator('.quota-msg')).toHaveCount(0)

    await seed(page, 3)
    await go(page, '/create/alt-text')
    await expect(page.locator('.quota-msg')).toHaveText(`${AI_LIMITS.free.daily - 3} of ${AI_LIMITS.free.daily} left today.`)
    await expect(page.locator('.quota-track')).toHaveCount(0)

    await seed(page, AI_LIMITS.free.daily)
    await go(page, '/create/alt-text')
    await expect(page.locator('.quota-msg')).toHaveText(/^Back tomorrow/)
    await expect(page.getByRole('link', { name: `Get ${AI_LIMITS.pro.daily} a day with Pro` })).toHaveAttribute('href', '/plans')
  })
})
