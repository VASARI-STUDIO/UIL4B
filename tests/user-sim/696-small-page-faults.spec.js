// Four small page faults: long brand names, the floating Feedback button, an empty
// "Leaves as" heading, and the sync notice pushing the phone dashboard down.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { half } from './fixtures/dashboard-projects.js'
import { freeFormats } from '../../src/config/exportFormats.js'

const UID = 'test-uid-free'
const rows = (list) => Object.fromEntries(list.map((p) => [`users/${UID}/projects/${p.id}`, { project: p, updatedAt: p.updatedAt, deletedAt: null }]))
const LONG = 'Harbourside Community Arts Festival 2027 rebrand'

test.describe('1: a long brand name stays in its row', () => {
  for (const width of [320, 768, 900, 1023, 1440, 1920]) {
    test(`name, progress line and button stay apart at ${width}`, async ({ page }) => {
      watch(page, 'a designer with a long client name')
      await page.setViewportSize({ width, height: 900 })
      await signIn(page, { plan: 'free', projects: [{ ...half(), name: LONG }] })
      await go(page, '/projects')
      const row = page.locator('[data-testid="brand-rows"] .dc-b').first()
      await expect(row).toBeVisible()
      const boxes = await row.evaluate((li) => {
        const box = (s) => { const r = li.querySelector(s).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width } }
        return { row: li.getBoundingClientRect().right, name: box('.bn'), line: box('.nx'), btn: box('.dc-btn2'), view: window.innerWidth }
      })
      const apart = (a, b) => a.r <= b.l + 1 || b.r <= a.l + 1 || a.b <= b.t + 1 || b.b <= a.t + 1
      expect(apart(boxes.name, boxes.btn), JSON.stringify(boxes)).toBe(true)
      expect(apart(boxes.line, boxes.btn), JSON.stringify(boxes)).toBe(true)
      expect(boxes.name.r).toBeLessThanOrEqual(Math.min(boxes.row, boxes.view) + 1)
      expect(boxes.line.w, 'the progress line is squeezed').toBeGreaterThanOrEqual(160)
    })
  }
})

test.describe('2: the floating Feedback button only where it covers nothing', () => {
  for (const [route, hidden, shown] of [['/learn/help', 1439, 1440], ['/projects', 1519, 1520], ['/community', 1719, 1720]]) {
    test(`${route}: not drawn at ${hidden}, drawn at ${shown}`, async ({ page }) => {
      watch(page, 'someone using a mouse')
      await page.setViewportSize({ width: hidden, height: 900 })
      await signIn(page, { plan: 'free' })
      await go(page, route)
      const button = page.locator('.global-feedback-btn')
      await expect(button).toBeHidden()
      const inset = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--feedback-inset').trim())
      expect(await inset()).toBe('')
      await expect(page.locator('footer.sp-footer').getByRole('link', { name: 'Send feedback' })).toHaveCount(1)
      await page.setViewportSize({ width: shown, height: 900 })
      await expect(button).toBeVisible()
      expect(await inset()).not.toBe('')
    })
  }
})

test.describe('2b: where the button steps aside, what stood beside it still works', () => {
  for (const width of [768, 1280, 1439]) {
    test(`/login at ${width} has a visible Report a problem`, async ({ page }) => {
      watch(page, 'someone who cannot sign in')
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/login')
      await expect(page.locator('.global-feedback-btn')).toBeHidden()
      await expect(page.getByRole('button', { name: 'Report a problem' })).toBeVisible()
    })
  }
})

test.describe('3: no heading over an empty list on /learn/help', () => {
  test('"Leaves as" shows only with files under it', async ({ page }) => {
    watch(page, 'someone reading how colours work')
    await go(page, '/learn/help')
    await expect(page.locator('.hlr-stop').first()).toBeAttached()
    await expect(page.locator('.hlr-leaves')).toHaveCount(freeFormats().length ? 1 : 0)
  })
})

test.describe('4: a refused projects read on a phone moves nothing', () => {
  const PHONE = { width: 390, height: 664 }
  const watchShifts = (page) => page.addInitScript(() => {
    window.__shift = 0
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__shift += e.value }).observe({ type: 'layout-shift', buffered: true })
  })
  const notice = (page) => page.locator('[data-testid="sync-notice"][data-sync-channel="projects"]')

  test('nothing on the device: the page says it, and no notice sits above it', async ({ page }) => {
    watch(page, 'a designer whose account refuses the read')
    await page.setViewportSize(PHONE)
    await watchShifts(page)
    await signIn(page, { plan: 'free', projects: [], deny: ['sync/projects'] })
    await go(page, '/projects')
    await expect(page.getByText("Your brands didn't load. Tools still work. Signing out and back in usually clears it.")).toBeVisible()
    await page.waitForTimeout(2000)
    await expect(notice(page)).toHaveCount(0)
    expect(await page.evaluate(() => window.__shift)).toBeLessThan(0.02)
  })

  test('a delete that has not reached the account keeps the notice, even with nothing left to list', async ({ page }) => {
    watch(page, 'a designer who deleted their only brand')
    await page.setViewportSize(PHONE)
    await signIn(page, { plan: 'free', projects: [], projectTombstones: { 'p-gone': new Date().toISOString() }, deny: ['sync/projects'] })
    await go(page, '/projects')
    await page.waitForTimeout(2000)
    await expect(notice(page)).toBeVisible()
  })

  test('projects on the device: the notice sits above the tab bar and reserves no height', async ({ page }) => {
    watch(page, 'a designer with a brand on this phone')
    await page.setViewportSize(PHONE)
    await watchShifts(page)
    const brand = half()
    await signIn(page, { plan: 'free', projects: [brand], docs: rows([brand]), deny: [{ path: 'sync/projects', ops: ['get'] }] })
    await go(page, '/projects')
    await expect(notice(page)).toBeVisible()
    await expect(notice(page)).toHaveAttribute('role', 'alert')
    const at = await page.evaluate(() => ({
      noticeH: getComputedStyle(document.documentElement).getPropertyValue('--notice-h').trim(),
      bottom: document.querySelector('.sync-notice').getBoundingClientRect().bottom,
      bar: document.querySelector('.pnav-tabs').getBoundingClientRect().top,
    }))
    expect(['', '0px']).toContain(at.noticeH)
    expect(at.bottom).toBeLessThanOrEqual(at.bar)
    expect(await page.evaluate(() => window.__shift)).toBeLessThan(0.02)
  })
})
