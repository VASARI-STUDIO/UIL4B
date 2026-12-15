// ICON CUSTOMISER: "SEE EVERY STYLE" LINKS TO THE ICON'S STYLES PAGE.
//
// An icon drawn in more than one style carries a plain link under its Styles section to
// /create/icons/<prefix:name>/styles, the whole Iconify name URL-encoded. A one-style icon has no Styles
// section and so no link. This spec checks the link only; the page behind it is a separate route.
//
//   1. Phosphor's arrow-right: the link reads "See every style" and its href is
//      /create/icons/ph%3Aarrow-right/styles.
//   2. Open from another style (arrow-right-bold) and the href follows the open icon.
//   3. Lucide's arrow-right has one style: no link on the page.
//
// HOW TO SEE EACH FAIL (src/ unless named):
//   drop encodeURIComponent from the `to` in StylesSection        -> items 1 and 2 fail (the colon stays raw)
//   build the href from `packLabel` instead of `fullName`         -> items 1 and 2 fail
//   render the Link outside the `styleTiles.length > 1` block     -> item 3 fails
import { test, expect } from './base.js'
import { go, pickIconPack, signIn, watch } from './helpers.js'

const LINK = '.ied-sty-all'

async function openIcon(page, cell) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await pickIconPack(page, cell.split('|')[0])
  await page.getByLabel('Search icons').first().fill('arrow-right')
  const target = page.locator(`.ic[data-ic="${cell}"]`)
  await expect(target).toBeVisible({ timeout: 20000 })
  await target.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20000 })
}

test('a multi-style icon links to its styles page by its full encoded name', async ({ page }) => {
  watch(page, 'someone wanting to see every style of an icon')
  await openIcon(page, 'ph|arrow-right|')
  const link = page.locator(LINK)
  await expect(link).toBeVisible({ timeout: 20000 })
  await expect(link).toHaveText('See every style')
  await expect(link).toHaveAttribute('href', '/create/icons/ph%3Aarrow-right/styles')
})

test('the link follows the style that is open', async ({ page }) => {
  watch(page, 'someone on the Bold style of an icon')
  await openIcon(page, 'ph|arrow-right|')
  await page.locator('.ied-sty-tile[data-style="bold"]').click()
  await expect(page.locator('.ied-title')).toHaveText('arrow-right-bold', { timeout: 20000 })
  await expect(page.locator(LINK)).toHaveAttribute('href', '/create/icons/ph%3Aarrow-right-bold/styles', { timeout: 20000 })
})

test('an icon with one style has no link', async ({ page }) => {
  watch(page, 'someone opening a one-style icon')
  await openIcon(page, 'lucide|arrow-right|')
  await page.waitForTimeout(1500)
  await expect(page.locator(LINK)).toHaveCount(0)
})
