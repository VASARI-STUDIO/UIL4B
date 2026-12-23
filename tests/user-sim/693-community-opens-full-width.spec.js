// The community pages fill the window from the first frame, so nothing jumps sideways when their code arrives.
//
// MUTATION: App.jsx without the app-page--edge class -> the main area starts 1240px wide and the first two tests go red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const route of ['/community', '/u/someone']) {
  test(`${route} is as wide as the window before its own code loads`, async ({ page }) => {
    watch(page, 'someone opening the community on a computer')
    await page.setViewportSize({ width: 1920, height: 1000 })
    // Every width the main area is drawn at, frame by frame, with the page's own code held back a moment.
    await page.addInitScript(() => {
      window.mainBoxes = []
      const note = () => {
        const m = document.querySelector('main.app-page')
        if (m) {
          const r = m.getBoundingClientRect()
          const box = [Math.round(r.x), Math.round(r.width) - document.documentElement.clientWidth, getComputedStyle(m).paddingLeft].join(' ')
          if (window.mainBoxes.at(-1) !== box) window.mainBoxes.push(box)
          if (!document.querySelector('.cm-page')) window.sawWait = true
        }
        requestAnimationFrame(note)
      }
      requestAnimationFrame(note)
    })
    await page.route(/\/assets\/(Community|CommunityProfile)-[^/]+\.js$/, async (r) => {
      await new Promise((done) => { setTimeout(done, 800) })
      await r.continue()
    })
    await go(page, route)
    await expect(page.locator('.cm-page').first()).toBeVisible()
    expect(await page.evaluate(() => window.sawWait), 'the page was never seen before its code arrived').toBe(true)
    expect(await page.evaluate(() => window.mainBoxes), 'the main area moved when the page arrived').toEqual(['0 0 0px'])
  })
}

test('other pages keep the reading width', async ({ page }) => {
  watch(page, 'someone reading help on a computer')
  await page.setViewportSize({ width: 1920, height: 1000 })
  await go(page, '/learn/help')
  await expect(page.locator('main.app-page')).not.toHaveClass(/app-page--edge/)
})
