// Icon groups offer Pro only once sign-in and the account's plan are known, so a Pro member on a slow line never sees
// the offer.
//
// MUTATIONS, in IconGroups.jsx: `const asking = false`, and all but the signed-out tests fail. Take `authLoading ||` out of it,
// and the slow sign-in tests fail.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { PREMADE_ICON_GROUPS, groupNeeds } from '../../src/data/iconGroups.js'

const LOCKED = PREMADE_ICON_GROUPS.find((g) => groupNeeds(g, 'free') === 'paid')
const PAGES = [['the list', '/create/icons/groups', '.igp-cards .igp-card'], ['one Pro group', `/create/icons/groups?group=${LOCKED.id}`, '.igp-title']]
const offer = (page) => page.locator('.igp-page').getByText('See what Pro adds')

for (const [name, route, arrived] of PAGES) {
  for (const plan of ['pro', 'free']) {
    test(`${name}: nothing is offered to a ${plan} account until its plan arrives`, async ({ page }) => {
      watch(page, `a ${plan} member opening icon groups on a slow line`)
      await signIn(page, { plan, slowReads: [{ path: `users/test-uid-${plan}`, hold: true }] })
      await go(page, route)
      await expect(page.locator(arrived).first()).toBeVisible()
      // Long enough for the account to be signed in and the page to have settled on Free.
      await page.waitForTimeout(1200)
      await expect(offer(page)).toHaveCount(0)
      if (route.includes('group=')) await expect(page.locator('.igp-page').getByRole('status'), 'it says it is loading').toBeVisible()
      await page.evaluate(() => window.__UIL4B_TEST_HOLD__.release())
      if (plan === 'free') await expect(offer(page), 'then Free sees it').toBeVisible()
      else {
        await expect(page.locator('.igp-page [data-locked], .igp-page .igp-fill'), 'then Pro has every group').toHaveCount(0)
        await expect(offer(page)).toHaveCount(0)
      }
    })
  }

  test(`${name}: nothing is offered to a pro account until its sign-in answers`, async ({ page }) => {
    watch(page, 'a pro member opening icon groups while sign-in is slow')
    await signIn(page, { plan: 'pro', authDelay: 3000 })
    // Every offer that is ever drawn is counted, however briefly.
    await page.addInitScript(() => {
      window.__offers = 0
      new MutationObserver(() => { if (document.querySelector('.igp-page')?.textContent.includes('See what Pro adds')) window.__offers += 1 })
        .observe(document, { subtree: true, childList: true, characterData: true })
    })
    await go(page, route)
    await expect(page.locator(arrived).first()).toBeVisible()
    await expect(page.locator('.igp-page [aria-busy="true"], .igp-page .igp-fill').first(), 'sign-in has not answered yet').toBeAttached()
    await expect(page.locator('.igp-page [data-locked], .igp-page .igp-fill, .igp-page .igp-view[aria-busy="true"]'), 'then Pro has every group').toHaveCount(0, { timeout: 15000 })
    expect(await page.evaluate(() => window.__offers), 'an offer was drawn on the way').toBe(0)
  })

  test(`${name}: a signed-out visitor still gets an offer`, async ({ page }) => {
    watch(page, 'someone signed out opening icon groups')
    await go(page, route)
    await expect(page.locator('.igp-page .geg-pill').first()).toBeVisible()
  })
}
