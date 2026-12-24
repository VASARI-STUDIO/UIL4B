// Community (/community) is findable: it is a row in the Discover menu on a
// desktop and on a phone, a card on the /discover hub, and a result in site
// search for the words a visitor would type. Each of these was missing while
// the row was parked as Soon.
//
// The footer is deliberately not covered here: it is the same site footer as on every
// other page, and 375 test 12 checks it on the libraries.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.describe('Community is findable from Discover', () => {
  test('the Discover menu lists Community at 1440', async ({ page }) => {
    watch(page, 'a visitor looking for the community page in the Discover menu')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/discover')
    await page.getByRole('button', { name: 'Discover menu', exact: true }).click()
    const menu = page.getByRole('region', { name: 'Discover menu' })
    await expect(menu).toBeVisible()
    // POSITIVE CONTROL: a library row is in the same menu.
    await expect(menu.locator('a:not(.pnav-reco-link)', { hasText: 'Palette Library' })).toBeVisible()
    const row = menu.locator('a.mx-tool', { hasText: 'Community' })
    await expect(row).toHaveCount(1)
    await expect(row).toHaveAttribute('href', '/community')
    await expect(row.locator('.soon-badge')).toHaveCount(0)
  })

  // The phone has no Discover section in a menu sheet now: the Discover tab is a link to /discover, and Community
  // is reached from the hub's "Also in Discover" line there.
  test('on a 390 phone the Discover tab leads to Community as a 44px target', async ({ page }) => {
    watch(page, 'a phone visitor looking for the community page')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/palette')
    await page.locator('nav.pnav-tabs').getByRole('link', { name: 'Discover', exact: true }).click()
    await expect(page).toHaveURL(/\/discover$/)
    const link = page.locator('main a[href="/community"]')
    await expect(link).toHaveCount(1)
    await expect(link).toContainText('Community')
    await link.scrollIntoViewIfNeeded()
    expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44)
  })

  test('the /discover hub links to Community', async ({ page }) => {
    watch(page, 'a visitor on the Discover hub')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/discover')
    // POSITIVE CONTROL: a library card is on the hub.
    await expect(page.locator('main a[href="/discover/palettes"]').first()).toBeVisible()
    // The V3 Discover index lists Community in its "Also in Discover" line.
    const link = page.locator('main .srf-also a[href="/community"]')
    await expect(link).toHaveCount(1)
    await expect(link).toHaveText('Community')
    await link.click()
    await expect(page).toHaveURL((url) => url.pathname === '/community')
  })

  for (const word of ['community', 'inspiration', 'submit']) {
    test(`site search for "${word}" finds Community`, async ({ page }) => {
      watch(page, `a visitor searching for ${word}`)
      await page.setViewportSize({ width: 1440, height: 900 })
      await go(page, '/discover')
      await page.locator('.pnav-find').click()
      const input = page.locator('.cp-input')
      await expect(input).toBeVisible()
      await input.fill(word)
      await expect(page.locator('.cp-empty')).toHaveCount(0)
      const hit = page.locator('.cp-item', { hasText: 'Community' }).first()
      await expect(hit).toBeVisible()
      await hit.click()
      await expect(page).toHaveURL((url) => url.pathname === '/community')
    })
  }
})
