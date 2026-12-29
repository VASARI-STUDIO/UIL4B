// THE PALETTE PAGE'S "NEAREST" TAB FOR ONE COLOUR.
//
// A colour's "..." menu has a Nearest row that opens the edit panel on its Nearest
// tab: the closest entry of five colour systems (Tailwind v4, CSS, Material 2,
// Munsell, ISCC-NBS). The colour data is five hashed JSON files
// (/assets/<system>-<hash>.json, from src/data/nearest/<system>.json) that only a Pro
// person's panel fetches.
//
// What this pins:
//   1. Pro: five matches fill, closest first; pressing one copies that system's code;
//      Escape closes the panel and returns focus to that colour's "...".
//   2. Free: one line and a link to /plans. No real match anywhere in the DOM and no
//      request for any of the five files.
//   3. Offline: with every file refused there is one message and one "Try again"; with
//      two refused, each failed one is its own "Try again" and fills only itself.
//   4. At 390 on a touch screen it fits and everything to press is 44px or more.
//
// The first colour is #6495ED on purpose: it IS the CSS colour "cornflowerblue", so
// its match is known by hand, not worked out by the engine.
//
// MUTATIONS (what to break to see each go red), in src/components/palette/board/BoardDock.jsx:
//   1. drop the onClick of a match button (copy).
//   2. `useNearestMatches(hex, isPro && planKnown)` -> `(hex, planKnown)` (a Free person requests the files).
//   3. in nearestLoader.js stop deleting a failed promise from the cache, or make `retry` start every id.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { colourMenu, editPanel, editTab } from './palette-helpers.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

// Swatch 1 is cornflowerblue exactly. The rest are ordinary palette colours.
const BOARD = '/create/palette?c=6495ED,14224A,F2C14E,2563EB,C0392B'
const SYSTEMS = ['tailwind', 'css', 'material', 'munsell', 'iscc-nbs']

// A colour-system file as the build emits it: /assets/<id>-<8 hash characters>.json.
// The fixed hash length keeps material-symbols-<hash>.js, a different file, out.
const CHUNK = /\/assets\/(tailwind|css|material|munsell|iscc-nbs)-[\w-]{8}\.json$/

/** A visitor at an exact width: touch metrics on a phone, a mouse above it. */
async function at(browser, width, { plan, height } = {}) {
  const ctx = await browser.newContext(width < 700
    ? { viewport: { width, height: height ?? 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA }
    : { viewport: { width, height: height ?? 900 } })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  const page = await ctx.newPage()
  watch(page, `${plan || 'signed-out'} palette visitor at ${width}px`)
  // Every request for a colour-system file, whether or not it was answered.
  const chunks = []
  page.on('request', (req) => { if (CHUNK.test(new URL(req.url()).pathname)) chunks.push(new URL(req.url()).pathname) })
  if (plan) await signIn(page, { plan })
  await go(page, BOARD)
  await expect(page.locator('.pal-col')).toHaveCount(5)
  return { ctx, page, chunks }
}

const panelOf = (page) => editPanel(page)
const matches = (panel) => panel.locator('.pal-near button[title]')
const failed = (panel) => panel.getByRole('button', { name: /^Couldn’t load / })

/** Open colour `i`'s "..." (keyboard, or a tap on a phone) and choose Nearest. */
async function openPanel(page, i = 0, touch = false) {
  const more = page.locator('.pal-col').nth(i).locator('[data-pal="more"]')
  if (touch) await more.tap()
  else { await more.focus(); await page.keyboard.press('Enter') }
  const row = colourMenu(page).getByRole('menuitem', { name: /^Nearest/ })
  await expect(row).toBeVisible()
  if (touch) await row.tap()
  else await row.click()
  await expect(editTab(page, 'Nearest')).toHaveAttribute('aria-pressed', 'true')
  return panelOf(page)
}

const sizeOf = (locator) => locator.evaluate((el) => {
  const r = el.getBoundingClientRect()
  return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }
})

test.describe('Pro: nearest named colours', () => {
  test('five matches fill, closest first; one copies its code; Escape returns focus to "..."', async ({ browser }) => {
    const { ctx, page, chunks } = await at(browser, 1440, { plan: 'pro' })
    await page.locator('.pal-col').first().locator('[data-pal="more"]').click()
    await expect(colourMenu(page).getByRole('menuitem', { name: /^Nearest/ }), 'no Pro mark for a Pro person').not.toContainText('Pro')
    await page.keyboard.press('Escape')

    const panel = await openPanel(page, 0)
    await expect(panel.getByRole('group', { name: 'Nearest named colours for #6495ED' })).toBeVisible()
    await expect(matches(panel)).toHaveCount(5)
    await expect(failed(panel)).toHaveCount(0)
    // An exact match comes first, and says so.
    const css = panel.getByRole('button', { name: 'CSS: cornflowerblue, very close, difference 0.0. Copy cornflowerblue' })
    await expect(css).toBeVisible()
    await expect(matches(panel).first()).toHaveAccessibleName(/difference 0\.0/)
    const gaps = (await matches(panel).evaluateAll((els) => els.map((el) => Number(/difference ([\d.]+)\./.exec(el.getAttribute('aria-label'))[1]))))
    expect(gaps, 'closest first').toEqual([...gaps].sort((a, b) => a - b))
    // Positive control for the Free test's "no request": a Pro panel asks for each file once.
    expect([...new Set(chunks.map(systemOf))].sort()).toEqual([...SYSTEMS].sort())

    await css.click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('cornflowerblue')

    // The physical-swatch caveat is one press away.
    await panel.getByRole('button', { name: 'How this works' }).click()
    const how = page.getByRole('dialog', { name: 'How this works' })
    await expect(how).toContainText('check a physical swatch before you buy or specify')
    await page.keyboard.press('Escape')
    await expect(how).toHaveCount(0)
    await expect(panel, 'Escape closed only the note').toBeVisible()

    await css.focus()
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(page.locator('.pal-col').first().locator('[data-pal="more"]')).toBeFocused()
    await ctx.close()
  })

  test('the panel follows the colour it was opened for, and Done closes it', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440, { plan: 'pro' })
    const panel = await openPanel(page, 4)
    await expect(panel.getByRole('group', { name: 'Nearest named colours for #C0392B' })).toBeVisible()
    await expect(matches(panel)).toHaveCount(5)
    await panel.getByRole('button', { name: 'Done, back to all colours' }).click()
    await expect(panel).toHaveCount(0)
    await ctx.close()
  })
})

test.describe('Free: one line and the way to Pro', () => {
  for (const plan of ['free', undefined]) {
    test(`${plan || 'signed out'}: no match in the page, no colour-system file asked for, and the link goes to /plans`, async ({ browser }) => {
      const { ctx, page, chunks } = await at(browser, 1440, { plan })
      await page.locator('.pal-col').first().locator('[data-pal="more"]').click()
      await expect(colourMenu(page).getByRole('menuitem', { name: /^Nearest/ })).toContainText('Pro')
      await page.keyboard.press('Escape')
      const panel = await openPanel(page, 0)
      await expect(panel.locator('.pal-lockline')).toContainText('With Pro, match #6495ED')
      await expect(panel.locator('.pal-near')).toHaveCount(0)
      expect((await panel.innerText()).toLowerCase()).not.toContain('cornflowerblue')
      // Give a stray request time to start, then check none did.
      await page.waitForLoadState('networkidle').catch(() => {})
      expect(chunks, 'a Free person asked for colour-system data').toEqual([])
      const wall = panel.getByRole('link', { name: 'See what Pro adds' })
      await wall.click()
      await expect(page).toHaveURL(/\/plans(\?|#|$)/)
      expect(chunks).toEqual([])
      await ctx.close()
    })
  }
})

// A person with no connection: the browser reports offline AND the files fail.
// The loader uses fetch(), so a failure here is a rejected fetch. It never
// reaches vite:preloadError, so the page is not reloaded under the person. The
// tests prove that with a window marker that only survives while the page stays
// the same document.
const refuse = async (ctx) => {
  await ctx.route(CHUNK, (route) => route.abort('internetdisconnected'))
  await ctx.setOffline(true)
}
const restore = async (ctx) => {
  await ctx.setOffline(false)
  await ctx.unroute(CHUNK)
}
// Two systems refused while the network works for the other three.
const refuseTwo = async (ctx, page) => {
  await ctx.route(/\/assets\/(munsell|iscc-nbs)-[\w-]{8}\.json$/, (route) => route.abort('internetdisconnected'))
  await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }))
}
const restoreTwo = (ctx) => ctx.unroute(/\/assets\/(munsell|iscc-nbs)-[\w-]{8}\.json$/)
const systemOf = (chunk) => chunk.split('/').pop().replace(/-[\w-]{8}\.json$/, '')

test.describe('Offline: the colour systems cannot load', () => {
  // The loader fetch()es each file and drops a failed load from its cache, so "Try
  // again" is a real request each time. The window marker only survives while the page
  // stays the same document: nothing may reload it under the person.
  test('all five failing is one message and one "Try again", which works once the connection is back', async ({ browser }) => {
    const { ctx, page, chunks } = await at(browser, 1440, { plan: 'pro' })
    await refuse(ctx)
    const panel = await openPanel(page, 0)
    await expect(panel.locator('.pal-lockline')).toContainText('The colour systems didn’t load')
    const again = panel.getByRole('button', { name: 'Try again', exact: true })
    await expect(again).toHaveCount(1)
    await expect(matches(panel)).toHaveCount(0)
    await page.evaluate(() => { window.__nmStillHere = true })

    const afterFirstFail = chunks.length
    await again.click()
    await expect.poll(() => chunks.length - afterFirstFail, { message: 'a retry while offline asks for every file again' }).toBe(5)
    await expect(again).toBeVisible()

    await restore(ctx)
    const before = chunks.length
    await again.click()
    await expect(matches(panel)).toHaveCount(5)
    await expect(panel.getByRole('button', { name: /^CSS: cornflowerblue, very close/ })).toBeVisible()
    expect(chunks.length - before).toBe(5)
    expect(await page.evaluate(() => window.__nmStillHere), 'the page was reloaded').toBe(true)
    await ctx.close()
  })

  test('two failing leaves three filled; each failed one is its own "Try again" and fills only itself', async ({ browser }) => {
    const { ctx, page, chunks } = await at(browser, 1440, { plan: 'pro' })
    await refuseTwo(ctx, page)
    const panel = await openPanel(page, 0)
    await expect(matches(panel)).toHaveCount(3)
    await expect(failed(panel)).toHaveCount(2)
    // Said once to a screen reader, naming both.
    await expect(panel.getByRole('status').filter({ hasText: 'Couldn’t load Munsell. Couldn’t load ISCC-NBS.' })).toHaveCount(1)
    await page.evaluate(() => { window.__nmStillHere = true })

    await restoreTwo(ctx)
    const before = chunks.length
    await panel.getByRole('button', { name: 'Couldn’t load Munsell. Try again' }).click()
    await expect(matches(panel)).toHaveCount(4)
    await expect(failed(panel)).toHaveCount(1)
    expect(chunks.slice(before).map(systemOf), 'it asked for Munsell and nothing else').toEqual(['munsell'])
    await failed(panel).click()
    await expect(matches(panel)).toHaveCount(5)
    expect(await page.evaluate(() => window.__nmStillHere), 'the page was reloaded').toBe(true)
    await ctx.close()
  })
})

test.describe('On a phone (390)', () => {
  const states = [
    ['Pro', 'pro', null, (panel) => matches(panel), 5],
    ['Free', 'free', null, (panel) => panel.getByRole('link', { name: 'See what Pro adds' }), 1],
    ['Offline', 'pro', refuse, (panel) => panel.getByRole('button', { name: 'Try again', exact: true }), 1],
    ['Two failed', 'pro', refuseTwo, (panel) => failed(panel), 2],
  ]
  for (const height of [664, 600]) {
    for (const [name, plan, before, press, count] of states) {
      test(`${name} at 390x${height}: it fits, and everything to press is 44px`, async ({ browser }) => {
        const { ctx, page } = await at(browser, 390, { plan, height })
        if (before) await before(ctx, page)
        const panel = await openPanel(page, 2, true)
        await expect(press(panel)).toHaveCount(count)
        const box = await panel.boundingBox()
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(390)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
        for (const target of [...await press(panel).all(), panel.getByRole('button', { name: 'Done, back to all colours' }), panel.getByRole('button', { name: 'How this works' })]) {
          await target.scrollIntoViewIfNeeded()
          await expect(target).toBeInViewport({ ratio: 1 })
          const { w, h } = await sizeOf(target)
          expect(Math.min(w, h), await target.evaluate((el) => el.getAttribute('aria-label') || el.textContent)).toBeGreaterThanOrEqual(44)
        }
        await ctx.close()
      })
    }
  }
})
