// The header's way in, on a sales page, for a visitor who is not signed in:
//
//   1. From 768px the bar ends with one outlined "Log in" pill, on the bar's one row, after the
//      search control; no control's text wraps and the bar never scrolls sideways (768, 1440, 1920).
//      There is no "Start free" button in the bar any more.
//   2. "Log in" opens the sign-in dialog ("Log in to UI L4B") directly, in one click: there is no
//      signed-out account popover between the pill and the dialog.
//   3. Under 768px Log in leaves the bar; the menu sheet offers Log in and "Create a free account",
//      and the latter opens the sign-up form ("Create your free account").
//   4. Signed in, neither is drawn, in the bar or the menu.
//
// MUTATIONS (each seen red, then restored):
//   - PillNav.jsx: put a popover back between the pill and the dialog -> 2 goes red.
//   - PillNav.jsx: show Log in signed in too  -> 4 goes red.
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
  await expect(page.locator('nav.pnav')).toBeVisible()
  return { ctx, page }
}

const bar = (page) => page.locator('nav.pnav')
const login = (scope) => scope.getByRole('button', { name: 'Log in', exact: true })
const signup = (scope) => scope.getByRole('button', { name: 'Create a free account', exact: true })
const dialogTitled = (page, name) => page.getByRole('dialog').filter({ has: page.getByRole('heading', { name, exact: true }) })

for (const width of [768, 1440, 1920]) {
  test(`at ${width}px a signed-out visitor sees Log in at the end of the bar, and no Start free`, async ({ browser }) => {
    const { ctx, page } = await at(browser, width)
    await expect(login(bar(page))).toBeVisible()
    await expect(bar(page).getByRole('button', { name: 'Start free', exact: true })).toHaveCount(0)
    const m = await page.evaluate(() => {
      const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height } }
      const nav = document.querySelector('nav.pnav')
      const btn = [...nav.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Log in')
      return {
        login: box(btn), search: box(nav.querySelector('.pnav-find')),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        // Every control in the bar keeps its text on one line.
        wrapped: [...nav.querySelectorAll('.pnav-inner a, .pnav-inner button')]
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
      }
    })
    expect(m.overflow, 'the page scrolls sideways').toBeLessThanOrEqual(0)
    expect(m.wrapped, 'controls whose text wraps').toEqual([])
    // One row: search then Log in, on a shared centre line, Log in a 44px target.
    const mid = (b) => (b.t + b.b) / 2
    expect(Math.abs(mid(m.login) - mid(m.search))).toBeLessThanOrEqual(2)
    expect(m.login.l).toBeGreaterThanOrEqual(m.search.r)
    expect(m.login.h).toBeGreaterThanOrEqual(44)
    await ctx.close()
  })
}

test('at 1440px Log in opens the sign-in dialog directly, with no popover first', async ({ browser }) => {
  const { ctx, page } = await at(browser, 1440)
  await login(bar(page)).click()
  await expect(dialogTitled(page, 'Log in to UI L4B')).toBeVisible()
  await expect(page.locator('#pnav-account-pop')).toHaveCount(0)
  // The dialog is in the DOM a moment before useModalDialog's effect binds its Escape listener and
  // moves focus in; Escape sent in that gap is lost. Focus on the landing control is the signal it is live.
  await expect(dialogTitled(page, 'Log in to UI L4B').locator('.auth-google-btn')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await ctx.close()
})

test('at 390px the sign-in controls sit in the menu sheet, and sign-up works from there', async ({ browser }) => {
  const { ctx, page } = await at(browser, 390)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await page.locator('nav.pnav-tabs').getByRole('button', { name: 'Menu', exact: true }).click()
  const menu = page.locator('.pnav-sheet')
  await expect(login(menu)).toBeVisible()
  await expect(signup(menu)).toBeVisible()
  for (const b of [login(menu), signup(menu)]) {
    const box = await b.boundingBox()
    expect(box.height, 'a 44px touch target').toBeGreaterThanOrEqual(44)
  }
  await signup(menu).click()
  await expect(dialogTitled(page, 'Create your free account')).toBeVisible()
  await ctx.close()
})

for (const width of [390, 1440]) {
  test(`at ${width}px a signed-in account sees neither`, async ({ browser }) => {
    // A signed-in account on / goes to its workspace; /tools is a sales page with the one header.
    const { ctx, page } = await at(browser, width, { who: { plan: 'free' }, url: '/tools' })
    await expect(login(bar(page))).toHaveCount(0)
    if (width < 768) {
      await page.locator('nav.pnav-tabs').getByRole('button', { name: 'Menu', exact: true }).click()
      const menu = page.locator('.pnav-sheet')
      await expect(menu).toBeVisible()
      await expect(login(menu)).toHaveCount(0)
      await expect(signup(menu)).toHaveCount(0)
    }
    await ctx.close()
  })
}
