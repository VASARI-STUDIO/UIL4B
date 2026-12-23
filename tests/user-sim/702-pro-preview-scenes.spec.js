// A Pro preview scene in the Palette preview: locked, loading, open and failed, and the trip to /plans.
// No real scene is used: the row comes from this file and the page from tests/fixtures/pro-scene.
//
// Seen to fail (make each break, watch the named test fail, restore):
//   1  in useProScene.js drop `planKnown === true && (isPro ...)` from `allowed`: "a free account" fails (it asks the server)
//   2  in ProScene.jsx add allow-same-origin to the sandbox: "Pro opens the scene" fails
//   3  in useProScene.js return 'locked' for a failed load: "a failed load" fails
//   4  in ProScene.jsx drop `useEffect(send, [message])`: "Pro opens the scene" fails at the theme change
//   5  in pro-scene.css drop `max-width:none` from .psc-still: "a free account" fails (the still stops short)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { clickPaletteAction } from './palette-helpers.js'

const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/pro-scene')
const PAGE = fs.readFileSync(path.join(FIX, 'sample.html'), 'utf8')
const STILL = `data:image/webp;base64,${fs.readFileSync(path.join(FIX, 'sample-still.webp')).toString('base64')}`
const MARKER = 'uil4b-pro-scene-sample'
const ROW = { id: 'palette-sample', name: 'Sample scene', line2: 'Placeholder, 1280 px', line: 'See your palette on a placeholder made for tests.', still: STILL, stillPhone: `${STILL}#phone`, width: 1280, height: 800 }
const SIZES = [['desktop', 1440, 900], ['tablet', 820, 1100], ['phone', 390, 664]]

// `answers` is what the scene route returns, in turn; the last one repeats.
async function setup(page, { as, answers = [200], row, ...session }) {
  // Sign-in first: its helper answers this route too, and the route added last wins.
  if (as) await signIn(page, { plan: as, ...session })
  const asked = []
  await page.addInitScript((row) => { globalThis.__UIL4B_PRO_SCENES__ = { palette: [row] } }, { ...ROW, ...row })
  await page.route('**/api/ai?proAsset=scene**', (route) => {
    const status = answers[Math.min(asked.length, answers.length - 1)]
    asked.push(route.request().headers().authorization || '')
    return status === 200 ? route.fulfill({ status, contentType: 'text/html; charset=utf-8', body: PAGE }) : route.fulfill({ status, json: { error: 'no' } })
  })
  await go(page, '/create/palette')
  return asked
}
async function openPreview(page) {
  await clickPaletteAction(page, 'Preview')
  const dialog = page.getByRole('dialog', { name: 'Palette preview' })
  await expect(dialog).toBeVisible()
  return dialog
}
async function pickSample(dialog) {
  const tab = dialog.getByRole('tab', { name: /^Sample scene/ })
  if (!(await tab.isVisible())) await dialog.locator('.ps-pick').click()
  await dialog.getByRole('tab', { name: /^Sample scene/ }).click()
}
// The board's colours as a person reads them, in order.
const hexes = (page) => page.evaluate(() => (document.querySelector('main')?.innerText.match(/#[0-9A-F]{6}\b/gi) || []).slice(0, 5))

for (const [size, width, height] of SIZES) {
  test.describe(size, () => {
    test.use({ viewport: { width, height } })

    for (const as of [null, 'free']) {
      test(`${as ? 'a free account' : 'a signed-out visitor'} sees the still and See plans, and is sent no scene`, async ({ page }) => {
        const bodies = []
        page.on('response', async (r) => { if (/javascript|html|json/.test(r.headers()['content-type'] || '')) bodies.push(await r.text().catch(() => '')) })
        const asked = await setup(page, { as })
        const dialog = await openPreview(page)
        await expect(dialog.locator('.psc')).toHaveCount(0)
        await pickSample(dialog)
        const cover = dialog.locator('.psc[data-state="locked"]')
        await expect(cover.getByRole('heading', { name: 'Sample scene' })).toBeVisible()
        await expect(cover.getByRole('link', { name: 'See plans' })).toBeInViewport()
        await expect(cover.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/plans')
        await expect(cover.locator('.psc-still')).toBeVisible()
        const drawn = await cover.locator('.psc-still').evaluate((el) => ({ phone: el.currentSrc.endsWith('#phone'), blur: getComputedStyle(el).filter }))
        expect(drawn).toEqual(width < 768 ? { phone: true, blur: 'blur(16px)' } : { phone: false, blur: 'blur(20px)' })
        const gap = await cover.evaluate((el) => {
          const box = el.getBoundingClientRect()
          const still = el.querySelector('.psc-still').getBoundingClientRect()
          return Math.max(still.left - box.left, box.right - still.right, still.top - box.top, box.bottom - still.bottom)
        })
        expect(gap, 'the still covers the whole space').toBeLessThanOrEqual(0)
        await expect(dialog.locator('iframe')).toHaveCount(0)
        expect(asked).toEqual([])
        expect(bodies.length).toBeGreaterThan(0)
        expect(bodies.filter((b) => b.includes(MARKER))).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
      })
    }

    test('a palette just made is still there after See plans and Back', async ({ page }) => {
      await setup(page, { as: null })
      const first = await hexes(page)
      await page.keyboard.press('Space')
      await expect.poll(() => hexes(page)).not.toEqual(first)
      const made = await hexes(page)
      const dialog = await openPreview(page)
      await pickSample(dialog)
      await dialog.getByRole('link', { name: 'See plans' }).click()
      await expect(page).toHaveURL(/\/plans/)
      await page.goBack()
      await expect(page).toHaveURL(/\/create\/palette/)
      await expect.poll(() => hexes(page)).toEqual(made)
    })

    test('Pro opens the scene in a sandbox, and a change repaints it without asking again', async ({ page }) => {
      const asked = await setup(page, { as: 'pro' })
      const dialog = await openPreview(page)
      await pickSample(dialog)
      const frame = dialog.locator('iframe.psc-frame')
      await expect(frame).toHaveAttribute('sandbox', 'allow-scripts')
      const body = page.frameLocator('iframe.psc-frame').locator('body')
      await expect(body).toHaveAttribute('data-painted', /^(#[0-9a-f]{6},){4}#[0-9a-f]{6}$/i)
      await expect(dialog.getByRole('link', { name: 'See plans' })).toHaveCount(0)
      const before = await body.getAttribute('data-theme')
      await dialog.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: before === 'dark' ? 'Light' : 'Dark' }).click()
      await expect(body).toHaveAttribute('data-theme', before === 'dark' ? 'light' : 'dark')
      expect(asked).toHaveLength(1)
      const fit = await frame.evaluate((el) => {
        const stage = el.closest('.tp-stage')
        return { spill: stage.scrollHeight - stage.clientHeight, short: stage.clientHeight - el.getBoundingClientRect().height }
      })
      expect(fit.spill, 'the frame scrolls, not the stage around it').toBeLessThanOrEqual(1)
      expect(Math.abs(fit.short), 'the frame fills the stage').toBeLessThanOrEqual(2)
      expect(asked[0]).toMatch(/^Bearer /)
      await expect(dialog.getByRole('tab', { name: /Pro$/ })).toHaveCount(0)
    })
  })
}

test('a failed load offers Try again to a Pro account, never an upgrade', async ({ page }) => {
  await setup(page, { as: 'pro', answers: [503, 200] })
  const dialog = await openPreview(page)
  await pickSample(dialog)
  await expect(dialog.getByRole('alert')).toContainText('Couldn’t load this scene')
  await expect(dialog.getByRole('link', { name: 'See plans' })).toHaveCount(0)
  const again = dialog.getByRole('button', { name: 'Try again' })
  const look = await again.evaluate((el) => { const c = getComputedStyle(el); return { fill: c.backgroundColor, h: el.getBoundingClientRect().height } })
  expect(look.fill, 'drawn as a filled button').not.toBe('rgba(0, 0, 0, 0)')
  expect(look.h).toBeGreaterThanOrEqual(44)
  await again.click()
  await expect(page.frameLocator('iframe.psc-frame').locator('body')).toHaveAttribute('data-painted', /#/)
})

test('while the plan is loading the scene is neither locked nor open', async ({ page }) => {
  await setup(page, { as: 'pro', slowReads: [{ path: 'users/test-uid-pro', hold: true }] })
  const dialog = await openPreview(page)
  await pickSample(dialog)
  await expect(dialog.locator('.psc[data-state="wait"]')).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'See plans' })).toHaveCount(0)
  await expect(dialog.getByRole('tab', { name: /Pro$/ })).toHaveCount(0)
  await page.evaluate(() => window.__UIL4B_TEST_HOLD__.release())
  await expect(page.frameLocator('iframe.psc-frame').locator('body')).toHaveAttribute('data-painted', /#/)
})

test('when the plan cannot be read, the server decides: a payer still gets the scene', async ({ page }) => {
  await setup(page, { as: 'pro', deny: [{ path: 'users/test-uid-pro', ops: ['watch'] }] })
  const dialog = await openPreview(page)
  await pickSample(dialog)
  await expect(page.frameLocator('iframe.psc-frame').locator('body')).toHaveAttribute('data-painted', /#/)
  await expect(dialog.getByRole('link', { name: 'See plans' })).toHaveCount(0)
})

test('when the plan cannot be read and the server says no, the scene is locked', async ({ page }) => {
  await setup(page, { as: 'free', answers: [403], deny: [{ path: 'users/test-uid-free', ops: ['watch'] }] })
  const dialog = await openPreview(page)
  await pickSample(dialog)
  await expect(dialog.getByRole('link', { name: 'See plans' })).toBeVisible()
  await expect(dialog.locator('iframe')).toHaveCount(0)
})

test('signing out with a Pro scene open takes the scene away', async ({ page }) => {
  await setup(page, { as: 'pro' })
  const dialog = await openPreview(page)
  await pickSample(dialog)
  await expect(page.frameLocator('iframe.psc-frame').locator('body')).toHaveAttribute('data-painted', /#/)
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
  await expect(page.locator('iframe.psc-frame')).toHaveCount(0)
  await expect(dialog.getByRole('link', { name: 'See plans' })).toBeVisible()
})

test('Escape inside the scene closes the preview, and the same message from elsewhere does not', async ({ page }) => {
  await setup(page, { as: 'pro' })
  const dialog = await openPreview(page)
  await pickSample(dialog)
  const body = page.frameLocator('iframe.psc-frame').locator('body')
  await expect(body).toHaveAttribute('data-painted', /#/)
  await page.evaluate(() => new Promise((done) => {
    window.addEventListener('message', () => setTimeout(done, 100), { once: true })
    window.postMessage({ source: 'uil4b-preview', type: 'escape' }, '*')
  }))
  await expect(dialog).toBeVisible()
  await body.click()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

for (const [width, height] of [[844, 340], [667, 325], [568, 320]]) {
  test(`See plans is whole on a phone on its side, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await setup(page, { as: 'free' })
    const dialog = await openPreview(page)
    await pickSample(dialog)
    const cut = await dialog.getByRole('link', { name: 'See plans' }).evaluate((el) => {
      const b = el.getBoundingClientRect()
      const c = el.closest('.psc').getBoundingClientRect()
      const k = el.closest('.psc-card').getBoundingClientRect()
      return Math.max(b.bottom - c.bottom, b.bottom - k.bottom, b.bottom - innerHeight, c.top - k.top)
    })
    expect(cut).toBeLessThanOrEqual(0)
  })
}

test('a scene with one light has no Light and Dark switch, and a short palette still sends five colours', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vs-current-design', JSON.stringify({ palette: { base: '#C2410C', harmony: 'auto', extraColors: [], activeIdx: 0, colors: ['#C2410C', '#0F766E'], baseColors: ['#C2410C', '#0F766E'], globalAdjust: { h: 0, s: 0, b: 0, temp: 0 }, locked: [] } })))
  await setup(page, { as: 'pro', row: { oneTheme: true } })
  const dialog = await openPreview(page)
  await expect(dialog.getByRole('group', { name: 'Preview theme' })).toHaveCount(1)
  await pickSample(dialog)
  await expect(page.frameLocator('iframe.psc-frame').locator('body')).toHaveAttribute('data-painted', /^#C2410C,#0F766E,#[0-9a-f]{6},#[0-9a-f]{6},#[0-9a-f]{6}$/i)
  await expect(dialog.getByRole('group', { name: 'Preview theme' })).toHaveCount(0)
})
