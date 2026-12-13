import { test, expect } from './base.js'
import { go, watch, overlaysSettled } from './helpers.js'
import { kitRail as rail, helpCard as card } from './kit-bar.js'

// `card` is the walkthrough's help card at the width: the popover named "Step N of 5: ..."
// from 768px, the steps panel named "Brand kit" on a phone.

async function pressEntry(page, width, label) {
  if (width === 390) {
    await page.locator('nav.pnav-tabs').getByRole('button', { name: 'Menu', exact: true }).click()
    const create = page.locator('.pnav-acc-trigger').filter({ hasText: 'Tools' })
    if (await create.getAttribute('aria-expanded') !== 'true') await create.click()
  } else {
    await page.getByRole('button', { name: 'Tools menu', exact: true }).click()
  }
  const cta = page.locator(width === 390 ? '.mx-sh-foot button' : '#pnav-mega .mx-foot button')
  // Phone sheet says "Build a brand kit"; the desktop foot link adds ", step by step".
  await expect(cta).toHaveText(width === 390 ? label : `${label}, step by step`)
  await cta.click()
}

for (const width of [390, 1440]) {
  test.describe(`Brand kit explicit opening at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } })

    test.beforeEach(async ({ page }) => {
      watch(page, 'returning visitor opening the brand kit card')
      await page.addInitScript(() => localStorage.setItem('vs-uikit-guide-seen', '1'))
    })

    test('start opens the seen card once, without reopening it on reload', async ({ page }) => {
      await go(page, '/create/palette')
      await pressEntry(page, width, 'Build a brand kit')
      await expect(rail(page)).toBeVisible()
      await expect(card(page)).toBeVisible()

      expect(await page.evaluate(() => localStorage.getItem('vs-uikit-guide-seen'))).toBe('1')

      // At 390 the card opens from the menu sheet. Its route link pushes past the
      // sheet's history entry, so nothing is handed back; the wait is a guard in
      // case that ever changes, since a reload during a back-traversal is cancelled.
      await overlaysSettled(page, 'the menu sheet')
      await page.reload()
      await expect(page).toHaveURL(/\/create\/palette$/)
      await expect(rail(page)).toBeVisible()
      await expect(card(page)).toHaveCount(0)
    })
  })
}
