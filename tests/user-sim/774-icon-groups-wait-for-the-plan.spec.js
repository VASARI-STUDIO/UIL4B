// Icon groups offer Pro only once the account's plan is known, so a Pro member on a slow line never sees the offer.
//
// MUTATION: `const asking = false` in IconGroups.jsx.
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
      await page.evaluate(() => window.__UIL4B_TEST_HOLD__.release())
      if (plan === 'free') await expect(offer(page), 'then Free sees it').toBeVisible()
      else {
        await expect(page.locator('.igp-page [data-locked], .igp-page .igp-fill'), 'then Pro has every group').toHaveCount(0)
        await expect(offer(page)).toHaveCount(0)
      }
    })
  }
}
