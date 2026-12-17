// LEAVING CHECKOUT UNPAID LANDS ON /plans WITH ONE CALM LINE.
//
// Two routes in: the Back to Plans link on /checkout, and a return from Stripe
// whose session has expired. Both arrive at /plans?billing=<id>&left=checkout.
// /plans says "No charge was made", keeps the plan selected, and takes the flag
// off the URL so a reload does not say it again. A plain visit never shows it.
//
// MUTATIONS (each turns the tests named red):
//   Back to Plans without &left=checkout            -> "Back to Plans"
//   CheckoutReturn sends 'expired' to the error card -> "an expired session"
//   Pricing never deletes `left`                    -> both "param is gone" checks
//   Pricing shows the note for any visit            -> "a plain visit"
import { test, expect } from './base.js'
import { go, signIn, watch, expectRendered } from './helpers.js'
import { withAvailability } from './price-payload.js'
import { PLAN_LADDER } from '../../src/config/planLadder.js'

const PRICES = {
  source: Object.fromEntries(PLAN_LADDER.map((p) => [p.liveKey, 'live'])),
  ...Object.fromEntries(PLAN_LADDER.map((p) => [p.liveKey, { usd: p.approvedTotal }])),
}
const NOTE = 'No charge was made. Your choice of plan is still selected.'

test.use({ locale: 'en-US' })

const stubPrices = (page) => page.route('**/api/get-prices*', (route) => route.fulfill({
  status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(PRICES)),
}))

const monthly = (page) => page.getByRole('radiogroup', { name: 'Billing' }).getByRole('radio', { name: /^Monthly/ })

test.describe('leaving checkout unpaid', () => {
  test('an expired session goes to /plans with the note, the plan selected and the flag gone', async ({ page }) => {
    watch(page, 'a buyer whose checkout session timed out')
    await stubPrices(page)
    await signIn(page, { plan: 'free' })
    await page.route('**/api/checkout-status*', (route) => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'expired', interval: 'monthly' }),
    }))
    await go(page, '/checkout/return?session_id=cs_test_expired')
    await expect(page.getByRole('status').filter({ hasText: NOTE })).toBeVisible()
    await expectRendered(page)
    await expect(monthly(page)).toBeChecked()
    await expect.poll(() => new URL(page.url()).search).toBe('?billing=monthly')
    await expect(page.getByRole('status').filter({ hasText: NOTE })).toBeVisible()
    // A reload does not say it again.
    await page.reload()
    await expectRendered(page)
    await expect(page.getByText(NOTE)).toHaveCount(0)
    await expect(monthly(page)).toBeChecked()
  })

  test('Back to Plans on /checkout carries the marker, shows the note and removes it', async ({ page }) => {
    watch(page, 'a buyer who changed their mind at checkout')
    await stubPrices(page)
    await signIn(page, { plan: 'free' })
    await page.route('**/api/create-checkout', (route) => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ clientSecret: 'cs_test_secret' }),
    }))
    await go(page, '/checkout?plan=monthly')
    const back = page.getByRole('link', { name: 'Back to Plans' })
    await expect(back).toHaveAttribute('href', '/plans?billing=monthly&left=checkout')
    await back.click()
    await expect(page.getByRole('status').filter({ hasText: NOTE })).toBeVisible()
    await expect(monthly(page)).toBeChecked()
    await expect.poll(() => new URL(page.url()).search).toBe('?billing=monthly')
  })

  test('a plain visit to /plans shows no note', async ({ page }) => {
    watch(page, 'a visitor reading the plans')
    await stubPrices(page)
    await go(page, '/plans')
    await expectRendered(page)
    await expect(page.getByText('No charge was made')).toHaveCount(0)
  })
})
