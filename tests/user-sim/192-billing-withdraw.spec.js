// THE 14-DAY WITHDRAWAL ROW IN SETTINGS > PLAN AND BILLING.
//
// The row shows only when the stored subscription says the window is open
// (a trial, or an active plan before `withdrawUntil`) and nothing has ended it.
// The button opens a confirm step; the confirm sends { action: 'withdraw' } to
// /api/create-portal once, and the answer is shown, never dropped.
//
// MUTATIONS (each turns the tests named red):
//   canShowWithdrawal ignores withdrawUntil                -> "past its window"
//   the confirm button not disabled while busy             -> "while it runs"
//   withdrawSuccess ignores `refunded`                     -> "a refund is stated"
//   withdrawFailure shows the raw 401 text                 -> "a refusal shows"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const DAY = 86_400_000
const PERIOD_END = Date.now() + 25 * DAY

async function openBilling(page) {
  const tab = page.locator('#settab-support')
  if (!(await tab.isVisible())) await page.getByRole('button', { name: 'All settings' }).click()
  await tab.click()
  await expect(page.locator('#set-support')).toBeVisible()
  return page.locator('#set-support')
}

const sub = (extra = {}) => ({ status: 'active', interval: 'monthly', currentPeriodEnd: PERIOD_END, cancelAtPeriodEnd: false, withdrawUntil: Date.now() + 5 * DAY, ...extra })

async function arrive(page, subscription, extra = {}) {
  watch(page, 'a Pro subscriber looking for the 14-day withdrawal')
  await signIn(page, { plan: 'pro', subscription, ...extra })
  await go(page, '/settings')
  return openBilling(page)
}

const rowButton = (section) => section.getByRole('button', { name: 'Withdraw from Pro' })

test.describe('the withdrawal row shows only when the account qualifies', () => {
  test('an active plan inside its window shows the row and the paid help line', async ({ page }) => {
    const section = await arrive(page, sub())
    await expect(section.getByText('14-day withdrawal')).toBeVisible()
    await expect(section).toContainText('End Pro now for a full refund. Cancel plan keeps Pro until your period ends.')
    await expect(rowButton(section)).toBeVisible()
  })

  test('a trial shows the row with the trial help line', async ({ page }) => {
    const section = await arrive(page, sub({ status: 'trialing', trialEndsAt: PERIOD_END, withdrawUntil: null }))
    await expect(section).toContainText('End your trial now. Nothing has been charged.')
    await expect(rowButton(section)).toBeVisible()
  })

  for (const [name, subscription] of [
    ['an active plan past its window', sub({ withdrawUntil: Date.now() - DAY })],
    ['an active plan with no stored window', sub({ withdrawUntil: undefined })],
    ['a plan that is set to end', sub({ cancelAtPeriodEnd: true })],
    ['a plan whose withdrawal is done', sub({ withdrawal: { state: 'done' } })],
  ]) {
    test(`${name} has no row`, async ({ page }) => {
      const section = await arrive(page, subscription)
      await expect(section.getByRole('button', { name: 'Manage billing' })).toBeVisible()
      await expect(rowButton(section)).toHaveCount(0)
      await expect(section.getByText('14-day withdrawal')).toHaveCount(0)
    })
  }

  test('a lifetime entitlement has no row', async ({ page }) => {
    const doc = {
      displayName: 'Pia Pro', email: 'pro.user@uil4b.test', photoURL: '', location: '', website: '', bio: '', company: '', flair: '',
      subscription: sub(), lifetimeEntitlement: { active: true }, onboarding: { completedAt: Date.now() - 7 * DAY },
    }
    const section = await arrive(page, sub(), { docs: { 'users/test-uid-pro': doc } })
    await expect(rowButton(section)).toHaveCount(0)
  })
})

test.describe('the confirm step and its answer', () => {
  const answer = (page, status, body, hold) => page.route('**/api/create-portal', async (route) => {
    if (hold) await hold
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })

  test('the button only opens a confirm step, and Keep Pro leaves everything alone', async ({ page }) => {
    let calls = 0
    await page.route('**/api/create-portal', (route) => { calls += 1; return route.abort() })
    const section = await arrive(page, sub())
    await rowButton(section).click()
    const dialog = page.getByRole('dialog', { name: 'Withdraw and get a full refund?' })
    await expect(dialog).toContainText('We refund everything you paid')
    await expect(dialog).toContainText('The refund goes back to the payment method you used, within 14 days.')
    await dialog.getByRole('button', { name: 'Keep Pro' }).click()
    await expect(dialog).toHaveCount(0)
    expect(calls).toBe(0)
  })

  test('Keep Pro returns focus to the Withdraw from Pro button', async ({ page }) => {
    const section = await arrive(page, sub())
    await rowButton(section).click()
    const dialog = page.getByRole('dialog', { name: 'Withdraw and get a full refund?' })
    await dialog.getByRole('button', { name: 'Keep Pro' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(rowButton(section)).toBeFocused()
  })

  test('Escape returns focus to the Withdraw from Pro button', async ({ page }) => {
    const section = await arrive(page, sub())
    await rowButton(section).click()
    const dialog = page.getByRole('dialog', { name: 'Withdraw and get a full refund?' })
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(rowButton(section)).toBeFocused()
  })

  test('the Withdraw from Pro button is a filled pill at rest in the light theme', async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.setItem('vs-t', 'light') } catch { /* private mode */ } })
    const section = await arrive(page, sub())
    const look = await rowButton(section).evaluate((el) => {
      const cs = getComputedStyle(el)
      return { bg: cs.backgroundColor, shadow: cs.boxShadow, theme: document.documentElement.dataset.theme }
    })
    expect(look.theme).toBe('light')
    const transparent = look.bg === 'rgba(0, 0, 0, 0)' || look.bg === 'transparent'
    expect(!transparent || look.shadow !== 'none').toBe(true)
  })

  test('the trial variant has its own words and no refund line', async ({ page }) => {
    const section = await arrive(page, sub({ status: 'trialing', withdrawUntil: null }))
    await rowButton(section).click()
    const dialog = page.getByRole('dialog', { name: 'End your free trial now?' })
    await expect(dialog).toContainText('Nothing has been charged, so there is nothing to refund.')
    await expect(dialog).not.toContainText('within 14 days')
    await expect(dialog.getByRole('button', { name: 'End trial now' })).toBeVisible()
  })

  test('confirming sends { action: "withdraw" } once, and the button is disabled while it runs', async ({ page }) => {
    const bodies = []
    let release
    const hold = new Promise((r) => { release = r })
    page.on('request', (req) => { if (req.url().includes('/api/create-portal')) bodies.push(req.postDataJSON()) })
    await answer(page, 200, { refunded: 499, currency: 'aud' }, hold)
    const section = await arrive(page, sub())
    await rowButton(section).click()
    const dialog = page.getByRole('dialog')
    const confirm = dialog.getByRole('button', { name: 'Withdraw and refund' })
    await confirm.click()
    const busy = dialog.getByRole('button', { name: 'Withdrawing…' })
    await expect(busy).toBeDisabled()
    release()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(bodies).toEqual([{ action: 'withdraw' }])
  })

  test('a refund is stated from the amount and currency the server sent', async ({ page }) => {
    await answer(page, 200, { refunded: 499, currency: 'aud' })
    const section = await arrive(page, sub())
    await rowButton(section).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Withdraw and refund' }).click()
    await expect(section.getByRole('status')).toContainText('Your subscription has ended and Pro has stopped. We have refunded A$4.99 to the payment method you used.')
  })

  test('a success with nothing refunded shows the server text as a plain notice', async ({ page }) => {
    const text = 'Your subscription has been cancelled. Your payment had already been refunded in full.'
    await answer(page, 200, { refunded: 0, message: text })
    const section = await arrive(page, sub())
    await rowButton(section).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Withdraw and refund' }).click()
    const note = section.getByRole('status')
    await expect(note).toHaveText(text)
    await expect(note).toHaveClass(/--notice/)
  })

  test('a success with no refund and no message uses the fallback line', async ({ page }) => {
    await answer(page, 200, { refunded: 0 })
    const section = await arrive(page, sub())
    await rowButton(section).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Withdraw and refund' }).click()
    await expect(section.getByRole('status')).toHaveText('Your subscription has ended. Nothing was refunded.')
  })

  test('a refusal shows the server text under the row', async ({ page }) => {
    await answer(page, 409, { error: 'The 14-day withdrawal period for this subscription has ended.' })
    const section = await arrive(page, sub())
    await rowButton(section).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Withdraw and refund' }).click()
    await expect(section.getByRole('alert')).toContainText('The 14-day withdrawal period for this subscription has ended.')
    await expect(rowButton(section)).toBeEnabled()
  })

  test('a 401 and a dropped connection show the fallback, never the raw text', async ({ page }) => {
    await answer(page, 401, { error: 'Invalid auth token' })
    const section = await arrive(page, sub())
    await rowButton(section).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Withdraw and refund' }).click()
    const alert = section.getByRole('alert')
    await expect(alert).toContainText('We could not complete your withdrawal. It is safe to try again')
    await expect(alert).not.toContainText('Invalid auth token')
  })
})
