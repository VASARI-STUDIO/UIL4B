// BACK CLOSES THE PRO POPUP, NOT THE WINDOW UNDER IT, ON TABLETS AND COMPUTERS.
//
// 696 holds the same promise on phones, where every popup gets a Back step by
// itself. From 768 wide the popup has to ask for one.
//
// What breaks it, in the source: drop the useCloseOnBack call in
// ProUpgradeModal.jsx. Back then closes the colour page window and leaves the
// popup, and with no window under it Back leaves the tool.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { routeKitPage } from './kit-page-route.js'
import { withAvailability } from './price-payload.js'

const here = (page) => new URL(page.url()).pathname
const overlays = (page) => page.evaluate(() => (history.state?.__overlays || []).length)
const popup = (page) => page.locator('.pg-dialog')
const sheet = (page) => page.locator('.kps-sheet')

async function popupOverWindow(page) {
  watch(page, 'someone on a wide screen pressing Back with the Pro offer open')
  await routeKitPage(page)
  await page.route('**/api/get-prices*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability({ monthly: { usd: 9 }, yearly: { usd: 60 } })) }))
  await go(page, '/info')
  await go(page, '/create/palette')
  await page.getByRole('button', { name: 'Save or share' }).filter({ visible: true }).first().click()
  await page.getByRole('button', { name: /Download colour page/ }).click()
  await sheet(page).getByRole('radio', { name: /^Foundry/ }).check({ force: true })
  await sheet(page).getByRole('button', { name: /free trial/ }).click()
  await expect(popup(page)).toBeVisible()
}

for (const [width, height] of [[768, 1024], [1024, 640], [1440, 900]]) {
  test.describe(`Pro popup over the colour page window at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1024 })

    test('Back closes the popup, then the window, then leaves', async ({ page }) => {
      await popupOverWindow(page)
      await expect.poll(() => overlays(page), 'the popup has its own step').toBe(2)
      await page.goBack()
      await expect(popup(page)).toHaveCount(0)
      await expect(sheet(page)).toBeVisible()
      await expect(sheet(page).getByRole('radio', { name: /^Foundry/ })).toBeChecked()
      await expect(sheet(page).getByRole('button', { name: /free trial/ }), 'focus goes back to the button that opened it').toBeFocused()
      await page.goBack()
      await expect(sheet(page)).toHaveCount(0)
      expect(here(page)).toBe('/create/palette')
      await page.goBack()
      await expect.poll(() => here(page)).toBe('/info')
    })

    for (const way of ['Escape', 'the X']) {
      test(`closed with ${way}, no spare Back step is left`, async ({ page }) => {
        await popupOverWindow(page)
        if (way === 'Escape') await page.keyboard.press('Escape')
        else await popup(page).getByRole('button', { name: 'Close', exact: true }).click()
        await expect(popup(page)).toHaveCount(0)
        await expect.poll(() => overlays(page)).toBe(1)
        await page.goBack()
        await expect(sheet(page)).toHaveCount(0)
        expect(here(page)).toBe('/create/palette')
      })
    }

    test('opened again after Back, it works the same', async ({ page }) => {
      await popupOverWindow(page)
      await page.goBack()
      await expect(popup(page)).toHaveCount(0)
      await sheet(page).getByRole('button', { name: /free trial/ }).click()
      await expect(popup(page)).toBeVisible()
      await expect.poll(() => overlays(page)).toBe(2)
      await page.goBack()
      await expect(popup(page)).toHaveCount(0)
      await expect(sheet(page)).toBeVisible()
    })

    test('See all plans still goes to the plans, and one Back returns with nothing left open', async ({ page }) => {
      await popupOverWindow(page)
      await popup(page).getByRole('link', { name: 'See all plans' }).filter({ visible: true }).click()
      await expect.poll(() => here(page)).toBe('/plans')
      await expect(popup(page)).toHaveCount(0)
      await page.goBack()
      await expect.poll(() => here(page)).toBe('/create/palette')
      await expect(popup(page)).toHaveCount(0)
      await expect(sheet(page)).toHaveCount(0)
    })

    test('the trial button still opens the sign-up steps, and one Back closes them', async ({ page }) => {
      await popupOverWindow(page)
      await popup(page).getByRole('button', { name: /free trial/ }).click()
      await expect(popup(page)).toHaveCount(0)
      await expect(page).toHaveURL(/up=1/)
      await page.goBack()
      await expect(page).not.toHaveURL(/up=/)
      expect(here(page)).toBe('/create/palette')
    })
  })
}
