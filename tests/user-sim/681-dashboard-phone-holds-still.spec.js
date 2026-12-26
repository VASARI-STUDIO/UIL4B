// The dashboard on a phone keeps its place while the account's brands arrive.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { MINUTE, ago, complete, half, many } from './fixtures/dashboard-projects.js'

const UID = 'test-uid-free'
const rows = (list) => Object.fromEntries(list.map((p) => [`users/${UID}/projects/${p.id}`, { project: p, updatedAt: p.updatedAt, deletedAt: null }]))
const CASES = [
  // An account with no brand waits for its list on every visit, so it must hold completely still. One with
  // brands waits only on a device that has never shown them; the rows then push the tools down once.
  ['no brand', [], 0.01],
  ['one brand', [half()], 0.05],
  ['two brands', [complete('p-done', 'Violet Lime', ago(10 * MINUTE)), half()], 0.1],
  ['three brands', many(3), 0.18],
]

for (const [name, list, most] of CASES) {
  test(`the phone dashboard holds its place when an account with ${name} answers late`, async ({ page }) => {
    watch(page, `a designer on a phone, new to this device, with ${name} on the account`)
    await page.setViewportSize({ width: 390, height: 664 })
    await page.addInitScript(() => {
      window.__shifts = []
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) window.__shifts.push({ v: e.value, at: Math.round(e.startTime), who: e.sources.map((s) => `${s.node?.className || s.node?.nodeName} ${Math.round(s.previousRect.y)}>${Math.round(s.currentRect.y)} h${Math.round(s.previousRect.height)}>${Math.round(s.currentRect.height)}`) })
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await signIn(page, { plan: 'free', projects: [], docs: rows(list), slowReads: [{ path: 'sync/projects', ms: 1500 }] })
    await go(page, '/projects')
    // The answer has landed once every project has its cover, or the empty account its New project tile.
    if (list.length) await expect(page.locator('.ws li[data-project]')).toHaveCount(list.length, { timeout: 10_000 })
    else await expect(page.locator('.ws [data-new]')).toBeVisible({ timeout: 10_000 })
    await page.waitForTimeout(1500)
    const shifts = await page.evaluate(() => window.__shifts)
    const total = shifts.reduce((sum, s) => sum + s.v, 0)
    expect(total, JSON.stringify(shifts, null, 1)).toBeLessThan(most)
  })
}
