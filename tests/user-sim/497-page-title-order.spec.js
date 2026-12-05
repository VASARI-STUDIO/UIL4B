// Every page title reads "<page> | UI L4B": the page's own words first, the brand last, as
// the tool pages already do, and no title runs past 60 characters (search results cut there).
// The homepage keeps its own sentence.
//
// MUTATIONS (each seen red, then restored):
//   - routeMetaMap.js: put one title back as "UI L4B | Privacy"  -> /privacy goes red.
//   - NotFound.jsx: put its title back as "UI L4B | Page not found"  -> the unknown route goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
})

const ROUTES = ['/tools', '/plans', '/community', '/feedback', '/info', '/learn/help', '/credits', '/privacy',
  '/terms', '/sitemap', '/learn/type-scales', '/create/gradient', '/login', '/not-a-real-page']

for (const route of ROUTES) {
  test(`${route} puts the page first and the brand last`, async ({ page }) => {
    watch(page, 'a visitor reading the browser tab')
    await go(page, route)
    await expect.poll(() => page.title()).toMatch(/^[^|]+ \| UI L4B$/)
    expect((await page.title()).length).toBeLessThanOrEqual(60)
  })
}
