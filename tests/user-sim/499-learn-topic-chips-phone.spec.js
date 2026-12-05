// On a phone every chip in the Learn topic bar is on screen and can be tapped,
// "Using UI L4B" included.
//
// MUTATION (restore after): put `.lidx-topic-using` back in the `display: none`
// list under `@media (max-width: 767px)` in src/styles/pages/surface.css -> red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA })

test('at 390px every topic chip, "Using UI L4B" too, is visible inside the gutter and jumps to its section', async ({ page }) => {
  watch(page, 'a phone reader using the Learn topic bar')
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
  await go(page, '/learn')
  const bar = page.getByRole('navigation', { name: 'Guide topics' })
  const chips = bar.getByRole('link')
  await expect(chips).toHaveCount(5)

  const rects = await chips.evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect()
    return { text: e.textContent.trim(), w: r.width, h: r.height, left: r.left, right: r.right }
  }))
  for (const r of rects) {
    expect(r.w, `${r.text} has no width`).toBeGreaterThan(0)
    expect(r.h, `${r.text} is under 44px tall`).toBeGreaterThanOrEqual(44)
    expect(r.left, `${r.text} is cut off on the left`).toBeGreaterThanOrEqual(15)
    expect(r.right, `${r.text} is cut off on the right`).toBeLessThanOrEqual(390 - 15)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.screenshot({ path: '../../.claude/scratch/71/learn-chips-390.png' })

  await chips.filter({ hasText: 'Using UI L4B' }).tap()
  await expect(page).toHaveURL((u) => u.hash === '#learn-topic-using-uil4b')
  await expect(page.locator('#learn-topic-using-uil4b-h')).toBeInViewport()
})
