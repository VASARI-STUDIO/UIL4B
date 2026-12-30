// Release gates batch: walls that follow the one plan (limit row, meter, Pro catch)
// and the phone keyboard fix on the Brand Starter.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { openPaletteTools } from './palette-helpers.js'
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
    await expect(page.locator('.pal-hex')).toHaveCount(8)
    await page.getByRole('button', { name: 'Add a colour' }).click()
    const catchDialog = page.getByRole('dialog', { name: /Keep all 9 colours/ })
    await expect(catchDialog).toBeVisible()
    await expect(catchDialog.getByRole('button', { name: 'Undo' })).toBeVisible()
    await catchDialog.getByRole('button', { name: 'Undo' }).click()
    await expect(catchDialog).toHaveCount(0)
    await expect(page.locator('.pal-hex')).toHaveCount(8)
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
    await expect(page.locator('.quota-msg--out')).toHaveText(/^Your next \d+ AI generations arrive (today|tomorrow) at /)
    const proLine = page.locator('.quota-msg:not(.quota-msg--out)')
    await expect(proLine).toContainText(`Pro gives you ${AI_LIMITS.pro.daily} a day.`)
    await expect(page.getByRole('link', { name: 'See what Pro adds' }).filter({ visible: true })).toHaveAttribute('href', '/plans')
  })
})

// The undo runs on the page that opened the catch. Nothing else may keep the trial:
// not History, not the saved design when the page is left or reloaded.
test.describe('Pro catch on the palette: the trial is never kept', () => {
  const EIGHT = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B,6B7280,10B981,F97316'
  const TEN = ['14224A', '249EAF', 'F2C14E', '2563EB', 'C0392B', '6B7280', '10B981', 'F97316', 'D651A6', '7C3AED'].map((h) => `#${h}`)
  const savedCount = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('vs-current-design') || '{}').palette?.colors || []).length)
  const historyMax = (page) => page.evaluate(() => Math.max(0, ...JSON.parse(localStorage.getItem('vs-palette-history') || '[]').map((h) => h.colors.length)))
  const raiseColourCatch = async (page) => {
    await go(page, EIGHT)
    await expect(page.locator('.pal-hex')).toHaveCount(8)
    // Let the eight be saved and recorded before the trial.
    await page.waitForTimeout(1200)
    await page.getByRole('button', { name: 'Add a colour' }).click()
    const dialog = page.getByRole('dialog', { name: /Keep all 9 colours/ })
    await expect(dialog).toBeVisible()
    await expect(page.locator('.pal-hex')).toHaveCount(9)
    // Longer than both the save (0.2s) and the History (0.9s) debounces.
    await page.waitForTimeout(1500)
    return dialog
  }

  test('History never records the trial, so it cannot hand it back after Undo', async ({ page }) => {
    const dialog = await raiseColourCatch(page)
    expect(await historyMax(page), 'the nine-colour trial was written to History').toBe(8)
    await dialog.getByRole('button', { name: 'Undo' }).click()
    await expect(page.locator('.pal-hex')).toHaveCount(8)
    await page.waitForTimeout(1200)
    expect(await historyMax(page)).toBe(8)
  })

  test('a History entry past the free cap restores as the free eight', async ({ page }) => {
    await go(page, EIGHT)
    await expect(page.locator('.pal-hex')).toHaveCount(8)
    await page.waitForTimeout(1200)
    // An older entry past the free cap, shaped like a real one (from a Pro session or an older build).
    await page.evaluate((colors) => {
      const list = JSON.parse(localStorage.getItem('vs-palette-history') || '[]')
      localStorage.setItem('vs-palette-history', JSON.stringify([...list, { ...list[0], colors, seed: colors[0], seedInput: colors[0], harmony: 'analogous', at: 1 }]))
    }, TEN)
    await go(page, EIGHT)
    await expect(page.locator('.pal-hex')).toHaveCount(8)
    await (await openPaletteTools(page)).getByRole('menuitem', { name: 'History' }).click()
    const menu = page.getByRole('menu', { name: 'Palette history' })
    await expect(menu).toBeVisible()
    await menu.getByRole('menuitem').last().click()
    await expect(page.locator('.pal-hex'), 'a free account restored a ten-colour board').toHaveCount(8)
    await expect(page.locator('.pal-hex').first()).toHaveText(/14224A/i)
  })

  test('leaving for /plans with the catch open keeps the eight saved, and the board comes back at eight', async ({ page }) => {
    const dialog = await raiseColourCatch(page)
    expect(await savedCount(page), 'the trial was saved over the design').toBe(8)
    await dialog.getByRole('link', { name: 'See all plans' }).click()
    await page.waitForURL(/\/plans/)
    expect(await savedCount(page)).toBe(8)
    await go(page, '/create/palette')
    await expect(page.locator('.pal-hex')).toHaveCount(8)
  })

  test('a reload with the catch open opens the eight', async ({ page }) => {
    await raiseColourCatch(page)
    expect(await savedCount(page), 'the trial was saved over the design').toBe(8)
    await go(page, '/create/palette')
    await expect(page.locator('.pal-hex')).toHaveCount(8)
  })

  test('a saved board past the free cap opens within it for a free account', async ({ page }) => {
    await go(page, EIGHT)
    await expect(page.locator('.pal-hex')).toHaveCount(8)
    await page.waitForTimeout(600)
    await page.evaluate((colors) => {
      const d = JSON.parse(localStorage.getItem('vs-current-design'))
      d.palette = { ...d.palette, colors, baseColors: colors }
      localStorage.setItem('vs-current-design', JSON.stringify(d))
    }, TEN)
    await go(page, '/create/palette')
    await expect(page.locator('.pal-hex'), 'a free account opened a ten-colour saved board').toHaveCount(8)
    // Display only: the ten stay saved until the person edits the board.
    await page.waitForTimeout(800)
    expect(await savedCount(page), 'the trim on load was saved over the board').toBe(10)
  })
})

// The free-cap trim on load must never cost a paying customer colours: it waits
// for sign-in, ignores a plan that settled on free only because it could not be
// read, and is never saved.
test.describe('Palette: a Pro board is never trimmed by a plan read late or wrongly', () => {
  const EIGHT = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B,6B7280,10B981,F97316'
  const savedCount = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('vs-current-design') || '{}').palette?.colors || []).length)

  const saveTenAsPro = async (page) => {
    await signIn(page, { plan: 'pro' })
    await go(page, EIGHT)
    await expect(page.locator('.pal-hex')).toHaveCount(8)
    await page.getByRole('button', { name: 'Add a colour' }).click()
    await page.getByRole('button', { name: 'Add a colour' }).click()
    await expect(page.locator('.pal-hex')).toHaveCount(10)
    await expect.poll(() => savedCount(page)).toBe(10)
  }
  const reopen = async (page, opts) => {
    const next = await page.context().newPage()
    await signIn(next, { plan: 'pro', ...opts })
    await go(next, '/create/palette')
    // Past the sign-in delay, the plan read and the save debounce.
    await next.waitForTimeout(3500)
    return next
  }

  test('sign-in answering late: the ten colours stay on the board and saved', async ({ page }) => {
    await saveTenAsPro(page)
    const next = await reopen(page, { authDelay: 2000 })
    expect(await savedCount(next), 'a Pro board was trimmed and saved while sign-in was still loading').toBe(10)
    await expect(next.locator('.pal-hex')).toHaveCount(10)
  })

  test('the plan cannot be read: the ten colours stay saved', async ({ page }) => {
    await saveTenAsPro(page)
    const next = await reopen(page, { deny: [{ path: 'users/test-uid-pro', ops: ['watch'] }] })
    expect(await savedCount(next), 'a Pro board was trimmed and saved on a plan that failed to load').toBe(10)
    await expect(next.locator('.pal-hex')).toHaveCount(10)
  })

})
