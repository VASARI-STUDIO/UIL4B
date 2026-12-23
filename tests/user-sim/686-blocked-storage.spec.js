// A BROWSER THAT BLOCKS SITE DATA STILL OPENS EVERY PAGE.
//
// MUTATION: main.jsx without the storageStandIn import -> the pages marked by the error screen go red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PAGES = ['/', '/discover', '/community', '/settings', '/create/palette', '/create/semantic-color', '/create/gradient',
  '/create/font-pair', '/create/type-scale', '/create/icons', '/create/tint', '/create/alt-text']

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, name, {
        configurable: true,
        get() { throw new DOMException('Access is denied for this document.', 'SecurityError') },
      })
    }
  })
})

for (const route of PAGES) {
  test(`${route} opens with storage blocked`, async ({ page }) => {
    watch(page, 'someone who blocks site data')
    await page.setViewportSize({ width: 390, height: 664 })
    await go(page, route)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached()
    await expect(page.getByText('This page stopped working')).toHaveCount(0)
    await expect(page.getByRole('main').getByRole('button').or(page.getByRole('main').getByRole('link')).first()).toBeVisible()
  })
}

// MUTATION: Settings.jsx back to one sentence for everyone -> red.
test('Settings does not say this browser keeps the work when it keeps nothing', async ({ page }) => {
  watch(page, 'someone who blocks site data')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/settings')
  await page.locator('#settab-data').click()
  const panel = page.locator('#set-data')
  await expect(panel.getByText('Your browser is blocking storage, so nothing is kept once this tab reloads or closes.')).toBeVisible()
  await expect(panel.getByText(/in this tab, gone when it reloads or closes/)).toBeVisible()
  await expect(page.getByText(/only copy|and only here|in this browser( only\.)?$/)).toHaveCount(0)
})
