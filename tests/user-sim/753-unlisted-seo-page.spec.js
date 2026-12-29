// The SEO tool is offered nowhere, and an old link to it still opens it.
//
// MUTATION: put the `seo` row back in toolIndex.js, or the link back in
// SiteMap.jsx, and the first tests go red. Drop '/seo' from UNLISTED_PAGES in
// routeMeta.js and the robots check goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height } })

    test('no page links to it', async ({ page }) => {
      watch(page, 'someone looking through what is on offer')
      for (const route of ['/', '/tools', '/sitemap', '/info', '/plans', '/learn', '/learn/help', '/discover']) {
        await go(page, route)
        await expect(page.locator('a[href="/"], a[href="/home"]').first(), `${route} did not render`).toBeAttached()
        await expect(page.locator('a[href^="/seo"]'), `${route} links to it`).toHaveCount(0)
        await expect(page.getByText(/SEO (Inspector|Investigator)|SERP Inspector/), `${route} names it`).toHaveCount(0)
      }
    })

    test('search does not offer it', async ({ page }) => {
      watch(page, 'someone searching for a tool')
      await go(page, '/tools')
      await page.keyboard.press('Control+k')
      const dialog = page.getByRole('dialog', { name: /search/i })
      const input = dialog.locator('.cp-input')
      await input.fill('contrast')
      await expect(dialog.locator('.cp-item').first()).toBeVisible()
      for (const query of ['seo', 'serp', 'investigator', 'structured data']) {
        await input.fill(query)
        await expect(input).toHaveValue(query)
        await expect(dialog.locator('.cp-item-label').filter({ hasText: /SEO|SERP/ }), query).toHaveCount(0)
      }
    })

    test('an old link still opens it, under one name on every tab', async ({ page }) => {
      watch(page, 'someone following a saved link')
      await go(page, '/seo')
      await expect(page).toHaveTitle('SEO Investigator | UI L4B')
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,follow')
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
      for (const tab of ['Meta & SERP', 'Structured data', 'Content analysis']) {
        await page.getByRole('tab', { name: tab }).click()
        await expect(page.locator('h1')).toHaveText('SEO Investigator')
      }
      await expect(page.getByRole('tabpanel')).toBeVisible()
    })
  })
}
