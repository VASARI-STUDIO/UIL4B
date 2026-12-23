// The community pages fill the window from the first frame, so nothing jumps sideways when their code arrives.
//
// MUTATION: App.jsx without the app-page--edge class -> the main area starts 1240px wide and both tests go red.
import { test, expect } from './base.js'
import { go, goRaw, watch } from './helpers.js'

for (const route of ['/community', '/u/someone']) {
  test(`${route} is as wide as the window before its own code loads`, async ({ page }) => {
    watch(page, 'someone opening the community on a computer')
    await page.setViewportSize({ width: 1920, height: 1000 })
    let release
    const held = new Promise((r) => { release = r })
    await page.route(/\/assets\/(Community|CommunityProfile)-[^/]+\.(js|css)$/, async (r) => { await held; await r.continue() })
    await goRaw(page, route, { waitUntil: 'commit' })
    const box = () => page.evaluate(() => {
      const m = document.querySelector('main.app-page')
      if (!m) return null
      const r = m.getBoundingClientRect(); const s = getComputedStyle(m)
      return [Math.round(r.x), Math.round(r.width) - document.documentElement.clientWidth, s.paddingLeft, s.paddingTop]
    })
    await expect.poll(box).not.toBeNull()
    await expect(page.locator('.cm-page')).toHaveCount(0)
    const before = await box()
    release()
    await expect(page.locator('.cm-page').first()).toBeVisible()
    expect(before).toEqual([0, 0, '0px', before[3]])
    expect(await box(), 'the main area moved when the page arrived').toEqual(before)
  })
}

test('other pages keep the reading width', async ({ page }) => {
  watch(page, 'someone reading help on a computer')
  await page.setViewportSize({ width: 1920, height: 1000 })
  await go(page, '/learn/help')
  await expect(page.locator('main.app-page')).not.toHaveClass(/app-page--edge/)
})
