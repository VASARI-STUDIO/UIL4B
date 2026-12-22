// THE READING PAGES SHARE ONE FRAME AND ONE TITLE SIZE.
//
// Learn, a guide, help, principles, info, the legal pages, Credits, Compare,
// Feedback, the site map and Settings start their H1 on the same left edge and
// set it at the same size, at each width, with no sideways scroll. The frame is
// .app-page: at most 1240px wide, padded by 3% of the screen (12 to 36px).
//
// MUTATION: delete `.pv3 { margin-inline: 0; }` in plain-v3.css and the legal
// pages and Credits leave the edge at 1024 and 1440; change --fs-page-title in
// global.css and the title sizes no longer match.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const ROUTES = [
  '/learn', '/learn/colour-contrast', '/learn/help', '/learn/principles', '/info',
  '/privacy', '/terms', '/credits', '/compare/coolors', '/feedback', '/sitemap', '/settings',
]
// [width, height, shared left edge, shared title size]
const SIZES = [
  [390, 664, 12, 34], [390, 600, 12, 34], [768, 1024, 23, 38.4], [1024, 768, 31, 48], [1440, 900, 136, 48],
]

for (const [width, height, left, size] of SIZES) {
  test(`${width}x${height}: every reading page starts at ${left}px with a ${size}px title`, async ({ page }) => {
    watch(page, 'someone moving between reading pages')
    await page.setViewportSize({ width, height })
    for (const route of ROUTES) {
      await go(page, route)
      const h1 = page.locator('h1:visible').first()
      await expect(h1, `${route} has a title`).toBeVisible()
      await expect.poll(() => h1.evaluate((e) => Math.round(e.getBoundingClientRect().left)), { message: `${route} title edge` }).toBeGreaterThanOrEqual(left - 1)
      const m = await h1.evaluate((e) => ({
        left: e.getBoundingClientRect().left,
        size: parseFloat(getComputedStyle(e).fontSize),
        over: document.documentElement.scrollWidth - window.innerWidth,
      }))
      expect.soft(Math.abs(m.left - left), `${route} title edge is ${m.left}`).toBeLessThanOrEqual(1.5)
      expect.soft(Math.abs(m.size - size), `${route} title size is ${m.size}`).toBeLessThanOrEqual(0.5)
      expect.soft(m.over, `${route} scrolls sideways`).toBeLessThanOrEqual(0)
    }
  })
}

test('1440: Settings fills its frame instead of leaving one side empty', async ({ page }) => {
  watch(page, 'someone opening Settings on a wide screen')
  await go(page, '/settings')
  const card = page.locator('.settings-section:visible .settings-card').first()
  await expect(card).toBeVisible()
  const box = await card.boundingBox()
  expect(Math.abs(box.x + box.width - (1440 - 136)), 'cards end on the right edge of the frame').toBeLessThanOrEqual(2)
})

test('1440: a site map row with a preview is no taller than 100px', async ({ page }) => {
  watch(page, 'someone scanning the site map')
  await go(page, '/sitemap')
  const row = page.locator('.mk-row:not(.mk-row--text)').first()
  await expect(row).toBeVisible()
  expect((await row.boundingBox()).height).toBeLessThanOrEqual(100)
})
