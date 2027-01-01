// A Pro preview scene in the Palette preview: locked, loading, open and failed, and the trip to /plans.
// No real scene is used: the row comes from this file and the page from tests/fixtures/pro-scene.
//
// Seen to fail (make each break, watch the named test fail, restore):
//   1  in useProScene.js drop `planKnown === true && (isPro ...)` from `allowed`: "a free account" fails (it asks the server)
//   2  in ProScene.jsx add allow-same-origin to the sandbox: "Pro opens the scene" fails
//   3  in useProScene.js return 'locked' for a failed load: "a failed load" fails
//   4  in ProScene.jsx drop `useEffect(send, [message])`: "Pro opens the scene" fails at the theme change
//   6  in ProScene.jsx drop `!noPiece` from `piece`: "without the piece" fails
//   7  in ProScene.jsx paint the row's ground with `deep` always: "the row's small picture" fails
//   8  in ProScene.jsx leave `calm` out of the frame's message: "the scene is told" fails
//   5  in pro-scene.css drop `max-width:none` from .psc-still: "a free account" fails (the still stops short)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { clickPaletteAction } from './palette-helpers.js'
import { contrastRatio } from '../../src/utils/colors.js'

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

// The offer with its piece: the page that draws it is public, and the price comes from the price service.
const PIECE = { piece: '/scene-stills/sample-piece.html', title: 'Want better sample pages?', line: 'Get them all with Pro, in your colours.' }
const PRICES = { monthly: { usd: 9 }, yearly: { usd: 48 }, currencyAvailability: { monthly: { usd: true }, yearly: { usd: true } }, source: { monthly: 'live', yearly: 'live' } }
async function setupPiece(page, { piece = 200, prices = true, as = 'free', mockups, broken = false } = {}) {
  await setup(page, { as, row: mockups ? { ...PIECE, mockups } : PIECE })
  const cannotDraw = "<!doctype html><script>addEventListener('message', () => parent.postMessage({ source: 'uil4b-piece', type: 'failed' }, '*'))</script>"
  await page.route('**/scene-stills/sample-piece.html', (r) => r.fulfill(broken ? { contentType: 'text/html', body: cannotDraw } : piece === 200 ? { contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(FIX, 'sample-piece.html'), 'utf8') } : { status: piece, body: 'no' }))
  await page.route('**/api/get-prices*', (r) => (prices ? r.fulfill({ json: PRICES }) : r.fulfill({ status: 503, json: {} })))
  await page.reload()
  const dialog = await openPreview(page)
  await pickSample(dialog)
  return dialog
}

for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [390, 664], [360, 640], [320, 568], [844, 340], [667, 325], [568, 320]]) {
  test(`the offer and its piece are whole at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const dialog = await setupPiece(page)
    const offer = dialog.locator('.psc-offer')
    await expect(page.frameLocator('.psc-piece iframe').locator('body')).toHaveAttribute('data-painted', /^(#[0-9a-f]{6},){4}#[0-9a-f]{6}$/i)
    await expect(offer.locator('.psc-piece')).toHaveAttribute('data-drawn', 'true')
    await expect(offer.getByRole('link', { name: 'Start 7-day free trial' })).toHaveAttribute('href', '/plans')
    await expect(dialog.locator('.psc-still')).toHaveJSProperty('complete', true)
    const out = await offer.evaluate((el) => {
      const cover = el.closest('.psc').getBoundingClientRect()
      const card = el.getBoundingClientRect()
      const words = el.querySelector('.psc-words')
      const piece = el.querySelector('.psc-piece').getBoundingClientRect()
      const spill = Math.max(...[...el.querySelectorAll('h3, p, a, button')].map((n) => { const r = n.getBoundingClientRect(); return Math.max(r.bottom - card.bottom, r.right - card.right, card.top - r.top, card.left - r.left) }))
      const still = el.closest('.psc').querySelector('.psc-still')
      const paint = document.createElement('canvas').getContext('2d')
      paint.drawImage(still, 0, 0, 1, 1)
      const ground = '#' + [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')
      return { ground, off: Math.abs((card.top + card.bottom) - (cover.top + cover.bottom)) / 2, spill, outside: Math.max(card.bottom - cover.bottom, cover.top - card.top, card.right - cover.right), scrolls: Math.max(...[words, el.querySelector('.psc-say')].map((n) => n.scrollHeight - n.clientHeight)), area: Math.min(piece.width, piece.height) }
    })
    expect(out.spill, 'every word and button is inside the card').toBeLessThanOrEqual(0)
    expect(out.outside, 'the card is inside the stage').toBeLessThanOrEqual(0)
    expect(out.off, 'the card is in the middle of the stage').toBeLessThanOrEqual(1)
    expect(out.ground, 'the blurred still is in the colours of the palette').toBe((await offer.locator('.psc-chips i').first().evaluate((el) => '#' + getComputedStyle(el).backgroundColor.match(/\d+/g).slice(0, 3).map((v) => Number(v).toString(16).padStart(2, '0')).join(''))))
    expect(out.scrolls, 'nothing to scroll, so no fade').toBe(0)
    expect(out.area, 'the piece is big enough to read').toBeGreaterThanOrEqual(width >= 360 && width < 768 && height >= 660 ? 220 : 110)
    await expect(offer.getByRole('heading', { name: PIECE.title })).toBeVisible()
    // The open row is whole in the scene list, not cut by its edge.
    const cut = await dialog.locator('.ps-list').evaluateAll((lists) => lists.filter((el) => el.checkVisibility()).map((el) => {
      const row = el.querySelector('[aria-selected="true"]').getBoundingClientRect()
      let box = el
      while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
      return Math.round(row.bottom - (box || document.documentElement).getBoundingClientRect().bottom)
    }))
    for (const px of cut) expect(px, 'the open row is not cut off').toBeLessThanOrEqual(0)
  })
}

// New Zealand has the longest price, and the wider letters stand in for a typeface that has not loaded.
for (const [width, height] of [[844, 340], [667, 325], [568, 320], [700, 400], [320, 568]]) {
  test(`the longest price keeps every button inside the card at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const offer = (await setupPiece(page)).locator('.psc-offer')
    await expect(offer.locator('.psc-piece')).toHaveAttribute('data-drawn', 'true')
    await offer.locator('.psc-terms').evaluate((el) => {
      el.firstElementChild.textContent = 'NZ$10.50 a month, billed yearly at NZ$126.'
      el.style.letterSpacing = '.03em'
    })
    const card = await offer.boundingBox()
    for (const c of ['.psc-terms', '.psc-btn', '.psc-no']) {
      const b = await offer.locator(c).boundingBox()
      expect(b.y + b.height, `${c} is inside the card`).toBeLessThanOrEqual(card.y + card.height)
      expect(b.x + b.width, `${c} is inside the card`).toBeLessThanOrEqual(card.x + card.width)
      if (c !== '.psc-terms') expect(b.height, `${c} is big enough to press`).toBeGreaterThanOrEqual(44)
    }
    expect(await offer.locator('.psc-words').evaluate((el) => el.scrollHeight - el.clientHeight), 'nothing to scroll').toBe(0)
  })
}

for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 664], [320, 568], [667, 325], [568, 320]]) {
  test(`with text at 200% every word and button of the offer can be reached at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const dialog = await setupPiece(page)
    await expect(dialog.locator('.psc-piece')).toHaveAttribute('data-drawn', 'true')
    await dialog.locator('.psc-words').evaluate((el) => {
      for (const n of el.querySelectorAll('h3, p, a, button, .psc-terms')) { n.style.fontSize = `${parseFloat(getComputedStyle(n).fontSize) * 2}px`; n.style.lineHeight = '1.25' }
    })
    const card = dialog.locator('.psc-offer')
    if (height >= 768) {
      const [c, no, piece] = await Promise.all([card, card.locator('.psc-no'), card.locator('.psc-piece')].map((l) => l.boundingBox()))
      if (width !== 1024) expect(piece.height, 'the piece is still a picture').toBeGreaterThanOrEqual(220)
      expect(await card.locator('.psc-say').evaluate((el) => el.scrollHeight - el.clientHeight), 'no word is hidden').toBe(0)
      expect(no.y + no.height, 'Not now is in view without a scroll').toBeLessThanOrEqual(c.y + c.height)
    }
    const wide = await card.locator('.psc-words').evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(wide, 'nothing runs off the side').toBeLessThanOrEqual(0)
    if (width >= 1440) expect((await card.boundingBox()).width, 'the card widens for large text').toBeGreaterThan(700)
    // Nothing sits on top of the line above it.
    const gaps = await card.locator('.psc-words').evaluate((el) => {
      const say = el.querySelector('.psc-say')
      const under = (list) => { const kids = list.filter((n) => n.getClientRects().length); return kids.slice(1).map((n, i) => { const r = document.createRange(); r.selectNodeContents(kids[i]); return Math.round(n.getBoundingClientRect().top - r.getBoundingClientRect().bottom) }) }
      const rest = [...el.children].slice(1)
      // On a phone held sideways the two buttons may share a row, so only one of them is under the price.
      const [go, no] = ['.psc-btn', '.psc-no'].map((s) => el.querySelector(s).getBoundingClientRect())
      const column = no.top < go.bottom && no.left >= go.right ? rest.slice(0, -1) : rest
      return [...under([...say.children]), ...under(column), Math.round(rest[0].getBoundingClientRect().top - say.getBoundingClientRect().bottom)]
    })
    expect(Math.min(...gaps), 'gaps between the lines').toBeGreaterThanOrEqual(0)
    const cut = await card.locator('.psc-words').evaluate((el) => { el.scrollTop = 0; return el.getBoundingClientRect().top - el.querySelector('h3').getBoundingClientRect().top })
    expect(cut, 'the heading can be scrolled back to').toBeLessThanOrEqual(0)
    for (const sel of ['.psc-terms', '.psc-no']) {
      await card.locator(sel).evaluate((el) => { const w = el.closest('.psc-words'); w.scrollTop = w.scrollHeight })
      const [c, b] = [await card.boundingBox(), await card.locator(sel).boundingBox()]
      expect(b.y + b.height, sel).toBeLessThanOrEqual(c.y + c.height)
    }
  })
}

for (const [width, height] of [[1440, 900], [390, 664]]) {
  test(`the trial button opens a Plans page that names the mockups, with Yearly chosen, at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const dialog = await setupPiece(page, { mockups: 7 })
    await dialog.locator('.psc-btn').click()
    await expect(page).toHaveURL(/\/plans$/)
    if (width < 768) await page.getByRole('button', { name: /^Show all \d+ Pro features$/ }).first().click()
    const row = page.getByText('Seven mockups in your colours, inside the Palette preview.').locator('visible=true')
    await expect(row).toHaveCount(1)
    await expect(page.getByText('Premium mockups', { exact: true }).locator('visible=true')).toHaveCount(1)
    await expect(page.getByRole('radio', { name: /Yearly/ }).or(page.getByRole('button', { name: /Yearly/, pressed: true })).first()).toBeVisible()
  })
}

test('pressing the open row while it is half hidden brings all of it into view', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  const dialog = await setupPiece(page)
  const row = dialog.locator('.ps-list [aria-selected="true"]')
  const hidden = () => row.evaluate((el) => {
    let box = el.parentElement
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
    return Math.round(el.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom)
  })
  await row.evaluate((el) => {
    let box = el.parentElement
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
    box.scrollTop -= 40
  })
  expect(await hidden()).toBeGreaterThan(20)
  const at = await row.boundingBox()
  await page.mouse.click(at.x + at.width / 2, at.y + 10)
  await expect.poll(hidden).toBeLessThanOrEqual(0)
})

test('a Pro row says Pro and shows a lock without Pro, and a free row does neither', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await setup(page, {})
  const dialog = await openPreview(page)
  const mine = dialog.getByRole('tab', { name: /Sample scene/ })
  const tag = mine.locator('.ps-tab-pro')
  await expect(tag).toHaveText('Pro')
  await expect(tag.locator('svg')).toBeVisible()
  await expect(dialog.getByRole('tab').first().locator('.ps-tab-pro')).toHaveCount(0)
})

test('Not now goes back to the free scene, and the keyboard stays in the preview', async ({ page }) => {
  const dialog = await setupPiece(page)
  await dialog.getByRole('button', { name: 'Not now' }).press('Enter')
  await expect(dialog.locator('.psc')).toHaveCount(0)
  await expect(dialog.getByRole('tab', { selected: true })).not.toHaveAccessibleName(/Sample scene/)
  await expect(dialog.getByRole('tab', { selected: true })).toBeFocused()
})

for (const [width, height] of [[1440, 900], [390, 664]]) {
  test(`Escape on the offer is Not now, and the next one closes the preview, at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const dialog = await setupPiece(page)
    await dialog.locator('.psc-btn').focus()
    await page.keyboard.press('Escape')
    await expect(dialog.locator('.psc')).toHaveCount(0)
    await expect(width < 768 ? dialog.locator('.ps-pick') : dialog.getByRole('tab', { selected: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  })
}

for (const [width, height] of [[1440, 900], [390, 664], [320, 568]]) {
  test(`the monthly figure, the yearly total and the trial sit just above the trial button at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const offer = (await setupPiece(page)).locator('.psc-offer')
    await expect(offer.locator('.psc-terms')).toHaveText('US$4 a month, billed yearly at US$48. 7 days free, cancel any time.')
    const [go, terms] = await Promise.all(['.psc-btn', '.psc-terms'].map((c) => offer.locator(c).boundingBox()))
    const gap = go.y - terms.y - terms.height
    expect(gap, 'the price is above its button').toBeGreaterThanOrEqual(0)
    expect(gap, 'and close to it').toBeLessThanOrEqual(32)
  })
}

test('the offer has one focus mark, and its outline stops turning', async ({ page }) => {
  const offer = (await setupPiece(page)).locator('.psc-offer')
  await offer.locator('.psc-btn').focus()
  await page.keyboard.press('Tab')
  await expect(offer.locator('.psc-no')).toBeFocused()
  const mark = () => offer.evaluate((el) => {
    const no = el.querySelector('.psc-no')
    return { outline: getComputedStyle(no).outlineStyle, ring: getComputedStyle(no, '::before').display, turns: getComputedStyle(el).animationIterationCount }
  })
  await expect.poll(mark).toEqual({ outline: 'solid', ring: 'none', turns: '1' })
})

test('a piece that never comes leaves its place filled, and no button moves', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  const offer = (await setupPiece(page)).locator('.psc-offer')
  await expect(offer.locator('.psc-piece')).toHaveAttribute('data-drawn', 'true')
  const there = await offer.locator('.psc-no').boundingBox()
  const gone = (await setupPiece(page, { piece: 404 })).locator('.psc-offer')
  await expect(gone.locator('.psc-piece-palette i')).toHaveCount(5)
  const now = await gone.locator('.psc-no').boundingBox()
  expect(Math.abs(now.y - there.y)).toBeLessThanOrEqual(1)
})

test('without the piece the offer still stands, and without a price it promises no trial', async ({ page }) => {
  const dialog = await setupPiece(page, { piece: 404, prices: false })
  const offer = dialog.locator('.psc-offer')
  await expect(offer.getByRole('heading', { name: PIECE.title })).toBeVisible()
  await expect(offer.locator('.psc-piece iframe')).toHaveCount(0)
  await expect(offer.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/plans')
  await expect(offer).not.toContainText(/trial|\$/)
})

test('a scene with one light has no Light and Dark switch, and a short palette still sends five colours', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vs-current-design', JSON.stringify({ palette: { base: '#C2410C', harmony: 'auto', extraColors: [], activeIdx: 0, colors: ['#C2410C', '#0F766E'], baseColors: ['#C2410C', '#0F766E'], globalAdjust: { h: 0, s: 0, b: 0, temp: 0 }, locked: [] } })))
  await setup(page, { as: 'pro', row: { oneTheme: true } })
  const dialog = await openPreview(page)
  await expect(dialog.getByRole('group', { name: 'Preview theme' })).toHaveCount(1)
  await pickSample(dialog)
  await expect(page.frameLocator('iframe.psc-frame').locator('body')).toHaveAttribute('data-painted', /^#C2410C,#0F766E,#[0-9a-f]{6},#[0-9a-f]{6},#[0-9a-f]{6}$/i)
  await expect(dialog.getByRole('group', { name: 'Preview theme' })).toHaveCount(0)
})

for (const [size, width, height] of [SIZES[0], SIZES[2]]) {
  for (const theme of ['light', 'dark']) {
    test(`a scene's row answers a press on a ${size} in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await setup(page, {})
      const dialog = await openPreview(page)
      await page.evaluate((t) => { document.documentElement.dataset.theme = t }, theme)
      const mine = dialog.getByRole('tab', { name: /^Sample scene/ })
      // The first press opens the row; the second is on the open row.
      for (const open of ['false', 'true']) {
        if (!(await mine.isVisible())) await dialog.locator('.ps-pick').click()
        await expect(mine).toHaveAttribute('aria-selected', open)
        const paint = () => mine.evaluate((el) => { el.getAnimations().forEach((a) => a.finish()); return getComputedStyle(el).backgroundColor })
        await page.mouse.move(1, 1)
        const rest = await paint()
        await mine.hover()
        const hover = await paint()
        await page.mouse.down()
        const pressed = await paint()
        await page.mouse.up()
        expect(pressed, 'pressed is not rest').not.toBe(rest)
        expect(pressed, 'pressed is not hover').not.toBe(hover)
      }
    })
  }
}

for (const [name, palette] of [['near blacks', ['#1B1426', '#2D2140', '#40304F', '#0E0A14', '#050308']], ['pastels', ['#F7C6D0', '#CFE8E0', '#FBE7B2', '#FFFFFF', '#D9D3EE']]]) {
  test(`the row's small picture keeps its shape in ${name}`, async ({ page }) => {
    await page.addInitScript((c) => localStorage.setItem('vs-current-design', JSON.stringify({ palette: { base: c[0], harmony: 'auto', extraColors: [], activeIdx: 0, colors: c, baseColors: c, globalAdjust: { h: 0, s: 0, b: 0, temp: 0 }, locked: [] } })), palette)
    await setup(page, {})
    const dialog = await openPreview(page)
    const [ground, shape, mark] = await dialog.locator('.ps-key-pro path').evaluateAll((els) => els.slice(0, 3).map((el) => el.getAttribute('fill')))
    expect(shape).toBe(palette[0])
    expect(contrastRatio(ground, shape)).toBeGreaterThanOrEqual(1.6)
    expect(contrastRatio(mark, shape)).toBeGreaterThanOrEqual(1.6)
  })
}

test("the scene is told about the app's own Reduce motion setting, and when it changes", async ({ page }) => {
  await setup(page, { as: 'pro' })
  const dialog = await openPreview(page)
  await pickSample(dialog)
  const body = page.frameLocator('iframe.psc-frame').locator('body')
  const set = (v) => page.evaluate((x) => document.documentElement.setAttribute('data-reduced-motion', x), v)
  await set('false')
  await expect(body).toHaveAttribute('data-calm', 'false')
  await set('true')
  await expect(body).toHaveAttribute('data-calm', 'true')
})

for (const [width, height] of [[844, 390], [430, 740]]) {
  test(`a Pro scene is as wide as a ${width}x${height} phone`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await setup(page, { as: 'pro' })
    const dialog = await openPreview(page)
    await pickSample(dialog)
    const frame = dialog.locator('iframe.psc-frame')
    await expect(frame).toBeVisible()
    expect((await frame.boundingBox()).width).toBeGreaterThanOrEqual(width - 1)
  })
}

for (const [width, height] of [[390, 600], [320, 568]]) {
  test(`with text at 200% the price and Not now are in view at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const dialog = await setupPiece(page)
    await expect(dialog.locator('.psc-piece')).toHaveAttribute('data-drawn', 'true')
    await dialog.locator('.psc-words').evaluate((el) => {
      for (const n of el.querySelectorAll('h3, p, a, button, .psc-terms')) { n.style.fontSize = `${parseFloat(getComputedStyle(n).fontSize) * 2}px`; n.style.lineHeight = '1.25' }
    })
    const card = await dialog.locator('.psc-offer').boundingBox()
    for (const sel of ['.psc-terms', '.psc-no']) {
      const box = await dialog.locator(sel).boundingBox()
      expect(box.y + box.height, sel).toBeLessThanOrEqual(card.y + card.height)
    }
  })
}

for (const [width, height] of [[360, 640], [360, 800]]) {
  test(`turning a ${width}x${height} phone with a Pro scene open leaves nothing over or under it`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await setup(page, { as: 'pro' })
    const dialog = await openPreview(page)
    await pickSample(dialog)
    await expect(dialog.locator('iframe.psc-frame')).toBeVisible()
    await page.setViewportSize({ width: height, height: width })
    await expect(dialog.locator('.tp-more')).toHaveCount(0)
    await expect.poll(() => dialog.locator('.tp-stage').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
    const [frame, stage] = await Promise.all(['iframe.psc-frame', '.tp-stage'].map((s) => dialog.locator(s).boundingBox()))
    expect(Math.abs(frame.height - stage.height)).toBeLessThanOrEqual(1)
  })
}

test('a browser that cannot draw the piece shows the palette in its place at once', async ({ page }) => {
  const dialog = await setupPiece(page, { broken: true })
  await expect(dialog.locator('.psc-piece-palette i')).toHaveCount(5)
  await expect(dialog.locator('.psc-offer .psc-no')).toBeVisible()
})
