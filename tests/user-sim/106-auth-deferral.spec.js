// Lane 106: firebase-auth and One Tap are deferred. Four things this pins, each of which
// goes red when the line that earns it is put back.
//
// MUTATIONS (restore after each):
//   1. PaletteBuilder.jsx: put `import { publishToQueue } from '../utils/communityQueueApi'` back
//      at the top instead of the dynamic loadCommunityQueue() -> "a cold signed-out visit to
//      /create/palette requests no Firebase".
//   2. PillNav.jsx / the session hint: read the hint as false (`readSessionHint` returns false)
//      -> "a remembered session never paints the signed-out header".
//   3. AuthForm.jsx handleGoogle: `if (!sdkReady) { loadAuthSdk()...; return }` back to
//      `if (!sdkReady) return` -> "a press on Google before the SDK is in starts the SDK".
//   4. PaletteBuilder.jsx submitToCommunity: change the catch so it does not call toast
//      -> "a failed chunk never ends in silence or a false Submitted".
import { test, expect } from './base.js'
import { go, watch, signIn, expectRendered, firebaseRequests } from './helpers.js'

const SDK_CHUNK = /\/assets\/(?:firebase|firebase-auth|firebase-firestore|firebase-storage|test-session)-[\w-]{6,}\.js/
const QUEUE_CHUNK = /\/assets\/communityQueueApi-[\w-]{6,}\.js/
const AUTH_IFRAME_OR_SDK = /(?:\/__\/auth\/|apis\.google\.com\/js\/api|gstatic\.com\/firebasejs|firebaseapp\.com)/
const GOOGLE_API = /(?:identitytoolkit|securetoken|firestore)\.googleapis\.com/
const PALETTE = '/create/palette?c=1F4B8E,2E7BB8,3FA9A0'
const SETTLE_MS = 3500 // longer than the 2.5 s idle backstop that used to fetch the SDK for everyone

function trackAuthTraffic(page) {
  const hits = []
  page.on('request', (req) => {
    const url = req.url()
    if (SDK_CHUNK.test(url) || QUEUE_CHUNK.test(url) || GOOGLE_API.test(url) || AUTH_IFRAME_OR_SDK.test(url)) {
      hits.push(url.replace(/^https?:\/\/[^/]+/, '').slice(0, 90) || url)
    }
  })
  return hits
}

test.describe('lane 106: auth is deferred without breaking the people who need it', () => {
  test('a cold signed-out visit to /create/palette makes no firebase, firestore or auth-iframe request before any interaction', async ({ page }) => {
    watch(page, 'a first-time visitor opening the palette tool')
    const hits = trackAuthTraffic(page)
    const hosts = firebaseRequests(page)
    await go(page, PALETTE)
    await expectRendered(page, 'the palette tool')
    // positive control: the page is the real tool, signed out, and the header offers Log in
    await expect(page.getByRole('button', { name: 'Save or share' })).toBeVisible()
    await expect(page.locator('.pnav-loginpill').first()).toBeVisible()
    await page.waitForTimeout(SETTLE_MS)
    expect(hits, 'a visitor who never asked to sign in downloaded Firebase, the auth iframe or the queue module').toEqual([])
    expect(hosts, 'a Firebase host was contacted').toEqual([])
  })

  test('a remembered session loads auth eagerly and the signed-out header is never painted', async ({ page }) => {
    watch(page, 'a returning member opening the palette tool')
    const hits = trackAuthTraffic(page)
    await signIn(page, { plan: 'free' }) // declares the session AND sets the app's own `vs-session` hint
    await page.addInitScript(() => {
      window.__sawSignedOut = false
      // the shell holds a hidden, empty span of the same class so the header does not shift; only the real button is the Log in the member must never see
      const check = () => { if (document.querySelector('button.pnav-loginpill')) window.__sawSignedOut = true }
      new MutationObserver(check).observe(document, { childList: true, subtree: true })
      const tick = () => { check(); requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    })
    await go(page, PALETTE)
    await expect(page.getByRole('button', { name: 'Account and settings' })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('vs-session')), 'precondition: the hint is the real key').toBe('1')
    expect(hits.length, 'a remembered session did not load auth eagerly').toBeGreaterThan(0)
    expect(await page.evaluate(() => window.__sawSignedOut), 'the signed-out header ("Log in") was painted before the account').toBe(false)
  })

  test('a press on the Google button before the SDK is ready starts the SDK load', async ({ page }) => {
    watch(page, 'a visitor on /login who presses Google straight away')
    // Hold back every way the page would load the SDK by itself (LCP, idle, the 2.5 s backstop)
    // so that only the press can. The press is a bare click(): no pointerdown or keydown, which
    // are themselves "first touch" triggers and would hide the handler under test.
    await page.addInitScript(() => {
      window.requestIdleCallback = () => 0
      const RealPO = window.PerformanceObserver
      window.PerformanceObserver = class extends RealPO {
        observe(opts) { if (opts?.type === 'largest-contentful-paint' || opts?.entryTypes?.includes('largest-contentful-paint')) return; super.observe(opts) }
      }
      const realTimeout = window.setTimeout
      window.setTimeout = (fn, ms, ...rest) => (ms === 2500 ? 0 : realTimeout(fn, ms, ...rest))
    })
    const hits = trackAuthTraffic(page)
    await go(page, '/login')
    const google = page.locator('main .auth-google-btn')
    await expect(google).toBeVisible()
    await expect(google).toHaveAttribute('aria-disabled', 'true')
    await page.waitForTimeout(1500)
    expect(hits, 'control: with the page schedule held back nothing loads by itself').toEqual([])
    await google.evaluate((el) => el.click())
    await expect.poll(() => hits.filter((h) => SDK_CHUNK.test(h)).length, 'the press never started the SDK load').toBeGreaterThan(0)
    await expect(google, 'once the SDK is in, the button comes alive').not.toHaveAttribute('aria-disabled', /.*/)
  })

  test('a community submit still works after the dynamic import, and the queue module is fetched at submit, not before', async ({ page }) => {
    watch(page, 'a member submitting a palette')
    const queueRequests = []
    page.on('request', (r) => { if (QUEUE_CHUNK.test(r.url())) queueRequests.push(r.url()) })
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await go(page, PALETTE)
    await expect(page.getByRole('button', { name: 'Save or share' })).toBeVisible()
    expect(queueRequests, 'the queue module was fetched before anyone submitted').toEqual([])
    await page.getByRole('button', { name: 'Save or share' }).click()
    await page.getByRole('dialog', { name: 'Save, share and export this palette' }).getByRole('button', { name: 'Submit to the community…' }).click()
    const form = page.getByRole('dialog', { name: 'Submit palette to the community' })
    await form.getByLabel('Palette name for the community').fill('Harbour set')
    await form.getByRole('button', { name: 'Submit palette' }).click()
    await expect(page.locator('.toast.show')).toContainText('Submitted to the community')
    expect(queueRequests.length, 'the submit did not go through the dynamic import').toBeGreaterThan(0)
    const docs = await page.evaluate(() => window.__UIL4B_TEST_STORE__.list('community-submissions').map((d) => d.data))
    expect(docs).toHaveLength(1)
    expect(docs[0]).toMatchObject({ kind: 'palette', name: 'Harbour set', status: 'pending' })
  })

  // main.jsx's `vite:preloadError` handler hard-reloads for a stale deploy. The queue loaders go through
  // trackExampleLoad so it steps aside and the submit's own catch speaks (src/main.jsx:36).
  test('a failed queue chunk ends in a clear message and writes nothing, never a silent no-op or a false Submitted', async ({ page }) => {
    watch(page, 'a member submitting while the queue chunk is blocked')
    await submitWithQueueBlocked(page)
    await expect(page.locator('.toast.show'), 'a blocked chunk must say so').toContainText(/could not reach the review queue/i)
    await expect(page.locator('.toast.show')).not.toContainText(/Submitted to the community/i)
    expect(await page.evaluate(() => window.__noReload), 'the page reloaded and the submit vanished').toBe(true)
    expect(await page.evaluate(() => window.__UIL4B_TEST_STORE__.list('community-submissions').length)).toBe(0)
  })

  test('with the queue chunk blocked and the browser offline, the submit says it could not reach the queue and writes nothing', async ({ page }) => {
    watch(page, 'a member submitting offline')
    // Offline is the one case main.jsx lets through to the page, so this proves the catch in submitToCommunity.
    await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { get: () => false }))
    await submitWithQueueBlocked(page)
    await expect(page.locator('.toast.show'), 'a blocked chunk must say so').toContainText(/could not reach the review queue/i)
    await expect(page.locator('.toast.show')).not.toContainText(/Submitted to the community/i)
    expect(await page.evaluate(() => window.__UIL4B_TEST_STORE__.list('community-submissions').length)).toBe(0)
  })
})

async function submitWithQueueBlocked(page) {
  await page.route(QUEUE_CHUNK, (route) => route.abort())
  await signIn(page, { plan: 'free' })
  await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
  await go(page, PALETTE)
  await page.evaluate(() => { window.__noReload = true }) // a reload clears this
  await page.getByRole('button', { name: 'Save or share' }).click()
  await page.getByRole('dialog', { name: 'Save, share and export this palette' }).getByRole('button', { name: 'Submit to the community…' }).click()
  const form = page.getByRole('dialog', { name: 'Submit palette to the community' })
  await form.getByLabel('Palette name for the community').fill('Harbour set')
  await form.getByRole('button', { name: 'Submit palette' }).click()
}

const GRADIENT = '/create/gradient?gs=1F4B8E-0_3FA9A0-100&gt=linear&ga=135&gi=srgb'

async function openGradientForm(page) {
  await page.getByRole('button', { name: 'Save or share' }).click()
  await page.getByRole('dialog', { name: /Save, share/ }).getByRole('button', { name: 'Submit to the community…' }).click()
  const form = page.getByRole('dialog', { name: 'Submit gradient to the community' })
  await expect(form).toBeVisible()
  await form.getByLabel('Gradient name for the community').fill('Harbour fade')
  return form
}

// The gradient tool, its submit and its migration hook all load the queue module through the one shared
// loader (src/utils/loadCommunityQueue.js). Putting a static import of communityQueueApi back into any of
// them turns the first and third tests red. (The gallery route still imports it statically; that is a
// different route and is not covered here.)
test.describe('lane 106: the gradient tool defers the queue module too', () => {
  test('a cold signed-out visit to /create/gradient makes no Firebase or queue-chunk request', async ({ page }) => {
    watch(page, 'a first-time visitor opening the gradient tool')
    const hits = trackAuthTraffic(page)
    const hosts = firebaseRequests(page)
    await go(page, GRADIENT)
    await expectRendered(page, 'the gradient tool')
    await expect(page.getByRole('button', { name: 'Save or share' })).toBeVisible()
    await expect(page.locator('.pnav-loginpill').first()).toBeVisible()
    await page.waitForTimeout(SETTLE_MS)
    expect(hits, 'a visitor who never asked to sign in downloaded Firebase or the queue module').toEqual([])
    expect(hosts, 'a Firebase host was contacted').toEqual([])
  })

  test('a gradient submit works, fetching the queue module only at submit', async ({ page }) => {
    watch(page, 'a member submitting a gradient')
    const queueRequests = []
    page.on('request', (r) => { if (QUEUE_CHUNK.test(r.url())) queueRequests.push(r.url()) })
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await go(page, GRADIENT)
    await expect(page.getByRole('button', { name: 'Save or share' })).toBeVisible()
    expect(queueRequests, 'the queue module was fetched before anyone submitted').toEqual([])
    const form = await openGradientForm(page)
    await form.getByRole('button', { name: 'Submit gradient' }).click()
    await expect(page.getByTestId('community-submit-done')).toBeVisible()
    expect(queueRequests.length, 'the submit did not go through the dynamic import').toBeGreaterThan(0)
    const docs = await page.evaluate(() => window.__UIL4B_TEST_STORE__.list('community-submissions').map((d) => d.data))
    expect(docs).toHaveLength(1)
    expect(docs[0]).toMatchObject({ kind: 'gradient', name: 'Harbour fade', status: 'pending' })
  })

  test('with the queue chunk blocked the gradient shows its error, with no reload and nothing written', async ({ page }) => {
    watch(page, 'a member submitting a gradient while the queue chunk is blocked')
    await page.route(QUEUE_CHUNK, (route) => route.abort())
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await go(page, GRADIENT)
    await page.evaluate(() => { window.__noReload = true })
    const form = await openGradientForm(page)
    await form.getByRole('button', { name: 'Submit gradient' }).click()
    await expect(page.getByTestId('community-submit-error')).toContainText(/reach the review queue/i)
    await expect(page.getByTestId('community-submit-done')).toHaveCount(0)
    expect(await page.evaluate(() => window.__noReload), 'the page reloaded and the submit vanished').toBe(true)
    expect(await page.evaluate(() => window.__UIL4B_TEST_STORE__.list('community-submissions').length)).toBe(0)
  })
})

test('pressing Keep on browser-held gradients with the queue chunk blocked says it could not keep them, and the page stays up', async ({ page }) => {
  watch(page, 'a member keeping old gradients while the queue chunk is blocked')
  await page.route(QUEUE_CHUNK, (route) => route.abort())
  await page.addInitScript(() => {
    localStorage.setItem('vs-gradient-submissions', JSON.stringify([{
      id: 'g-old-ocean', name: 'Old ocean', author: 'Freya Free', type: 'Linear', angle: 45,
      stops: [{ color: '#0B3C5D', position: 0 }, { color: '#328CC1', position: 100 }],
      status: 'pending', submittedAt: 1760000000000,
    }]))
  })
  await signIn(page, { plan: 'free' })
  await go(page, GRADIENT)
  await page.evaluate(() => { window.__noReload = true })
  const ask = page.locator('.grd-keep').getByRole('group', { name: 'Gradients from this browser' })
  await expect(ask).toBeVisible({ timeout: 10000 })
  await ask.getByRole('button', { name: 'Keep' }).click()
  await expect(page.locator('.toast.show')).toContainText('Couldn’t keep all of them. Try again.')
  expect(await page.evaluate(() => window.__noReload), 'the page reloaded').toBe(true)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vs-gradient-submissions')).length), 'the browser copy must survive a failed keep').toBe(1)
  expect(await page.evaluate(() => window.__UIL4B_TEST_STORE__.list('community-submissions').length)).toBe(0)
})
