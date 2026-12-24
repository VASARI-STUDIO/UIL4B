// /plans for someone who already pays, and the order the page is read in.
//
//   1. A Pro account prints the cadence its subscription is on, with its own billed line.
//   2. A Pro account whose cadence the record cannot name prints no price at all.
//   3. The comparison head's checkout pill exists only for a live price on a Free account.
//   4. Pro is first in the markup when it has an action (the keyboard reaches it first), and Free
//      is first when it has none; side by side, Free sits on the left either way round.
import { test, expect } from './base.js'
import { go, watch, expectRendered, signIn } from './helpers.js'
import { withAvailability } from './price-payload.js'

test.use({ locale: 'en-US' })

const LIVE = { source: { monthly: 'live', yearly: 'live' }, monthly: { usd: 7 }, yearly: { usd: 48 } }
const USD_ONLY = { source: { monthly: 'live', yearly: 'live' }, monthly: { usd: 7 }, yearly: { usd: 48 } }

const stub = (page, body = LIVE) => page.route('**/api/get-prices*', (route) => route.fulfill({
  status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(body)),
}))
const active = (extra) => ({ status: 'active', currentPeriodEnd: Date.now() + 30 * 86_400_000, cancelAtPeriodEnd: false, ...extra })
const pro = (page) => page.locator('.hpl-pro')

test.describe('a Pro account sees the plan it is on, and never a list price as its own', () => {
  test('a monthly subscriber reads Monthly plan, whatever the page was last set to', async ({ page }) => {
    watch(page, 'a monthly subscriber checking their plan')
    await stub(page)
    await signIn(page, { plan: 'pro', subscription: active({ interval: 'monthly' }) })
    await go(page, '/plans?billing=yearly')
    await expectRendered(page)

    await expect(pro(page).locator('.pa-tag--pro')).toHaveText('Your plan')
    await expect(pro(page).locator('.pa-price')).toHaveText('Monthly plan')
    await expect(pro(page).locator('.pa-pro-grid'), 'a list price was printed as this account’s charge').not.toContainText('US$')
    await expect(pro(page).getByRole('link', { name: 'Manage plan' })).toBeVisible()
    await expect(pro(page).locator('.pa-slot'), 'a subscriber is shown terms to buy').toHaveCount(0)
  })

  test('a yearly subscriber reads Yearly plan, whatever the page was last set to', async ({ page }) => {
    watch(page, 'a yearly subscriber checking their plan')
    await stub(page)
    await signIn(page, { plan: 'pro', subscription: active({ interval: 'yearly' }) })
    await go(page, '/plans?billing=monthly')
    await expectRendered(page)

    await expect(page.getByRole('heading', { level: 1 }), 'a subscriber is told to upgrade').toHaveText('You’re on Pro. Every kit and tool is yours.')
    await expect(page.locator('.pa-lead')).toHaveText(/^You have all four kits/)
    await expect(pro(page).locator('.pa-price')).toHaveText('Yearly plan')
    await expect(pro(page).locator('.pa-pro-grid'), 'a list price was printed as this account’s charge').not.toContainText('US$')
    await expect(pro(page).getByRole('link', { name: 'Manage plan' })).toBeVisible()
  })

  const longDay = (page, ms) => page.evaluate((at) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'long' }), ms)

  test('someone on a trial reads when it ends, and no amount the record cannot back', async ({ page }) => {
    watch(page, 'someone partway through a free trial')
    await stub(page)
    const ends = Date.now() + 5 * 86_400_000
    await signIn(page, { plan: 'pro', subscription: active({ status: 'trialing', interval: 'yearly', trialEndsAt: ends, currentPeriodEnd: ends }) })
    await go(page, '/plans')
    await expectRendered(page)

    await expect(pro(page).locator('.pa-tag--pro')).toHaveText('Free trial')
    await expect(pro(page).locator('.pa-price')).toHaveText(`Free until ${await longDay(page, ends)}`)
    await expect(pro(page).locator('.pa-foot')).toHaveText('Your yearly plan is charged after the trial. Cancel any time before it ends.')
    await expect(pro(page).locator('.pa-pro-grid'), 'a list price was printed as this account’s charge').not.toContainText('US$')
  })

  test('a trial with no recorded end date is still called a trial, and names no date', async ({ page }) => {
    watch(page, 'someone on a trial whose record has no end date')
    await stub(page)
    await signIn(page, { plan: 'pro', subscription: active({ status: 'trialing', interval: 'yearly', trialEndsAt: null }) })
    await go(page, '/plans')
    await expectRendered(page)

    await expect(pro(page).locator('.pa-tag--pro')).toHaveText('Free trial')
    await expect(pro(page).locator('.pa-price')).toHaveText('Yearly plan')
    await expect(pro(page).locator('.pa-foot')).toHaveText('Your receipts are in Settings.')
    await expect(pro(page).locator('.pa-pro-grid')).not.toContainText(/US\$|Free until|Invalid/)
  })

  for (const status of ['active', 'trialing']) {
    test(`a cancelled plan (${status}) reads the date Pro ends, and no coming charge`, async ({ page }) => {
      watch(page, 'someone who has cancelled and still has time left')
      await stub(page)
      const ends = Date.now() + 20 * 86_400_000
      await signIn(page, { plan: 'pro', subscription: active({ status, interval: 'yearly', trialEndsAt: status === 'trialing' ? ends : null, currentPeriodEnd: ends, cancelAtPeriodEnd: true }) })
      await go(page, '/plans')
      await expectRendered(page)

      await expect(pro(page).locator('.pa-price')).toHaveText(`Pro ends on ${await longDay(page, ends)}`)
      await expect(pro(page).locator('.pa-foot')).toHaveText('Yearly plan. Your saved projects stay.')
      await expect(pro(page).locator('.pa-pro-grid'), 'a cancelled plan was told it will be charged').not.toContainText(/US\$|Free until|charged/)
    })
  }

  test('a Pro account whose cadence is unknown reads Pro plan and no price', async ({ page }) => {
    watch(page, 'a subscriber whose record names no cadence')
    await stub(page)
    await signIn(page, { plan: 'pro', subscription: active() })
    await go(page, '/plans')
    await expectRendered(page)

    await expect(pro(page).locator('.pa-tag--pro')).toHaveText('Your plan')
    await expect(pro(page).locator('.pa-price'), 'a cadence was guessed').toHaveText('Pro plan')
    await expect(pro(page).locator('.pa-pro-top')).not.toContainText(/US\$|billed/i)
    await expect(pro(page), 'an outage word reached a Pro account').not.toContainText('Unavailable')
  })

  test('a Pro account in a price outage still sees no outage line and no price', async ({ page }) => {
    watch(page, 'a subscriber while the price service is down')
    await page.route('**/api/get-prices*', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
    await signIn(page, { plan: 'pro', subscription: active({ interval: 'monthly' }) })
    await go(page, '/plans')
    await expectRendered(page)

    await expect(pro(page).locator('.pa-tag--pro')).toHaveText('Your plan')
    await expect(pro(page)).not.toContainText(/Unavailable|not loaded|Stripe|couldn’t load/)
    await expect(pro(page).locator('.pa-price'), 'the plan is known without a price').toHaveText('Monthly plan')
  })
})

test.describe('the comparison head offers checkout only for a live price on a Free account', () => {
  test('a Free account on a live price has the pill, linking to the chosen cadence', async ({ page }) => {
    watch(page, 'a free account choosing a cadence')
    await stub(page)
    await signIn(page, { plan: 'free' })
    await go(page, '/plans')
    await expectRendered(page)
    await expect(page.getByText(/Start without an account/), 'someone with an account is offered one').toHaveCount(0)
    await expect(page.locator('thead a.pl-pill')).toHaveCount(1)
    await expect(page.locator('thead a.pl-pill')).toHaveAttribute('href', '/checkout?plan=yearly')
  })

  test('a Pro account has no pill in the page at all', async ({ page }) => {
    watch(page, 'a subscriber reading the comparison')
    await stub(page)
    await signIn(page, { plan: 'pro', subscription: active({ interval: 'monthly' }) })
    await go(page, '/plans')
    await expectRendered(page)
    await expect(page.locator('a.pl-pill')).toHaveCount(0)
    await expect(page.locator('a[href*="/checkout"]'), 'a Pro account is offered a checkout link').toHaveCount(0)
  })

  test('with the price service down there is no pill in the page', async ({ page }) => {
    watch(page, 'a visitor while the price service is down')
    await page.route('**/api/get-prices*', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
    await go(page, '/plans')
    await expectRendered(page)
    await expect(pro(page).locator('.pa-amt')).toHaveText('Price not loaded')
    await expect(page.locator('a.pl-pill')).toHaveCount(0)
    await expect(page.locator('a[href*="/checkout"]')).toHaveCount(0)
  })
})

test.describe('the order the pair is read in', () => {
  const order = (page) => page.locator('.pa-pair').evaluate((el) => [...el.children].map((c) => (c.classList.contains('hpl-pro') ? 'pro' : c.classList.contains('hpl-free') ? 'free' : 'other')))

  for (const width of [1440, 390]) {
    test(`at ${width} the pair is read in the order it is drawn: ${width >= 1200 ? 'Free then Pro, side by side' : 'Pro then Free, stacked'}`, async ({ page }) => {
      watch(page, 'a keyboard user reaching the Pro button')
      await page.setViewportSize({ width, height: 900 })
      await stub(page)
      await go(page, '/plans')
      await expect(pro(page).locator('.pa-amt')).toHaveText('US$4')
      const wide = width >= 1200
      expect(await order(page), `at ${width} the markup is not in the order drawn`).toEqual(wide ? ['free', 'pro'] : ['pro', 'free'])

      // The first Tab stop inside the pair is the card drawn first: Free from 1200 up, Pro below.
      await page.locator('.pa-pair').evaluate((el) => el.scrollIntoView())
      await page.locator('#main').focus()
      await page.keyboard.press('Tab')
      // Stacked, the intro's own link to Free comes before the pair.
      if (!wide) await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement.closest('.hpl-pro, .hpl-free')?.className.includes('hpl-pro')), `the first stop in the pair is not in ${wide ? 'Free' : 'Pro'}`).toBe(!wide)

      const [freeBox, proBox] = await Promise.all([page.locator('.hpl-free').boundingBox(), pro(page).boundingBox()])
      if (width >= 1200) expect(freeBox.x, 'Free is not seated on the left').toBeLessThan(proBox.x)
      else expect(proBox.y, 'Pro is not first on a narrow screen').toBeLessThan(freeBox.y)
    })
  }
})

test('on a phone the intro says Free is there, and its link brings the Free panel up', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await stub(page)
  await go(page, '/plans')
  const link = page.locator('.pa-lead').getByRole('link', { name: 'Free is US$0' })
  await expect(link).toBeInViewport()
  await link.click()
  await expect(page.locator('.hpl-free .hpl-plan')).toBeInViewport()
  const top = await page.evaluate(() => document.querySelector('.hpl-free').getBoundingClientRect().top - document.querySelector('nav, header').getBoundingClientRect().bottom)
  expect(top, 'the panel lands under the top bar').toBeGreaterThanOrEqual(0)
})

test.describe('with no Pro action', () => {
  test.use({ locale: 'en-AU' })

  test('the markup puts Free first', async ({ page }) => {
    watch(page, 'an Australian visitor when Pro has no AUD price')
    await stub(page, USD_ONLY)
    await page.setViewportSize({ width: 390, height: 900 })
    await go(page, '/plans')
    await expect(page.locator('.hpl-pro .pa-cta')).toHaveCount(0)
    const kinds = await page.locator('.pa-pair').evaluate((el) => [...el.children].map((c) => (c.classList.contains('hpl-pro') ? 'pro' : 'free')))
    expect(kinds, 'Pro comes first although it has no action').toEqual(['free', 'pro'])
  })
})

test.describe('the two panels line up, and Pro has one outline', () => {
  const states = [
    ['signed out', null],
    ['a Free account', { plan: 'free' }],
    ['a Pro account with a known cadence', { plan: 'pro', subscription: active({ interval: 'monthly' }) }],
    ['a Pro account with no cadence', { plan: 'pro', subscription: active() }],
  ]
  for (const [who, account] of states) {
    test(`${who}: the tops, the lists and the bottoms share a line at 1200 and 1440`, async ({ page }) => {
      watch(page, 'someone comparing the two panels')
      await stub(page)
      if (account) await signIn(page, account)
      for (const width of [1200, 1440]) {
        await page.setViewportSize({ width, height: 900 })
        await go(page, '/plans')
        await expect(page.locator('.pa-pair .pa-cta')).toBeVisible()
        const edge = await page.evaluate(() => Object.fromEntries(['.hpl-free', '.hpl-pro', '.hpl-freelist', '.hpl-prolist'].map((s) => {
          const r = document.querySelector(`.pa-pair ${s}`).getBoundingClientRect()
          return [s, { top: r.top, bottom: r.bottom }]
        })))
        for (const side of ['top', 'bottom']) {
          expect(Math.abs(edge['.hpl-free'][side] - edge['.hpl-pro'][side]), `the panels' ${side}s differ at ${width}`).toBeLessThan(1)
          expect(Math.abs(edge['.hpl-freelist'][side] - edge['.hpl-prolist'][side]), `the lists' ${side}s differ at ${width}`).toBeLessThan(1)
        }
      }
    })
  }

  test('the outline is the only coloured line on the Pro panel: it turns, and holds still with reduced motion', async ({ page }) => {
    watch(page, 'someone looking at the Pro panel')
    await stub(page)
    await go(page, '/plans')
    await expect(pro(page).locator('.hpl-edge')).toHaveCount(0)
    const angle = () => pro(page).evaluate((el) => getComputedStyle(el).getPropertyValue('--chroma-angle'))
    const first = await angle()
    await expect.poll(angle, { message: 'the outline does not turn' }).not.toBe(first)
    await pro(page).hover()
    const hovered = await angle()
    await expect.poll(angle, { message: 'the outline stops on hover' }).not.toBe(hovered)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect.poll(angle).toBe('140deg')
    expect(await pro(page).evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
  })

  test('the trial button is plain words and shifts tone on hover; the coloured ring is on the outline button', async ({ page }) => {
    watch(page, 'someone about to start a trial')
    await stub(page)
    await go(page, '/plans')
    const trial = pro(page).locator('.pa-cta a')
    await expect(trial).toHaveText('Start 7-day free trial')
    await expect(trial.locator('svg')).toHaveCount(0)
    const fill = () => trial.evaluate((el) => getComputedStyle(el).backgroundColor)
    const rest = await fill()
    await trial.hover()
    await expect.poll(fill, { message: 'the trial button does not answer the pointer' }).not.toBe(rest)
    expect(await trial.evaluate((el) => getComputedStyle(el, '::before').content), 'a filled button has a ring').toBe('none')

    const open = page.locator('.hpl-free').getByRole('link', { name: 'Open the toolkit' })
    const ring = () => open.evaluate((el) => Number(getComputedStyle(el, '::before').opacity))
    expect(await ring(), 'the ring is on before anyone points at the button').toBe(0)
    await open.hover()
    await expect.poll(ring, { message: 'the ring does not show on hover' }).toBeGreaterThan(0.9)
  })
})
