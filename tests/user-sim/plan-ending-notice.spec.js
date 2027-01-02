// A plan set to end is announced once on /plans: in the Pro card, with its own Keep Pro. The floating
// notice stands down there and nowhere else, and never for a failed payment.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { withAvailability } from './price-payload.js'

// The prices below are Australian, so the visitor is too.
test.use({ locale: 'en-AU' })

const DAY = 86_400_000
const LIVE = { source: { monthly: 'live', yearly: 'live' }, monthly: { aud: 19.99 }, yearly: { aud: 150 } }
const ending = (extra) => ({ status: 'active', interval: 'yearly', currentPeriodEnd: Date.now() + 20 * DAY, cancelAtPeriodEnd: true, ...extra })
const card = (page) => page.locator('.hpl-pro')
const notice = (page) => page.locator('.bill-banner')

test.beforeEach(async ({ page }) => {
  await page.route('**/api/get-prices*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(LIVE)) }))
})

for (const [width, height] of [[320, 568], [390, 664], [768, 1024], [1440, 900]]) {
  test(`at ${width} the card says when Pro ends and keeps it, with no notice over it`, async ({ page }) => {
    watch(page, 'someone who cancelled and is thinking again')
    await page.setViewportSize({ width, height })
    await signIn(page, { plan: 'pro', subscription: ending() })
    await go(page, '/plans')
    await expect(card(page).locator('.pa-price')).toHaveText(/^Pro ends on /)
    await expect(card(page)).toContainText('Your saved projects stay.')
    await expect(notice(page)).toHaveCount(0)
    for (const name of [card(page).getByRole('button', { name: 'Keep Pro' }), card(page).getByRole('link', { name: 'Manage plan' })]) {
      expect((await name.boundingBox()).height).toBeGreaterThanOrEqual(44)
    }
  })
}

test('Keep Pro opens the billing page, once', async ({ page }) => {
  watch(page, 'someone who cancelled and wants Pro back')
  await signIn(page, { plan: 'pro', subscription: ending() })
  let asked = 0
  await page.route('**/api/create-portal', (route) => { asked += 1; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ url: '/learn/help' }) }) })
  await go(page, '/plans')
  await card(page).getByRole('button', { name: 'Keep Pro' }).dblclick()
  await expect.poll(() => new URL(page.url()).pathname).toBe('/learn/help')
  expect(asked).toBe(1)
})

for (const [where, path, kind] of [['the card', '/plans', card], ['the notice', '/learn/help', notice]]) {
  test(`Back from billing leaves Keep Pro in ${where} usable again`, async ({ page }) => {
    watch(page, 'someone who looked at billing and pressed Back')
    await signIn(page, { plan: 'pro', subscription: ending() })
    // The billing page "opens" without leaving, so the restored page can be stood in for.
    await page.route('**/api/create-portal', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ url: `${path}#billing` }) }))
    await go(page, path)
    await kind(page).getByRole('button', { name: 'Keep Pro' }).click()
    await expect(kind(page).getByRole('button', { name: 'Opening…' })).toBeVisible()
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
    await expect(kind(page).getByRole('button', { name: 'Keep Pro' })).toBeEnabled()
  })
}

test('when billing will not open, the card says so and the button works again', async ({ page }) => {
  watch(page, 'someone whose billing page fails to open')
  await signIn(page, { plan: 'pro', subscription: ending() })
  await page.route('**/api/create-portal', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
  await go(page, '/plans')
  await card(page).getByRole('button', { name: 'Keep Pro' }).click()
  await expect(card(page).getByRole('alert')).toHaveText('Billing could not be opened, so nothing about your plan has changed. Please try again in a moment.')
  const button = card(page).getByRole('button', { name: 'Keep Pro' })
  await expect(button).toBeEnabled()
  // A keyboard user is still on the button, ready to press it again.
  await expect(button).toBeFocused()
})

for (const [width, height] of [[320, 568], [390, 664]]) {
  test(`at ${width}x${height} the message about billing not opening sits above the tab bar`, async ({ page }) => {
    watch(page, 'someone on a phone whose billing page fails to open')
    await page.setViewportSize({ width, height })
    await signIn(page, { plan: 'pro', subscription: ending() })
    await page.route('**/api/create-portal', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
    await go(page, '/plans')
    await card(page).getByRole('button', { name: 'Keep Pro' }).click()
    const alert = card(page).getByRole('alert')
    await expect(alert).not.toBeEmpty()
    await expect.poll(() => alert.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return [r.top + 1, r.bottom - 1].every((y) => el.contains(document.elementFromPoint(r.left + 20, y)))
    })).toBe(true)
    await expect(card(page).getByRole('button', { name: 'Keep Pro' })).toBeInViewport({ ratio: 1 })
  })
}

test('at 320 and 200% text the longest notice keeps Close and its buttons in reach', async ({ page }) => {
  watch(page, 'someone on a small phone with very large text whose payment was reversed')
  await page.setViewportSize({ width: 320, height: 568 })
  await signIn(page, { plan: 'free', subscription: { status: 'canceled', interval: 'monthly', accessRevoked: true, accessRevokedReason: 'refund', accessRevokedAt: Date.now() - 86400000 } })
  await go(page, '/plans')
  await expect(notice(page)).toBeVisible()
  await notice(page).evaluate((el) => {
    const all = [el, ...el.querySelectorAll('*')].map((n) => [n, parseFloat(getComputedStyle(n).fontSize)])
    for (const [n, size] of all) n.style.setProperty('font-size', `${size * 2}px`, 'important')
  })
  const bar = await page.locator('header.pnav, .pnav').first().boundingBox()
  await expect.poll(async () => (await notice(page).boundingBox()).y).toBeGreaterThanOrEqual(bar.y + bar.height)
  expect(await notice(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  await notice(page).locator('.bill-banner-cta').click({ trial: true })
  await notice(page).locator('.bill-banner-x').click()
  await expect(notice(page)).toHaveCount(0)
})

test('leaving Plans brings the notice back, and returning hides it again', async ({ page }) => {
  watch(page, 'someone moving between Plans and Settings')
  await signIn(page, { plan: 'pro', subscription: ending() })
  await go(page, '/plans')
  await expect(notice(page)).toHaveCount(0)
  await card(page).getByRole('link', { name: 'Manage plan' }).click()
  await expect(notice(page).getByRole('button', { name: 'Keep Pro' })).toBeVisible()
  await page.goBack()
  await expect(card(page).getByRole('button', { name: 'Keep Pro' })).toBeVisible()
  await expect(notice(page)).toHaveCount(0)
})

test('with no end date the card says Pro ends with this billing period, and names no day', async ({ page }) => {
  watch(page, 'a cancelled plan whose record names no end date')
  await signIn(page, { plan: 'pro', subscription: ending({ currentPeriodEnd: null }) })
  await go(page, '/plans')
  await expect(card(page).locator('.pa-tag--pro')).toBeVisible()
  await expect(card(page).getByRole('button', { name: 'Keep Pro' })).toHaveCount(0)
  await expect(card(page).locator('.pa-foot')).toHaveText('Pro ends when this billing period does. Your saved projects stay.')
  await expect(card(page).getByRole('link', { name: 'Manage plan' })).toBeVisible()
})

test('a cancelled trial in its last days still gets its trial notice on Plans', async ({ page }) => {
  watch(page, 'someone who cancelled a trial that ends in two days')
  const end = Date.now() + 2 * DAY
  await signIn(page, { plan: 'pro', subscription: ending({ status: 'trialing', currentPeriodEnd: end, trialEndsAt: end }) })
  await go(page, '/plans')
  await expect(card(page).locator('.pa-price')).toHaveText(/^Pro ends on /)
  await expect(notice(page)).toContainText('You cancelled it, so you won’t be charged.')
  await expect(notice(page)).not.toContainText('billing starts')
})

test('dismissing the notice elsewhere leaves the card on Plans saying it', async ({ page }) => {
  watch(page, 'someone who closed the notice, then opened Plans')
  await signIn(page, { plan: 'pro', subscription: ending() })
  await go(page, '/learn/help')
  await notice(page).getByRole('button', { name: /dismiss/i }).click()
  await expect(notice(page)).toHaveCount(0)
  await go(page, '/plans')
  await expect(card(page).locator('.pa-price')).toHaveText(/^Pro ends on /)
  await expect(card(page).getByRole('button', { name: 'Keep Pro' })).toBeVisible()
})

test('a failed payment is still announced on Plans, even on a plan set to end', async ({ page }) => {
  watch(page, 'someone whose card failed after they cancelled')
  await signIn(page, { plan: 'pro', subscription: ending({ status: 'past_due', paymentFailed: true, paymentFailedAt: Date.now() - DAY }) })
  await go(page, '/plans')
  await expect(notice(page)).toContainText('Your last payment didn’t go through')
})

for (const width of [320, 360, 390]) {
  test(`at ${width} with text at twice the size, every amount in the payment step stays whole and on the screen`, async ({ page }) => {
    watch(page, 'someone with large text choosing how to pay')
    await page.setViewportSize({ width, height: 664 })
    await signIn(page, { plan: 'free' })
    await go(page, '/plans')
    await card(page).locator('.pa-cta').locator('a, button').first().click()
    const layer = page.locator('.pf--layer')
    for (const [cadence, total] of [['Yearly', 'A$150'], ['Monthly', 'A$19.99']]) {
      await layer.getByRole('radio', { name: new RegExp(`^${cadence}`) }).click()
      await expect(layer.locator('.pl-fig-n')).toHaveText(total)
      await expect(layer.locator('.pl-amt').last()).toHaveText(total)
      const amounts = await layer.evaluate((root) => {
        const all = [...root.querySelectorAll('*')]
        const kept = all.map((n) => n.style.cssText)
        const sizes = all.map((n) => parseFloat(getComputedStyle(n).fontSize))
        all.forEach((n, i) => n.style.setProperty('font-size', `${sizes[i] * 2}px`, 'important'))
        const seen = [...root.querySelectorAll('.pl-fig-n, .pl-when, .pl-what, .pl-amt')].filter((n) => n.textContent.trim()).map((n) => {
          const r = document.createRange(); r.selectNodeContents(n)
          const box = r.getBoundingClientRect()
          const lines = new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size
          return { text: n.textContent, amount: /^A\$/.test(n.textContent), right: Math.round(box.right), left: Math.round(box.left), lines }
        })
        all.forEach((n, i) => { n.style.cssText = kept[i] })
        return seen
      })
      expect(amounts.filter((a) => a.amount).length, 'no amounts were measured').toBeGreaterThanOrEqual(3)
      for (const a of amounts) {
        expect(a.right, `${cadence}: "${a.text}" runs off the screen`).toBeLessThanOrEqual(width - 16)
        expect(a.left).toBeGreaterThanOrEqual(16)
        if (a.amount) expect(a.lines, `${cadence}: "${a.text}" is split`).toBe(1)
      }
    }
  })
}

for (const width of [320, 360, 390]) {
  test(`at ${width} with text and line heights at twice the size, the sign-up layer's top strip and example address are whole`, async ({ page }) => {
    watch(page, 'someone with large text making an account')
    await page.setViewportSize({ width, height: 664 })
    await go(page, '/plans?up=1')
    const layer = page.locator('.pf--layer')
    await expect(layer.locator('#ui-login-email')).toBeVisible()
    await layer.evaluate((root) => {
      const all = [root, ...root.querySelectorAll('*')].filter((n) => !n.closest('svg'))
      const was = all.map((n) => { const c = getComputedStyle(n); return [parseFloat(c.fontSize), parseFloat(c.lineHeight)] })
      all.forEach((n, i) => { n.style.setProperty('font-size', `${was[i][0] * 2}px`, 'important'); if (was[i][1]) n.style.setProperty('line-height', `${was[i][1] * 2}px`, 'important') })
    })
    const seen = await layer.evaluate((root) => {
      const bar = root.querySelector('.pf-bar').getBoundingClientRect()
      const words = [...root.querySelectorAll('.pf-back, .pf-step')].map((n) => {
        const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect()
        const text = [...n.childNodes].find((c) => c.nodeType === 3); r.selectNodeContents(text)
        return { text: n.textContent, top: b.top - bar.top, below: bar.bottom - b.bottom, right: b.right, lines: r.getClientRects().length }
      })
      const input = root.querySelector('#ui-login-email'); const c = getComputedStyle(input)
      const pen = document.createElement('canvas').getContext('2d')
      pen.font = `${c.fontWeight} ${getComputedStyle(input, '::placeholder').fontSize} ${c.fontFamily}`
      return { words, example: pen.measureText(input.placeholder).width, room: input.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) }
    })
    expect(seen.words).toHaveLength(2)
    for (const w of seen.words) {
      expect(w.top, `"${w.text}" is cut at the top`).toBeGreaterThanOrEqual(0)
      expect(w.below, `"${w.text}" is cut at the bottom`).toBeGreaterThanOrEqual(0)
      expect(w.right, `"${w.text}" runs off the screen`).toBeLessThanOrEqual(width)
      expect(w.lines, `"${w.text}" breaks over two lines`).toBe(1)
    }
    expect(seen.example, 'the example address is cut').toBeLessThanOrEqual(seen.room)
  })
}

for (const [name, path, plan, button] of [['Google', '/plans?up=1', null, '.auth-google-btn'], ['payment', '/plans?up=3', 'free', '.pl-go']]) {
  test(`with less motion the ${name} button dims and does not shrink, and leaves no square tint`, async ({ page }) => {
    watch(page, `someone pressing the ${name} button with less motion`)
    if (plan) await signIn(page, { plan })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await go(page, path)
    const it = page.locator('.pf--layer').locator(button)
    await expect(it).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)')
    await expect(it).toHaveCSS('opacity', '1')
    await it.hover()
    await page.mouse.down()
    await expect(it).toHaveCSS('opacity', '0.7')
    await expect(it).toHaveCSS('transform', 'none')
    // Let go away from the button, so nothing opens.
    await page.mouse.move(2, 300)
    await page.mouse.up()
  })
}
