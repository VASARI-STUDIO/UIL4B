// A homepage section holds an empty box until its code arrives (deferredSection.css). When that box
// is taller than the section, a visitor scrolls through blank page and the page then shrinks under
// them. The held height must never be more than the real one on a phone, nor far under it.
//
// Mutation: raise any phone min-height in deferredSection.css by 60px, or cut a section's padding
// without measuring the held heights again.
import { test, expect } from './base.js'
import { go } from './helpers.js'

const SECTIONS = ['bookmarks', 'try', 'exports', 'examples', 'plans']

for (const width of [320, 360, 390, 430, 600, 768, 1024, 1440]) {
  test(`no homepage section holds more room than it needs at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 664 })
    await page.addInitScript(() => {
      window.__held = {}
      const tick = () => {
        document.querySelectorAll('[class^="dsh-"]').forEach((el) => {
          window.__held[el.className.slice(4)] = el.getBoundingClientRect().height
        })
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await go(page, '/home')
    await expect(page.locator('.dsh-plans')).toBeAttached()
    await page.waitForFunction(() => Object.keys(window.__held).length > 0)
    for (const id of SECTIONS) {
      await page.locator(`#${id}`).evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
      await expect(page.locator(`.dsh-${id}`)).toHaveCount(0)
    }
    await page.evaluate(() => document.fonts.ready)
    const held = await page.evaluate(() => window.__held)
    expect(Object.keys(held).length, 'no section was seen holding its place').toBeGreaterThan(2)
    // From 768 up only the plans section is measured at every width.
    for (const [id, height] of Object.entries(held)) {
      if (width >= 768 && id !== 'plans') continue
      const real = await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().height)
      expect(height - real, `${id} holds ${height}px and is ${real}px`).toBeLessThanOrEqual(4)
      expect(real - height, `${id} holds ${height}px and is ${real}px`).toBeLessThanOrEqual(60)
    }
  })
}
