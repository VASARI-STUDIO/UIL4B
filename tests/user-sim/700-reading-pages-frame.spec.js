// THE READING PAGES SHARE ONE FRAME AND ONE TITLE SIZE.
//
// Learn, a guide, help, principles, info, the legal pages, Credits,
// Feedback, the site map and Settings start their H1 on the same left edge and
// set it at the same size, at each width, with no sideways scroll. The frame is
// .app-page: at most 1240px of content, padded by 3% of the screen (16 to 36px).
//
// MUTATION: delete `.pv3 { margin-inline: 0; }` in plain-v3.css and the legal
// pages and Credits leave the edge at 1024 and 1440; change --fs-page-title in
// global.css and the title sizes no longer match; give `.stg.stg
// .settings-section` a max-width of 760px in settings-v3.css and the Settings
// cards stop short of the right edge from 1024 to 1199.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const ROUTES = [
  '/learn', '/learn/colour-contrast', '/learn/help', '/learn/principles', '/info',
  '/privacy', '/terms', '/credits', '/feedback', '/sitemap', '/settings',
]
// Settings has a narrower centred column (1060px) and its own title size.
// width: [left edge, title size]
const SETTINGS = { 390: [16, 36], 768: [23, 48], 1024: [31, 48], 1440: [190, 48] }
// [width, height, shared left edge, shared title size]
const SIZES = [
  [390, 664, 16, 34], [390, 600, 16, 34], [768, 1024, 23, 38.4], [1024, 768, 31, 48], [1440, 900, 100, 48],
]

for (const [width, height, left, size] of SIZES) {
  test(`${width}x${height}: reading pages start at ${left}px with a ${size}px title, Settings at ${SETTINGS[width][0]}px with ${SETTINGS[width][1]}px`, async ({ page }) => {
    watch(page, 'someone moving between reading pages')
    await page.setViewportSize({ width, height })
    for (const route of ROUTES) {
      const [edge, title] = route === '/settings' ? SETTINGS[width] : [left, size]
      await go(page, route)
      const h1 = page.locator('h1:visible').first()
      await expect(h1, `${route} has a title`).toBeVisible()
      await expect.poll(() => h1.evaluate((e) => Math.round(e.getBoundingClientRect().left)), { message: `${route} title edge` }).toBeGreaterThanOrEqual(edge - 1)
      const m = await h1.evaluate((e) => ({
        left: e.getBoundingClientRect().left,
        size: parseFloat(getComputedStyle(e).fontSize),
        over: document.documentElement.scrollWidth - window.innerWidth,
      }))
      expect.soft(Math.abs(m.left - edge), `${route} title edge is ${m.left}`).toBeLessThanOrEqual(1.5)
      expect.soft(Math.abs(m.size - title), `${route} title size is ${m.size}`).toBeLessThanOrEqual(0.5)
      expect.soft(m.over, `${route} scrolls sideways`).toBeLessThanOrEqual(0)
    }
  })
}

test('1440: Settings fills its centred column instead of leaving one side empty', async ({ page }) => {
  watch(page, 'someone opening Settings on a wide screen')
  await go(page, '/settings')
  const card = page.locator('.settings-section:visible .settings-card').first()
  await expect(card).toBeVisible()
  const box = await card.boundingBox()
  expect(Math.abs(box.x + box.width - (190 + 1060)), 'cards end on the right edge of the column').toBeLessThanOrEqual(2)
})

// [width, the column's right edge: the width less its 3% side padding, until the
// 1060px column is narrower than that and centres]
for (const [width, edge] of [[1024, 993], [1100, 1067], [1199, 1130]]) {
  test(`${width}: the one-column Settings cards reach the right edge of the column`, async ({ page }) => {
    watch(page, 'someone opening Settings on a small laptop')
    await page.setViewportSize({ width, height: 800 })
    await go(page, '/settings')
    await expect(page.locator('.settings-section:visible .settings-card').first()).toBeVisible()
    // The one-column sections. Plan and billing draws plan tiers, not cards, when signed out.
    for (const id of ['accessibility', 'language', 'data', 'privacy']) {
      await page.locator(`#settab-${id}`).click()
      const cards = page.locator(`#set-${id} .settings-card`)
      await expect(cards.first(), `${id} has a card`).toBeVisible()
      const right = await cards.evaluateAll((els) => Math.max(...els.map((e) => e.getBoundingClientRect().right)))
      expect.soft(Math.abs(right - edge), `${id}: cards end at ${right}px, the column at ${edge}px`).toBeLessThanOrEqual(2)
    }
  })
}

// [width, height, the frame's right edge]. The panel is the form's card from 900
// up and has no card below it.
// MUTATION: give `.fb-page` a max-width of 1064px and 1199 and 1440 stop short.
for (const [width, height, edge] of [[768, 1024, 745], [899, 1024, 872], [1199, 800, 1163], [1440, 900, 1340]]) {
  test(`${width}: the Feedback form reaches the right edge of the frame`, async ({ page }) => {
    watch(page, 'someone sending feedback on a tablet')
    await page.setViewportSize({ width, height })
    await go(page, '/feedback')
    const panel = page.locator('.fb-page .fb-panel')
    await expect(panel).toBeVisible()
    const box = await panel.boundingBox()
    expect(Math.abs(box.x + box.width - edge), `the form ends at ${box.x + box.width}px`).toBeLessThanOrEqual(2)
  })
}

// MUTATION: set `.ic-split` back to `200px minmax(0, 68ch)` in info.css.
for (const [width, edge] of [[1024, 993], [1440, 1340]]) {
  test(`${width}: the Info sections reach the right edge of the frame`, async ({ page }) => {
    watch(page, 'someone reading Info on a wide screen')
    await page.setViewportSize({ width, height: 800 })
    await go(page, '/info')
    const sections = page.locator('.ic-sections').first()
    await expect(sections).toBeVisible()
    const box = await sections.boundingBox()
    expect(Math.abs(box.x + box.width - edge), `the sections end at ${box.x + box.width}px`).toBeLessThanOrEqual(2)
  })
}

test('1440: a site map row with a preview is no taller than 100px', async ({ page }) => {
  watch(page, 'someone scanning the site map')
  await go(page, '/sitemap')
  const row = page.locator('.mk-row:not(.mk-row--text)').first()
  await expect(row).toBeVisible()
  expect((await row.boundingBox()).height).toBeLessThanOrEqual(100)
})
