// The billing banner's LAYOUT, which unit tests cannot see.
//
// tests/unit/billing-state.test.js already covers every rule about who keeps
// Pro and what they're told. What it cannot cover is where the thing lands on
// a real page — and that is where both of this feature's bugs were:
//
//   1. At 320px the banner goes full-width and sat directly on top of the
//      feedback FAB. Banner z-index 120 beats the FAB's 80, so the FAB was
//      covered and unclickable. A notice that disables the "report a problem"
//      button is a notice that guarantees the problem goes unreported.
//   2. The dismiss button rendered 23x23 — one pixel under WCAG 2.5.8's 24px
//      minimum, from padding maths rather than an explicit box.
//
// ── THIS FILE USED TO INJECT ITS OWN MARKUP. IT NOW RENDERS THE COMPONENT ──
//
// The header here read, for as long as this file has existed:
//
//     "The banner itself needs a signed-in user with a failing Stripe
//      subscription, which this suite has no way to create. So the markup is
//      injected and the REAL stylesheet is measured against it."
//
// That was true and it was the best available answer, but it bought the
// geometry at the price of the wiring. A hand-written copy of the component's
// DOM measures the STYLESHEET against a shape a test author typed. It cannot
// see the component render the wrong class for a severity, put the dismiss
// button outside the flex row, or — the failure that would matter most — never
// render at all for the state it exists to announce. The old MARKUP constant
// carried a comment admitting exactly this: "if that component's class names
// change, this stops measuring anything."
//
// `signIn()` (tests/user-sim/helpers.js) closed the gap the header described.
// The session below is a Pro subscriber whose card failed two days ago, stated
// as the `subscription` document api/stripe-webhook.js would have written —
// so `billingAlert()` classifies it, `BillingBanner` chooses its own copy and
// its own severity class, and what is measured is what ships. The geometry
// assertions are unchanged; they now have something real underneath them.
//
// THE VACUITY GUARD MOVED WITH IT, and got stronger. It used to check that
// `.bill-banner` computed to `position: fixed`, which proved the stylesheet
// still had rules. It now also reads the TITLE the component chose, so a
// banner that renders for the wrong reason — or renders the lapsed copy for a
// subscription still inside its grace window — fails here rather than passing
// as a correctly positioned rectangle.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'

// Two days into the seven-day past-due grace, so `billingAlert()` returns
// `payment-failed` (urgent, still Pro) rather than `payment-lapsed`. The five
// remaining days are arithmetic the component does, and are asserted below
// rather than assumed — a banner that quietly said "0 more days" would be
// telling a paying customer the wrong thing.
const FAILED_DAYS_AGO = 2
const GRACE_DAYS = 7

function failingCard() {
  const failedAt = Date.now() - FAILED_DAYS_AGO * 86_400_000
  return {
    status: 'past_due',
    interval: 'monthly',
    paymentFailed: true,
    paymentFailedAt: failedAt,
    currentPeriodEnd: failedAt + 28 * 86_400_000,
    updatedAt: failedAt,
  }
}

/**
 * Put a Pro subscriber with a failing card on `/plans`, and wait for the app's
 * own banner.
 *
 * Returns nothing: everything the tests need is on the page. The guard here is
 * the whole reason this is a function — every assertion below is geometry, and
 * geometry on an element that never rendered is the vacuous pass this suite
 * keeps having to design against.
 */
async function withFailingCard(page) {
  await signIn(page, { plan: 'pro', subscription: failingCard() })
  // An app-shell page, where the fixed feedback button also sits. /plans is a
  // marketing page (the Pricing screen) that takes no feedback button, like `/`.
  await go(page, '/learn/help')

  const banner = page.locator('.bill-banner')
  await expect(banner, 'the app must raise its own banner for a failing card').toBeVisible()

  // It must be the URGENT variant, chosen by the component from the alert's
  // severity — the modifier the 320px layout rules key off.
  await expect(banner).toHaveClass(/bill-banner--urgent/)

  // And it must be saying the right thing. `daysLeft` is computed from the
  // failure instant, so this is the component's arithmetic, not a literal.
  // A phone reads the short line, which carries the same two facts.
  const line = banner.locator('p').filter({ visible: true })
  await expect(line).toHaveText(/payment didn’t go through/i)
  await expect(line).toHaveText(new RegExp(`Pro stays on for ${GRACE_DAYS - FAILED_DAYS_AGO} more days`))

  // The stylesheet is still doing the positioning. Kept from the injected
  // version: without it every geometry assertion below could pass against an
  // unstyled static div.
  expect(await banner.evaluate((el) => getComputedStyle(el).display), 'the .bill-banner rules must still exist in global.css').toBe('grid')
}

test.describe('billing banner layout', () => {
  test('at 320px the feedback button is not drawn and the banner fits', async ({ page }) => {
    watch(page, 'a Pro user with a failing card on a small phone')
    await page.setViewportSize({ width: 320, height: 800 })
    await withFailingCard(page)

    // Below 768px the floating feedback button is not drawn (global.css), so the
    // banner has nothing to cover; what is left to hold is that the button is
    // really gone and the banner is wholly on screen.
    const result = await page.evaluate(() => {
      const banner = document.querySelector('.bill-banner').getBoundingClientRect()
      const fab = document.querySelector('.global-feedback-btn')
      return {
        fabDrawn: !!fab && getComputedStyle(fab).display !== 'none',
        withinViewport: banner.left >= 0 && banner.right <= window.innerWidth && banner.top >= 0,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      }
    })

    expect(result.fabDrawn, 'the floating feedback button is not drawn at 320px').toBe(false)
    expect(result.withinViewport, 'the banner must be fully on screen at 320px').toBe(true)
    expect(result.horizontalOverflow, 'the banner must not force the page sideways').toBe(false)
  })

  // The page starts under the strip at every width. A tool's own bar is the first thing under the
  // top bar, so it is the one a strip would cover.
  for (const [width, height] of [[390, 664], [768, 1024], [1440, 900]]) {
    for (const [path, first] of [['/learn/help', 'h1'], ['/plans', 'h1'], ['/create/palette', '.tl-toolbar'], ['/create/tint', '.tl-toolbar']]) {
      test(`the banner sits under the top bar and covers nothing on ${path} at ${width}`, async ({ page }) => {
        watch(page, 'a Pro user working while a payment notice is up')
        await page.setViewportSize({ width, height })
        await withFailingCard(page)
        await go(page, path)
        const banner = page.locator('.bill-banner')
        await expect(banner).toBeVisible()
        await expect(page.locator(first).first()).toBeVisible()
        await expect.poll(() => page.evaluate((sel) => {
          const box = (s) => document.querySelector(s).getBoundingClientRect()
          const strip = box('.bill-banner')
          return strip.top >= box('.pnav').bottom - 1 && box(sel).top >= strip.bottom - 1
        }, first), 'the strip is between the bar and the page').toBe(true)
        for (const name of ['.bill-banner-cta', '.bill-banner-x']) await banner.locator(name).click({ trial: true })
      })
    }
  }

  for (const [width, height] of [[390, 600], [390, 664], [1280, 720], [1440, 900]]) {
    test(`Palette makes room for the banner at ${width}x${height}`, async ({ page }) => {
      watch(page, 'a Pro user picking colours while a payment notice is up')
      await page.setViewportSize({ width, height })
      await withFailingCard(page)
      await go(page, '/create/palette')
      await expect(page.locator('.bill-banner')).toBeVisible()
      const spare = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      if (width >= 768) await expect.poll(spare, 'no page scroll').toBe(0)
      await page.getByRole('button', { name: 'Save or share' }).filter({ visible: true }).first().click({ trial: true })
    })
  }

  // Gradient measures its own room, so it has to hear that the strip arrived.
  test('on a phone Gradient keeps its stops above its toolbar while the banner is up', async ({ page }) => {
    watch(page, 'a Pro user making a gradient on a phone while a payment notice is up')
    await page.setViewportSize({ width: 390, height: 664 })
    await withFailingCard(page)
    await go(page, '/create/gradient')
    await expect(page.locator('.bill-banner')).toBeVisible()
    await expect(page.locator('.grd-rail')).toBeVisible()
    await expect.poll(() => page.evaluate(() => {
      const box = (sel) => document.querySelector(sel).getBoundingClientRect()
      return box('.tl-dock').top - box('.grd-rail').bottom
    })).toBeGreaterThanOrEqual(0)
  })

  test('closing the banner hands focus to the page and gives the room back', async ({ page }) => {
    watch(page, 'a keyboard user closing a payment notice')
    await page.setViewportSize({ width: 1440, height: 900 })
    await withFailingCard(page)
    const top = () => page.locator('h1').first().evaluate((el) => Math.round(el.getBoundingClientRect().top))
    const before = await top()
    const strip = await page.locator('.bill-banner').evaluate((el) => Math.round(el.getBoundingClientRect().height))
    await page.getByRole('button', { name: 'Dismiss this notice' }).press('Enter')
    await expect(page.locator('#main')).toBeFocused()
    await expect(page.locator('.bill-banner')).toHaveCount(0)
    await expect.poll(async () => Math.abs(before - strip - await top()), 'the page moves up by the strip’s height').toBeLessThanOrEqual(2)
  })

  test('with very large text the banner joins the page and scrolls away', async ({ page }) => {
    watch(page, 'someone with double-size text and a failing card')
    await page.setViewportSize({ width: 320, height: 568 })
    await withFailingCard(page)
    await page.addStyleTag({ content: '.bill-banner-row,.bill-banner-row button{font-size:26px!important}' })
    await expect(page.locator('html')).toHaveAttribute('data-bill-large', '')
    const read = () => page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect()
      return { bar: box('.pnav').bottom, top: box('.bill-banner').top, bottom: box('.bill-banner').bottom, next: box('h1').top }
    })
    await expect.poll(async () => { const r = await read(); return r.top >= r.bar - 1 && r.next >= r.bottom }).toBe(true)
    await page.evaluate(() => window.scrollTo({ top: 400, behavior: 'instant' }))
    await expect.poll(async () => { const r = await read(); return r.bottom <= r.bar }).toBe(true)
  })

  test('with very large text Contrast keeps its last controls clear of the tab bar', async ({ page }) => {
    watch(page, 'someone with double-size text checking contrast while a card fails')
    await page.setViewportSize({ width: 390, height: 664 })
    await signIn(page, { plan: 'pro', subscription: failingCard() })
    await go(page, '/create/contrast')
    await expect(page.locator('.bill-banner')).toBeVisible()
    await page.evaluate(() => {
      const all = [...document.querySelectorAll('body *')].filter((el) => !el.closest('svg'))
      const sizes = all.map((el) => parseFloat(getComputedStyle(el).fontSize))
      all.forEach((el, i) => el.style.setProperty('font-size', `${sizes[i] * 2}px`, 'important'))
    })
    await expect(page.locator('html')).toHaveAttribute('data-bill-inpage', '')
    await expect.poll(() => page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
      const tabs = document.querySelector('.pnav-tabs').getBoundingClientRect().top
      return Math.round(tabs - document.querySelector('.cc-phone-actions').getBoundingClientRect().bottom)
    }), 'room between the colour pickers and the tab bar').toBeGreaterThanOrEqual(-1)
  })

  test('on a very short phone the banner scrolls away and leaves the tool its room', async ({ page }) => {
    watch(page, 'someone editing a gradient on a small phone with a failing card')
    await page.setViewportSize({ width: 320, height: 568 })
    await signIn(page, { plan: 'pro', subscription: failingCard() })
    await go(page, '/create/gradient')
    await expect(page.locator('.bill-banner')).toBeVisible()
    await expect(page.locator('.grd-rail')).toBeVisible()
    await expect.poll(() => page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
      const box = (sel) => document.querySelector(sel).getBoundingClientRect()
      return box('.bill-banner').bottom <= box('.pnav').bottom + 1 && box('.tl-dock').top >= box('.grd-rail').bottom
    })).toBe(true)
  })

  for (const [status, name, url] of [['active', 'Contact support', /\/feedback\?type=help/], ['canceled', 'See plans', /\/plans/]]) {
    test(`a reversed payment on a plan that is ${status} leads to ${name}`, async ({ page }) => {
      watch(page, 'someone whose last payment was reversed')
      await page.setViewportSize({ width: 1440, height: 900 })
      await signIn(page, { plan: 'free', subscription: { status, interval: 'monthly', accessRevoked: true, accessRevokedReason: 'dispute_created', accessRevokedAt: Date.now() - 86400000 } })
      await go(page, '/projects')
      await page.locator('.bill-banner').getByRole('button', { name }).click()
      await expect(page).toHaveURL(url)
    })
  }

  test('on a page with no top bar the banner sits above the page’s own header', async ({ page }) => {
    watch(page, 'someone back in onboarding on a phone with a failing card')
    await page.setViewportSize({ width: 390, height: 664 })
    await signIn(page, { plan: 'pro', onboarded: false, subscription: failingCard() })
    await go(page, '/onboarding')
    await expect(page.locator('.bill-banner')).toBeVisible()
    await expect(page.locator('.ob-bar')).toBeVisible()
    await expect.poll(() => page.evaluate(() => {
      const card = document.querySelector('.bill-banner').getBoundingClientRect()
      return card.top >= 0 && card.top <= 20 && document.querySelector('.ob-bar').getBoundingClientRect().top >= card.bottom
    })).toBe(true)
  })

  test('on a phone Tab reaches the banner straight after the skip link', async ({ page }) => {
    watch(page, 'a keyboard user on a small screen with a failing card')
    await page.setViewportSize({ width: 390, height: 664 })
    await withFailingCard(page)
    await page.keyboard.press('Tab')
    await expect(page.locator('.skip-link')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.locator('.bill-banner-inline')).toBeFocused()
  })

  test('every control meets the 24px minimum target size', async ({ page }) => {
    watch(page, 'a Pro user dismissing a billing notice by touch')
    await page.setViewportSize({ width: 390, height: 844 })
    await withFailingCard(page)

    const sizes = await page.evaluate(() => {
      const of = (sel) => {
        const r = document.querySelector(sel).getBoundingClientRect()
        return [Math.round(r.width), Math.round(r.height)]
      }
      return { dismiss: of('.bill-banner-x'), cta: of('.bill-banner-cta') }
    })

    // WCAG 2.2 SC 2.5.8 (Target Size, Minimum).
    for (const [name, [w, h]] of Object.entries(sizes)) {
      expect(w, `${name} is ${w}px wide, under the 24px minimum`).toBeGreaterThanOrEqual(24)
      expect(h, `${name} is ${h}px tall, under the 24px minimum`).toBeGreaterThanOrEqual(24)
    }
  })

  test('reads at AA and shows a visible focus ring', async ({ page }) => {
    watch(page, 'a keyboard user reading a billing notice')
    await page.setViewportSize({ width: 1440, height: 900 })
    await withFailingCard(page)

    const m = await page.evaluate(() => {
      const srgb = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }
      const lum = (s) => {
        const [r, g, b] = s.match(/\d+/g).map(Number)
        return 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b)
      }
      const ratio = (a, b) => {
        const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p)
        return +((hi + 0.05) / (lo + 0.05)).toFixed(2)
      }
      const banner = document.querySelector('.bill-banner')
      const bg = getComputedStyle(banner.closest('.notice-stack')).backgroundColor
      const cta = banner.querySelector('.bill-banner-cta')
      // Focus it for real: getComputedStyle(el, ':focus-visible') reads nothing,
      // because only pseudo-ELEMENTS are addressable that way.
      cta.focus()
      const ring = getComputedStyle(cta)
      return {
        title: ratio(getComputedStyle(banner.querySelector('.bill-banner-title')).color, bg),
        body: ratio(getComputedStyle(banner.querySelector('.bill-banner-text')).color, bg),
        ctaLabel: ratio(getComputedStyle(cta).color, bg),
        ringWidth: parseFloat(ring.outlineWidth),
        ringVsCard: ratio(ring.outlineColor, bg),
      }
    })

    expect(m.title, 'the urgent title must reach AA against the card').toBeGreaterThanOrEqual(4.5)
    expect(m.body, 'the body copy must reach AA').toBeGreaterThanOrEqual(4.5)
    expect(m.ctaLabel, 'the CTA label must reach AA against the strip').toBeGreaterThanOrEqual(4.5)
    // 1.4.11 non-text contrast, 2.4.11 focus appearance.
    expect(m.ringWidth, 'the focus ring must be at least 2px').toBeGreaterThanOrEqual(2)
    expect(m.ringVsCard, 'the focus ring must reach 3:1 against the card').toBeGreaterThanOrEqual(3)
  })

  /* THE POSITIVE CONTROL FOR ALL THREE TESTS ABOVE.
   *
   * They now depend on a banner the app decided to render, so the thing that
   * would make them vacuous is a banner that renders for EVERYONE — at which
   * point they would keep passing while every healthy subscriber got a payment
   * warning. Dismissal is the same shape of hazard from the other side.
   *
   * A Pro subscriber whose card is fine must see nothing at all, and the same
   * banner must go away for good when it is dismissed. */
  test('a healthy subscription raises no banner, and a dismissed one stays dismissed', async ({ page }) => {
    watch(page, 'a Pro subscriber whose card is perfectly fine')
    await signIn(page, { plan: 'pro' })
    await go(page, '/learn/help')   // an app-shell page with the feedback button; see withFailingCard
    // Something must have rendered, or "no banner" is a statement about a blank
    // page rather than about billing.
    await expect(page.locator('.global-feedback-btn')).toBeVisible()
    await expect(
      page.locator('.bill-banner'),
      'a subscriber with nothing wrong must not be warned about their card',
    ).toHaveCount(0)
  })

  test('a dismissed notice stays dismissed for the visit', async ({ page }) => {
    watch(page, 'a Pro user dismissing a billing notice')
    await withFailingCard(page)
    await page.getByRole('button', { name: 'Dismiss this notice' }).click()
    await expect(page.locator('.bill-banner')).toHaveCount(0)

    // Same visit, different page: sessionStorage keeps it down. This is the
    // half a unit test cannot reach, because the key is written by the
    // component and read by the next mount of it.
    await go(page, '/settings')
    await expect(
      page.locator('.bill-banner'),
      'a notice dismissed once must not reappear on the next page of the same visit',
    ).toHaveCount(0)
  })

  // A closed notice, as a later visit finds it: the tab is new and only the device remembers.
  const DAY = 86_400_000
  async function laterVisit(page, { failedDaysAgo, closedDaysAgo, stage = '' }) {
    const at = Math.round(Date.now() - failedDaysAgo * DAY)
    await page.addInitScript(([key, when]) => { if (when) localStorage.setItem(key, when) },
      [`vs-billing-dismissed:payment:${at}${stage}`, closedDaysAgo == null ? '' : String(Date.now() - closedDaysAgo * DAY)])
    await signIn(page, { plan: 'pro', subscription: { ...failingCard(), paymentFailedAt: at } })
    await openSettings(page)
  }
  // On a phone Settings names the plan, and only once the billing record has arrived, so "no notice" after this is an answer.
  async function openSettings(page) {
    await page.setViewportSize({ width: 390, height: 664 })
    await go(page, '/settings')
    await expect(page.getByText(/^(UI L4B Pro|Free)$/).filter({ visible: true }).first()).toBeVisible()
  }

  test('a closed notice stays closed on this device after the tab is gone', async ({ page }) => {
    watch(page, 'a Pro user coming back the next day')
    await withFailingCard(page)
    await page.getByRole('button', { name: 'Dismiss this notice' }).click()
    await expect(page.locator('.bill-banner')).toHaveCount(0)
    await page.evaluate(() => sessionStorage.removeItem(Object.keys(sessionStorage).find((k) => k.startsWith('vs-billing-dismissed')) || ''))
    await openSettings(page)
    await expect(page.locator('.bill-banner')).toHaveCount(0)
  })

  test('a close that has run out leaves no record on the device', async ({ page }) => {
    watch(page, 'someone else on a shared computer, weeks later')
    const [old, recent] = ['vs-billing-dismissed:payment:1', 'vs-billing-dismissed:payment:2']
    await page.addInitScript(([a, b, day]) => {
      localStorage.setItem(a, String(Date.now() - 8 * day)); localStorage.setItem(b, String(Date.now() - 6 * day))
    }, [old, recent, DAY])
    await signIn(page, { plan: 'pro' })
    await go(page, '/learn/help')
    await expect.poll(() => page.evaluate(([a, b]) => [localStorage.getItem(a) !== null, localStorage.getItem(b) !== null], [old, recent])).toEqual([false, true])
  })

  for (const [status, count] of [['active', 0], ['canceled', 1]]) {
    test(`a reversed-payment notice closed while the plan was open, plan now ${status}: ${count ? 'shows' : 'stays closed'}`, async ({ page }) => {
      watch(page, 'someone whose payment was reversed, days later')
      const at = Math.round(Date.now() - 2 * DAY)
      await page.addInitScript(([k, when]) => localStorage.setItem(k, when), [`vs-billing-dismissed:reversed:${at}`, String(Date.now() - DAY)])
      await signIn(page, { plan: 'free', subscription: { status, accessRevoked: true, accessRevokedAt: at, accessRevokedReason: 'dispute_created' } })
      await openSettings(page)
      await expect(page.locator('.bill-banner')).toHaveCount(count)
    })
  }

  test('a notice closed in a tab left open comes back after a week', async ({ page }) => {
    watch(page, 'someone who never closes the tab')
    await withFailingCard(page)
    await page.getByRole('button', { name: 'Dismiss this notice' }).click()
    await expect(page.locator('.bill-banner')).toHaveCount(0)
    await page.evaluate((ms) => { const now = Date.now; Date.now = () => now() + ms }, 8 * DAY)
    await page.locator('a[href="/learn"]').filter({ visible: true }).first().click()
    await expect(page.locator('.bill-banner')).toHaveCount(1)
  })

  for (const [name, visit, count] of [
    ['is still closed mid-way', { failedDaysAgo: 3.5, closedDaysAgo: 2 }, 0],
    ['comes back when Pro is two days from ending', { failedDaysAgo: 5.5, closedDaysAgo: 4 }, 1],
    ['comes back only once near the end', { failedDaysAgo: 5.5, closedDaysAgo: 0.2, stage: ':near' }, 0],
    ['comes back when Pro has paused', { failedDaysAgo: 8, closedDaysAgo: 1, stage: ':near' }, 1],
    ['stays closed for a week once paused', { failedDaysAgo: 12, closedDaysAgo: 3, stage: ':paused' }, 0],
    ['comes back a week later if still unpaid', { failedDaysAgo: 20, closedDaysAgo: 8, stage: ':paused' }, 1],
  ]) {
    test(`a closed failed-payment notice ${name}`, async ({ page }) => {
      watch(page, 'someone whose card failed, on a later visit')
      await laterVisit(page, visit)
      await expect(page.locator('.bill-banner')).toHaveCount(count)
    })
  }

  test('on a phone Palette gets the room back at once, and the scrolled-away notice is still reachable by keyboard', async ({ page }) => {
    watch(page, 'a keyboard and screen reader user in Palette on a phone')
    await page.setViewportSize({ width: 390, height: 664 })
    await withFailingCard(page)
    await go(page, '/create/palette')
    const banner = page.locator('.bill-banner')
    const cta = banner.locator('.bill-banner-cta')
    await expect(cta).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-bill-inpage', '')
    await page.mouse.move(150, 300)
    await page.mouse.wheel(0, 260)
    await expect(cta).not.toBeInViewport()
    let last = -1
    await expect.poll(async () => { const was = last; last = await page.evaluate(() => scrollY); return last === was }, 'the swipe settles').toBe(true)
    await expect(page.getByRole('status').filter({ hasText: 'Payment didn’t go through' })).toHaveCount(1)

    // Tab from the skip link, the first stop on every page.
    await page.evaluate(() => { document.activeElement?.blur(); document.querySelector('a[href="#main"]').focus({ preventScroll: true }) })
    await page.keyboard.press('Tab')
    await expect(banner.getByRole('link', { name: 'Settings' }).filter({ visible: true })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(cta).toBeFocused()
    await expect(cta).toBeInViewport({ ratio: 1 })
    await cta.click({ trial: true })

    const top = () => page.locator('.tl-toolbar').first().evaluate((el) => Math.round(el.getBoundingClientRect().top))
    await page.evaluate(() => scrollTo(0, 0))
    const [before, strip] = [await top(), await banner.evaluate((el) => Math.round(el.getBoundingClientRect().height))]
    await banner.getByRole('button', { name: 'Dismiss this notice' }).click()
    await expect.poll(top, { timeout: 1000 }).toBeLessThanOrEqual(before - strip + 2)
  })

  for (const width of [320, 390, 1440]) {
    test(`a reversed payment on an open plan keeps a way to Plan and billing at ${width}`, async ({ page }) => {
      watch(page, 'someone whose payment was reversed, looking for their plan')
      await page.setViewportSize({ width, height: 664 })
      await signIn(page, { plan: 'free', subscription: { status: 'active', interval: 'monthly', accessRevoked: true, accessRevokedReason: 'dispute_created', accessRevokedAt: Date.now() - DAY } })
      await go(page, '/projects')
      await page.locator('.bill-banner').getByRole('link', { name: 'Plan and billing' }).filter({ visible: true }).click()
      await expect(page).toHaveURL(/\/settings/)
      await expect(page.locator('#set-support')).toBeVisible()
    })
  }

  /* The project-quota note (audit B6) must never reach a signed-out visitor.
   *
   * THE SIGNED-IN HALF OF THIS IS NOW COVERED, in
   * 57-signed-in-session.spec.js: a free account is told its allowance and the
   * cap refuses the fourth save by name. This test keeps the half that is not
   * quota maths at all — that nothing on the way in leaks a free-plan allowance
   * at a stranger — and it is the direction that can only be checked here.
   *
   * THIS TEST CHANGED SHAPE ON 2026-09-05, and the property did not.
   *
   * It used to assert that /projects REDIRECTS a signed-out visitor to /login,
   * and recorded that the redirect was not immediate: RequireAuth held a loader
   * until Firebase's onAuthStateChanged fired, MEASURED AT ~1s HERE. That
   * measurement is why /projects is no longer behind RequireAuth — it is the page
   * signed-in visitors now land on, and a second of blank loader on the front
   * door is worse than the sales page it replaced. The route renders its own
   * signed-out state instead, which also removes a redirect loop (see the route
   * note in App.jsx).
   *
   * So the visitor now STAYS on /projects and sees the example brand kit (the page's signed-out
   * state). What must not change is
   * the thing in this test's title: the free-plan allowance lives BELOW that
   * early return and a stranger must never be told what their plan allows. That
   * is asserted more directly than before — against the page they actually reach,
   * rather than against a page they never did.
   *
   * Hoist the quota block above the `canSaveProjects` return and this fails. */
  test('a signed-out visitor gets the page, and is never told about a project allowance', async ({ page }) => {
    watch(page, 'a stranger opening Projects before signing in')
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/projects')

      // Auto-retrying, so this reads the SETTLED signed-out state rather than
      // whatever is on screen while auth is still resolving.
      await expect(
        page.getByRole('heading', { name: 'Start with a colour' }),
        `${width}px: the signed-out state must actually render`,
      ).toBeVisible()
      await expect(page, `${width}px: /projects must not bounce a stranger anywhere`)
        .toHaveURL(/\/projects$/)

      await expect(
        page.locator('.ws'),
        `at ${width}px a signed-out visitor has no allowance to be told about`,
      ).not.toContainText(/free projects|on the free plan/i)
      await expect(page.locator('.ws').getByRole('link', { name: 'See what Pro adds' })).toHaveCount(0)
    }
  })
})
