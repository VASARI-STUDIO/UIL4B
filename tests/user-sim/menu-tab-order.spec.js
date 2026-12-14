// OPEN CREATE WITH ArrowDown, TAB AT ONCE, KEEP TABBING: EVERY STOP IS VISITED ONCE.
//
// ArrowDown on a trigger opens the panel and, two animation frames later (the panel has to lay out first), focuses
// the first row. If the person has already pressed Tab by then, that late focus used to run anyway: it dragged
// focus back to the first row and the Tab order looped over rows already passed, so a keyboard user went round in
// a circle and never reached Open, the star or the foot links. Fix: 9b4f8b092 (PillNav.jsx, the
// requestAnimationFrame callback in the trigger's key handler returns unless the trigger still has focus).
//
// The race is made deterministic: animation frames are held (queued) from before ArrowDown until after the
// second Tab, so the late focus callback is guaranteed to fire after the person has moved on, however fast
// or slow the machine is.
//
// BREAK: delete the `if (document.activeElement !== trigger) return` line in that callback (the state of 808bf20ff)
// and the late focus lands on the first row after Tab Tab: the walk revisits it and the "once" assertion fails.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const WIDE = { width: 1440, height: 900 }

test('Create opened with ArrowDown then Tab at once: rows once each, then the promo pill, then the foot links', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: WIDE })
  const page = await ctx.newPage()
  watch(page, 'menu tab order')
  await page.addInitScript(() => {
    try { localStorage.setItem('vs-t', 'dark') } catch { /* blocked */ }
    // A gate on animation frames: while held, callbacks queue; release() runs them in order.
    const real = window.requestAnimationFrame.bind(window)
    const queue = []
    window.__rafHeld = false
    window.requestAnimationFrame = (cb) => {
      if (!window.__rafHeld) return real(cb)
      queue.push(cb)
      return -queue.length
    }
    window.__rafRelease = () => {
      window.__rafHeld = false
      const run = queue.splice(0)
      // two real frames of queued callbacks, then anything they queued
      real(() => run.forEach((cb) => cb(performance.now())))
    }
  })
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/create/palette')

  const stop = () => page.evaluate(() => {
    const el = document.activeElement
    if (!el || !el.closest('#pnav-mega')) return null
    const row = el.closest('[data-row-id]')
    if (row) return `row:${row.getAttribute('data-row-id')}`
    if (el.classList.contains('mx-pin')) return 'star'
    if (el.closest('.mx-promo')) return `promo:${(el.textContent || '').trim()}`
    if (el.closest('.mx-foot')) return `foot:${(el.textContent || '').trim()}`
    return `other:${(el.textContent || '').trim()}`
  })
  const seen = []
  const tab = async () => {
    const before = await stop()
    await page.keyboard.press('Tab')
    await expect.poll(stop, { message: 'Tab moves focus to a new stop in the panel' }).not.toBe(before)
    return stop()
  }

  await page.locator('.pnav-dest-arrow[aria-label="Tools menu"]').focus()
  await page.evaluate(() => { window.__rafHeld = true })
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#pnav-mega')).toBeVisible()
  // Tab twice before the held late-focus callback is allowed to run.
  seen.push(await tab())
  seen.push(await tab())
  await page.evaluate(() => window.__rafRelease())
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))))

  // Keep tabbing from wherever focus is now. The late callback must not have moved it.
  const rowIds = await page.locator('#pnav-mega .mx-row[data-row-id]').evaluateAll((els) => els.map((el) => `row:${el.getAttribute('data-row-id')}`))
  const footLabels = await page.locator('#pnav-mega .mx-foot a, #pnav-mega .mx-foot button').evaluateAll((els) => els.map((el) => `foot:${(el.textContent || '').trim()}`))
  expect(rowIds.length, 'the Create index lists its rows').toBeGreaterThan(8)
  expect(footLabels.length, 'the Create foot has links').toBeGreaterThan(0)
  expect(await stop(), `the late focus must not move focus off ${seen[1]}`).toBe(seen[1])
  for (let i = 0; i < rowIds.length + footLabels.length + 4; i++) {
    const next = await tab().catch(() => null)
    if (!next) break
    seen.push(next)
  }

  const walked = `walked: ${seen.join(' > ')}`
  expect(new Set(seen).size, `a stop was visited twice. ${walked}`).toBe(seen.length)
  expect(seen.filter((s) => s.startsWith('row:')), `every row once after the first Tab, in list order. ${walked}`).toEqual(rowIds.slice(0, seen.filter((s) => s.startsWith('row:')).length))
  const rowCount = seen.filter((s) => s.startsWith('row:')).length
  expect(rowCount, `the walk reaches every row. ${walked}`).toBe(rowIds.length)
  const after = seen.slice(rowCount)
  expect(after[0], 'the promo pill follows the last row').toBe('promo:Build a brand kit')
  expect(after.slice(1), 'the foot links follow, in order').toEqual(footLabels)
  await ctx.close()
})
