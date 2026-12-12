// The marketing bar's way in, for a visitor who is not signed in:
//
//   1. From 768px the bar ends with a quiet "Log in" link and a "Start free" button, on the bar's
//      one row, after the search pill; no control's text wraps and the bar never scrolls sideways
//      (768, 1440, 1920).
//   2. "Log in" opens the sign-in dialog ("Log in to UI L4B"); "Start free" opens it on the
//      sign-up form ("Create your free account").
//   3. "Start free" is the site's filled pill, the bar's ink as its ground, never blue.
//   4. Under 768px the two leave the bar and sit in the menu, and work from there.
//   5. Signed in (on /tools, which keeps the marketing bar), neither is drawn, in the bar or the menu.
//
// MUTATIONS (each seen red, then restored):
//   - SpectrumNav.jsx: drop the signed-out actions  -> 1, 2, 3 and 4 go red (fails on main).
//   - SpectrumNav.jsx: show them signed in too  -> 5 goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

async function at(browser, width, { who, url = '/' } = {}) {
  const ctx = await browser.newContext(width < 768
    ? { viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA }
    : { viewport: { width, height: 900 } })
  await ctx.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
  const page = await ctx.newPage()
  watch(page, `home visitor at ${width}px`)
  if (who) await signIn(page, who)
  await go(page, url)
  await expect(page.locator('nav.spnav')).toBeVisible()
  return { ctx, page }
}

const bar = (page) => page.locator('nav.spnav')
const login = (scope) => scope.getByRole('button', { name: 'Log in', exact: true })
const start = (scope) => scope.getByRole('button', { name: 'Start free', exact: true })
const dialogTitled = (page, name) => page.getByRole('dialog').filter({ has: page.getByRole('heading', { name, exact: true }) })

for (const width of [768, 1440, 1920]) {
  test(`at ${width}px a signed-out visitor sees Log in and Start free at the end of the bar`, async ({ browser }) => {
    const { ctx, page } = await at(browser, width)
    await expect(login(bar(page))).toBeVisible()
    await expect(start(bar(page))).toBeVisible()
    const m = await page.evaluate(() => {
      const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height } }
      const nav = document.querySelector('nav.spnav')
      const btn = (name) => [...nav.querySelectorAll('button')].find((b) => b.textContent.trim() === name)
      const s = btn('Start free')
      return {
        login: box(btn('Log in')), start: box(s), search: box(nav.querySelector('.spnav-search')),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        // Every control in the bar keeps its text on one line.
        wrapped: [...nav.querySelectorAll('.spnav-bar a, .spnav-bar button')]
          .filter((el) => el.getClientRects().length && el.textContent.trim())
          // A text node that breaks over two lines draws two boxes. Measured per text node, so an
          // icon or key hint beside the words does not count.
          .filter((el) => {
            const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
            for (let n = walk.nextNode(); n; n = walk.nextNode()) {
              if (!n.textContent.trim() || n.parentElement.closest('.sr-only')) continue
              const rg = document.createRange(); rg.selectNodeContents(n)
              if ([...rg.getClientRects()].filter((r) => r.width > 0).length > 1) return true
            }
            return false
          })
          .map((el) => el.textContent.trim()),
        startBg: getComputedStyle(s).backgroundColor, ink: getComputedStyle(nav.querySelector('.spnav-icon')).color,
        startFg: getComputedStyle(s).color,
      }
    })
    expect(m.overflow, 'the page scrolls sideways').toBeLessThanOrEqual(0)
    expect(m.wrapped, 'controls whose text wraps').toEqual([])
    // One row: the three share a centre line, in the order search, Log in, Start free.
    const mid = (b) => (b.t + b.b) / 2
    expect(Math.abs(mid(m.login) - mid(m.search))).toBeLessThanOrEqual(2)
    expect(Math.abs(mid(m.start) - mid(m.search))).toBeLessThanOrEqual(2)
    expect(m.login.l).toBeGreaterThanOrEqual(m.search.r)
    expect(m.start.l).toBeGreaterThanOrEqual(m.login.r)
    expect(m.start.h).toBeGreaterThanOrEqual(40)
    // The page's own filled pill (the bar's ink as the ground, as the footer's call to action), never blue.
    expect(m.startBg).toBe(m.ink)
    const [r, g, b] = m.startBg.match(/\d+(\.\d+)?/g).map(Number)
    expect(b - Math.max(r, g), `Start free is blue: ${m.startBg}`).toBeLessThan(30)
    await ctx.close()
  })
}

test('at 1440px Log in opens the sign-in dialog and Start free opens it on sign-up', async ({ browser }) => {
  const { ctx, page } = await at(browser, 1440)
  await login(bar(page)).click()
  await expect(dialogTitled(page, 'Log in to UI L4B')).toBeVisible()
  // The dialog is in the DOM a moment before useModalDialog's effect binds its Escape listener and
  // moves focus in; Escape sent in that gap is lost. Focus on the landing control is the signal it is live.
  await expect(dialogTitled(page, 'Log in to UI L4B').locator('.auth-google-btn')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await start(bar(page)).click()
  await expect(dialogTitled(page, 'Create your free account')).toBeVisible()
  await ctx.close()
})

test('at 390px the two sit in the menu, not the bar, and work from there', async ({ browser }) => {
  const { ctx, page } = await at(browser, 390)
  await expect(login(bar(page))).toBeHidden()
  await expect(start(bar(page))).toBeHidden()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: 'Open menu' }).click()
  const menu = page.locator('#spnav-menu')
  await expect(login(menu)).toBeVisible()
  await expect(start(menu)).toBeVisible()
  for (const b of [login(menu), start(menu)]) {
    const box = await b.boundingBox()
    expect(box.height, 'a 44px touch target').toBeGreaterThanOrEqual(44)
  }
  await start(menu).click()
  await expect(dialogTitled(page, 'Create your free account')).toBeVisible()
  await expect(menu).toHaveCount(0)
  await ctx.close()
})

for (const width of [390, 1440]) {
  test(`at ${width}px a signed-in account sees neither`, async ({ browser }) => {
    // A signed-in account on / goes to its workspace; /tools keeps the marketing bar.
    const { ctx, page } = await at(browser, width, { who: { plan: 'free' }, url: '/tools' })
    await expect(login(bar(page))).toHaveCount(0)
    await expect(start(bar(page))).toHaveCount(0)
    if (width < 768) {
      await page.getByRole('button', { name: 'Open menu' }).click()
      const menu = page.locator('#spnav-menu')
      await expect(menu).toBeVisible()
      await expect(login(menu)).toHaveCount(0)
      await expect(start(menu)).toHaveCount(0)
    }
    await ctx.close()
  })
}
