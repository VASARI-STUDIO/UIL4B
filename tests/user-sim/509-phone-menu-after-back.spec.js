// A MENU TAP STRAIGHT AFTER BACK OPENS THE SHEET.
//
// The phone bar lives in its own React root on <body>, and its Menu button runs
// the handler of whichever PillNav last mounted. Browser Back moves the URL
// first; the page shell it lands on mounts a moment later. A tap in that gap
// used to reach the shell being replaced, so the sheet opened there and was
// torn down with it, and the tap was lost.
//
// Pinned here, at 390, with the CPU slowed so the gap is wide: Back across a
// shell change (Dashboard → Discover, then Discover → Home), tap Menu at once,
// with no retry, and the sheet is open with aria-expanded="true" on Menu.
//
// MUTATION (seen red): PhoneTabBar's tapMenu() calling actions.onMenu()
// straight away, with no held tap for the next shell: the sheet never appears.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PHONE = { width: 390, height: 844 }

test.describe('phone Menu tap right after Back, 390', () => {
  test('opens the sheet on the page Back lands on', async ({ page }) => {
    watch(page, 'phone menu after back')
    await page.setViewportSize(PHONE)
    await signIn(page, { plan: 'free' })
    await go(page, '/home')
    const bar = page.locator('nav.pnav-tabs')
    const menu = bar.getByRole('button', { name: 'You', exact: true })
    const sheet = page.locator('.pnav-sheet')

    await bar.getByRole('link', { name: 'Discover', exact: true }).click()
    await expect(page).toHaveURL(/\/discover$/)
    await bar.getByRole('link', { name: 'Dashboard', exact: true }).click()
    await expect(page).toHaveURL(/\/projects$/)
    await expect(page.locator('#root')).not.toBeEmpty()

    // Slow the page down so the shell swap takes long enough to tap inside it.
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })

    for (const url of [/\/discover$/, /\/home$/]) {
      await page.goBack()
      await menu.click()
      await expect(page).toHaveURL(url)
      await expect(sheet, `the tap after Back to ${url} opens the sheet`).toBeVisible()
      await expect(menu).toHaveAttribute('aria-expanded', 'true')
      // Close it the ordinary way; focus goes back to Menu.
      await page.keyboard.press('Escape')
      await expect(sheet).toBeHidden()
      await expect(menu).toHaveAttribute('aria-expanded', 'false')
      await expect(menu).toBeFocused()
    }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  })
})
