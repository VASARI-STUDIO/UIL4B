// A pop-up that Back closes must answer Back from the moment it is on screen.
// Its history entry used to go on after the paint, so on a slow phone a quick
// Back left the page, and the work on it, instead of closing the pop-up.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'someone quick with the Back button on a phone'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } })

// Presses Back in the same task that draws the pop-up: no finger is quicker.
const backAtOnce = (page) => page.addInitScript(() => {
  const watcher = new MutationObserver(async () => {
    if (!document.querySelector('.ui-login[role="dialog"]')) return
    watcher.disconnect()
    // Past the microtasks of the same task, and before any later one.
    for (let i = 0; i < 20; i++) await null
    window.__entries = window.history.state?.__overlays?.length ?? 0
    window.history.back()
  })
  watcher.observe(document, { childList: true, subtree: true })
})

test('Back in the instant the sign-up window opens closes it and stays on the page', async ({ page }) => {
  watch(page, PERSONA)
  await backAtOnce(page)
  await go(page, '/info')
  await go(page, '/create/file-converter')
  await page.getByRole('button', { name: 'Log in' }).first().tap()
  await expect.poll(() => page.evaluate(() => window.__entries ?? null)).toBe(1)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/create\/file-converter$/)
  await expect(page.locator('.fc-panel').first()).toBeVisible()
})
