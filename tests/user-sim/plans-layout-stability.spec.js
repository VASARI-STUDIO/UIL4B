// The Pro price never breaks mid-number, the Pro button does not jump between
// Monthly and Yearly, and nothing moves at 320 while the prices load.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { withAvailability } from './price-payload.js'

test.use({ locale: 'en-AU' })

const LIVE = {
  source: { monthly: 'live', yearly: 'live' },
  monthly: { aud: 10 }, yearly: { aud: 75 },
}
const stub = (page, delay) => page.route('**/api/get-prices*', async (route) => {
  if (delay) await delay
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(LIVE)) })
})
// The two lines of terms (42) and the space round them; more than this and the price has left its button.
const MAX_PRICE_GAP = 100
// What sits over the price, the switch or the heading, stays with it too.
const MAX_GAP_OVER_PRICE = 40
const cta = (page) => page.locator('.hpl-pro .pa-cta').locator('a, button').first()
const top = async (page) => Math.round((await cta(page).boundingBox()).y + await page.evaluate(() => window.scrollY))

for (const width of [1024, 1090, 1359]) {
  test(`at ${width} the price has one line and the button holds still across cadences`, async ({ page }) => {
    watch(page, 'someone comparing Monthly and Yearly')
    await page.setViewportSize({ width, height: 900 })
    await stub(page)
    await go(page, '/plans')
    const amt = page.locator('.hpl-pro .pa-amt')
    await expect(amt).toHaveText(/A\$/)
    const oneLine = () => amt.evaluate((el) => el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) + 1)
    const yearly = await top(page)
    expect(await oneLine(), 'Yearly price wraps').toBe(true)
    await page.getByRole('radiogroup', { name: 'Billing' }).getByRole('radio', { name: /^Monthly/ }).click()
    await expect(amt).toHaveText('A$10')
    expect(await oneLine(), 'Monthly price wraps').toBe(true)
    expect(await top(page), 'the Pro button jumped between cadences').toBe(yearly)
  })
}

test('at 320 the Pro button is where it was while the prices load, and nothing scrolls sideways', async ({ page }) => {
  watch(page, 'someone on a small phone while prices load')
  await page.setViewportSize({ width: 320, height: 640 })
  let release
  const held = new Promise((resolve) => { release = resolve })
  await stub(page, held)
  await go(page, '/plans')
  await expect(page.locator('.hpl-pro .pa-amt')).toHaveText('—')
  const loading = await top(page)
  release()
  await expect(page.locator('.hpl-pro .pa-amt')).toHaveText(/A\$/)
  expect(await top(page), 'the Pro button moved when the prices landed').toBe(loading)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

for (const [width, height] of [[320, 640], [390, 664], [768, 1024], [1440, 900]]) {
  test(`at ${width} the Monthly and Yearly switch holds still when the prices load`, async ({ page }) => {
    watch(page, 'someone reaching for Monthly while the prices load')
    await page.setViewportSize({ width, height })
    let release
    const held = new Promise((resolve) => { release = resolve })
    await stub(page, held)
    await go(page, '/plans')
    await page.evaluate(() => document.fonts.ready)
    await expect(page.locator('.hpl-pro .pa-amt')).toHaveText('—')
    const segs = () => page.locator('.pl-switch .pl-seg').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [r.x, r.width] }))
    await expect(page.getByRole('radio', { name: 'Yearly', exact: true })).toBeVisible()
    const loading = await segs()
    release()
    await expect(page.getByRole('radio', { name: /Save \d+%/ })).toBeVisible()
    const loaded = await segs()
    loading.flat().forEach((n, i) => expect(Math.abs(loaded.flat()[i] - n), 'the switch moved').toBeLessThanOrEqual(1))
  })
}

// A price such as A$6.25 wraps "a month, billed yearly" below 370, so each
// currency is walked through every price state and the Pro button's top and
// the Pro card's height are compared with the loading state.
const CURRENCIES = [
  { name: 'USD', locale: 'en-US', live: { source: { monthly: 'live', yearly: 'live' }, monthly: { usd: 7 }, yearly: { usd: 48 } }, yearly: 'US$4', monthly: 'US$7' },
  { name: 'AUD', locale: 'en-AU', live: LIVE, yearly: 'A$6.25', monthly: 'A$10' },
]

for (const { name, locale, live, yearly, monthly } of CURRENCIES) {
  test.describe(`${name} prices`, () => {
    test.use({ locale })
    for (const [width, height] of [[320, 800], [365, 800], [390, 800], [768, 800], [900, 800], [1200, 900], [1280, 720], [1366, 768], [1440, 900], [1920, 1080]]) {
      test(`at ${width} by ${height} the Pro button and card hold still through loading, outage, retry and live prices`, async ({ page }) => {
        watch(page, `someone on a ${width}px screen while the prices come and go`)
        await page.setViewportSize({ width, height })
        let calls = 0
        const gates = []
        await page.route('**/api/get-prices*', async (route) => {
          const index = calls
          calls += 1
          if (gates[index]) await gates[index].held
          if (index === 0) return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(live)) })
        })
        const gate = () => {
          let release
          const held = new Promise((resolve) => { release = resolve })
          return { held, release }
        }
        gates[0] = gate()
        gates[1] = gate()

        const pro = page.locator('.hpl-pro')
        const amt = pro.locator('.pa-amt')
        const cardHeight = async () => Math.round((await pro.boundingBox()).height)
        const seen = []
        const measure = async (state) => { seen.push({ state, y: await top(page), height: await cardHeight() }) }

        await go(page, '/plans')
        await expect(amt).toHaveText('—')
        await measure('loading')

        gates[0].release()
        await expect(amt).toHaveText('Price not loaded')
        await measure('outage')

        await pro.locator('.pa-cta').getByRole('button', { name: 'Try again' }).click()
        await expect(pro.locator('.pa-cta button')).toHaveText('Checking Stripe…')
        await measure('retrying')

        gates[1].release()
        await expect(amt).toHaveText(yearly)
        await measure('live Yearly')

        await page.getByRole('radiogroup', { name: 'Billing' }).getByRole('radio', { name: /^Monthly/ }).click()
        await expect(amt).toHaveText(monthly)
        await measure('live Monthly')

        const first = seen[0]
        for (const row of seen) {
          expect(row.y, `the Pro button's top in ${row.state} against ${first.state}`).toBe(first.y)
          expect(row.height, `the Pro card's height in ${row.state} against ${first.state}`).toBe(first.height)
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      })
    }
  })
}

for (const [width, height] of [[320, 640], [390, 664], [768, 1024], [1024, 800], [1200, 900], [1440, 900], [1920, 1080]]) {
  test(`at ${width} a Pro account's button holds still while its price loads`, async ({ page }) => {
    watch(page, 'a subscriber opening the page to reach their account')
    await page.setViewportSize({ width, height })
    let release
    await stub(page, new Promise((resolve) => { release = resolve }))
    await signIn(page, { plan: 'pro', subscription: { status: 'active', interval: 'yearly', currentPeriodEnd: Date.now() + 30 * 86_400_000, cancelAtPeriodEnd: false } })
    await go(page, '/plans')
    const button = page.getByRole('link', { name: 'Manage plan' })
    await expect(button).toBeVisible()
    const at = async () => { const r = await button.boundingBox(); return { x: Math.round(r.x), y: Math.round(r.y) } }
    // The plan's name is the account's own, so it is there before any price is.
    await expect(page.locator('.hpl-pro .pa-price')).toHaveText('Yearly plan')
    const before = await at()
    const landed = page.waitForResponse('**/api/get-prices*')
    release()
    await landed
    // The Free card prints the visitor's currency only once prices are in.
    await expect(page.locator('.pricing').getByText('A$0').first()).toBeVisible()
    await expect(page.locator('.hpl-pro .pa-price')).toHaveText('Yearly plan')
    expect(await at(), 'the button moved when the price landed').toEqual(before)
  })
}

for (const [width, height] of [[1200, 900], [1440, 900], [1920, 1080]]) {
  test(`at ${width} the price stays close above its button`, async ({ page }) => {
    watch(page, 'someone reading the price and reaching for the button')
    await page.setViewportSize({ width, height })
    await stub(page)
    await go(page, '/plans')
    const price = page.locator('.hpl-pro .pa-amt')
    await expect(price).toHaveText(/A\$/)
    for (const cadence of ['Yearly', 'Monthly']) {
      await page.getByRole('radiogroup', { name: 'Billing' }).getByRole('radio', { name: new RegExp(`^${cadence}`) }).click()
      const a = await price.boundingBox()
      const b = await cta(page).boundingBox()
      const gap = Math.round(b.y - (a.y + a.height))
      expect(gap, `${cadence}: the price and its button have drifted apart`).toBeLessThanOrEqual(MAX_PRICE_GAP)
      expect(gap, `${cadence}: the price overlaps its button`).toBeGreaterThan(0)
      const sw = await page.getByRole('radiogroup', { name: 'Billing' }).boundingBox()
      const heading = await page.locator('.hpl-pro .hpl-tagline').boundingBox()
      for (const [name, over, under] of [['the switch and the price', sw, a], ['the heading and the switch', heading, sw]]) {
        const space = Math.round(under.y - (over.y + over.height))
        expect(space, `${cadence}: ${name} overlap`).toBeGreaterThan(0)
        expect(space, `${cadence}: a hole opened between ${name}`).toBeLessThanOrEqual(MAX_GAP_OVER_PRICE)
      }
    }
  })
}

// Text at twice the size, on a phone: every line keeps inside its box, and every
// box inside the screen. Moving pictures are left out.
const doubleText = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll('body *')].filter((n) => !n.dataset.doubled && !n.closest('svg'))
  const sizes = all.map((n) => parseFloat(getComputedStyle(n).fontSize))
  all.forEach((n, i) => { n.style.setProperty('font-size', `${sizes[i] * 2}px`, 'important'); n.dataset.doubled = '1' })
})
const cutOff = (page, root) => page.evaluate((sel) => {
  const bad = []
  for (const n of document.querySelector(sel).querySelectorAll('*')) {
    if (n.closest('svg, .pw, .pf-h, .sr-only') || !n.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true })) continue
    if (![...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue
    const range = document.createRange(); range.selectNodeContents(n)
    const text = range.getBoundingClientRect()
    const box = (n.closest('a, button') || n).getBoundingClientRect()
    if (text.width < 2) continue
    if (text.right > innerWidth + 1 || text.left < -1 || text.right > box.right + 2 || text.left < box.left - 2) {
      bad.push(`${n.className || n.tagName}: "${n.textContent.trim().slice(0, 40)}"`)
    }
  }
  return bad
}, root)

// A price that breaks over two lines reads as a smaller one.
const priceLines = (page) => page.locator('.hpl-pro .pa-amt').evaluate((n) => {
  const range = document.createRange(); range.selectNodeContents(n)
  return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size
})

for (const width of [320, 360, 390]) {
  test(`at ${width} text at twice the size is never cut off, on the page or in the payment step`, async ({ page }) => {
    watch(page, 'someone with large text choosing Pro on a phone')
    await page.setViewportSize({ width, height: 664 })
    await stub(page)
    await signIn(page, { plan: 'free' })
    await go(page, '/plans')
    await expect(page.locator('.hpl-pro .pa-amt')).toHaveText(/A\$/)
    await doubleText(page)
    expect(await cutOff(page, 'main')).toEqual([])
    const labels = await page.getByRole('radiogroup', { name: 'Billing' }).getByRole('radio').evaluateAll((all) => all.map((n) => n.scrollWidth - n.clientWidth))
    expect(labels, 'a billing label is hidden behind its neighbour').toEqual([0, 0])
    await cta(page).click()
    const step = page.locator('.pf--layer')
    await expect(step.locator('.pl-fig-n')).toHaveText(/A\$/)
    await doubleText(page)
    expect(await cutOff(page, '.pf--layer')).toEqual([])
  })
}

test('with text at twice the size, the docked bar still says what its button reloads', async ({ page }) => {
  watch(page, 'someone with large text while prices are down')
  await page.setViewportSize({ width: 390, height: 664 })
  await page.route('**/api/get-prices*', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }))
  await go(page, '/plans')
  const bar = page.locator('.pl-bar')
  await expect(page.locator('.hpl-pro .pa-amt')).toHaveText('Price not loaded')
  await page.getByText('When am I charged?').first().evaluate((n) => n.scrollIntoView({ block: 'center' }))
  await expect(bar).toHaveAttribute('data-on', 'true')
  await expect(bar.getByRole('button', { name: 'Try again', exact: true })).toBeVisible()
  await doubleText(page)
  const button = bar.getByRole('button', { name: 'Reload the price', exact: true })
  await expect(button).toBeVisible()
  await expect(bar.getByText('We couldn’t load the Pro price.')).toBeHidden()
  const box = await button.boundingBox()
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(390)
})

test('at 320 the Pro account button and a long price fit with text at twice the size', async ({ page }) => {
  watch(page, 'someone with large text and a longer price')
  await page.setViewportSize({ width: 320, height: 664 })
  const long = { ...LIVE, monthly: { aud: 19.99 }, yearly: { aud: 150 } }
  await page.route('**/api/get-prices*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(long)) }))
  await go(page, '/plans')
  await expect(page.locator('.hpl-pro .pa-amt')).toHaveText('A$12.50')
  await doubleText(page)
  expect(await cutOff(page, 'main')).toEqual([])
  expect(await priceLines(page), 'the price is split over two lines').toBe(1)
  await go(page, '/plans?billing=monthly')
  await expect(page.locator('.hpl-pro .pa-amt')).toHaveText('A$19.99')
  await doubleText(page)
  expect(await cutOff(page, 'main')).toEqual([])
  expect(await priceLines(page), 'the price is split over two lines').toBe(1)
  for (const [interval, plan] of [['monthly', 'Monthly plan'], ['yearly', 'Yearly plan']]) {
    await signIn(page, { plan: 'pro', subscription: { status: 'active', interval, currentPeriodEnd: Date.now() + 30 * 86_400_000, cancelAtPeriodEnd: false } })
    await go(page, '/plans')
    await expect(page.getByRole('link', { name: 'Manage plan' })).toBeVisible()
    await expect(page.locator('.hpl-pro .pa-amt')).toHaveText(plan)
    await doubleText(page)
    expect(await cutOff(page, 'main')).toEqual([])
  }
  // The day stays with its month. A set day, since "30 December" is wider than most.
  const ends = new Date(); ends.setMonth(ends.getMonth() + 1, 28)
  const farOff = new Date(); farOff.setMonth(farOff.getMonth() + 11, 28)
  for (const say of [{ status: 'trialing', trialEndsAt: ends.getTime() }, { status: 'active', cancelAtPeriodEnd: true, currentPeriodEnd: ends.getTime() }, { status: 'active', cancelAtPeriodEnd: true, currentPeriodEnd: farOff.getTime() }]) {
    await signIn(page, { plan: 'pro', subscription: { interval: 'yearly', cancelAtPeriodEnd: false, currentPeriodEnd: ends.getTime(), ...say } })
    await go(page, '/plans')
    const date = page.locator('.hpl-pro .pa-price .pa-sentence')
    await expect(date).toContainText('28')
    await doubleText(page)
    const lines = await date.evaluate((n) => { const r = document.createRange(); r.selectNodeContents(n); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size })
    expect(lines, 'the day is on a line without its month').toBe(1)
  }
})
