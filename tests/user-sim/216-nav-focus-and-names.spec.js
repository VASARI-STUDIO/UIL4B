// Navigation focus, roles and names, with no visible change.
//
// What this pins, per surface:
//   · The one header (.pnav), on a sales page and on an app page alike: it is fixed
//     and never hides on scroll, so keyboard focus arriving in it always lands on
//     screen, and a pointer click on one of its controls changes nothing about it.
//   · App phone sheet (.pnav-sheet): the Tab ring is the header's menu button
//     (named "Close menu" while open) followed by the sheet's controls, and it
//     wraps both ways; Enter on that button closes the sheet and focus stays on
//     the button; #main is inert while the sheet is open and the header is not.
//   · Account popovers (#pnav-account-pop) are role=group with a name, and no
//     element on the page has role=menu.
//   · Phone tab bar: the current tab carries aria-current, buttons included.
//   · App footer: the three group labels are h2 headings that compute to the
//     values the paragraph labels had.
//   · The logo: its accessible name is "UI L4B, go to the home page" on every page.
//
// The footer rows hold hand-checked values (11px mono, 700, margin 0 0 3px,
// line-height 1.65 x 11px), not values read back from the stylesheet.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, signIn, watch } from './helpers.js'

const SIZES = [
  { name: '390 touch', width: 390, height: 844, touch: true },
  { name: '768 touch', width: 768, height: 1024, touch: true },
  { name: '1440', width: 1440, height: 900, touch: false },
]
const SIGNED_OUT = { name: 'signed out', who: null }
const FREE = { name: 'free', who: { plan: 'free', projects: 1 } }
const PRO = { name: 'Pro', who: { plan: 'pro', projects: 1 } }

async function openPage(browser, size, account, url) {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    hasTouch: size.touch,
    isMobile: size.touch,
  })
  const page = await ctx.newPage()
  watch(page, `${account.name} at ${size.name}`)
  if (account.who) await signIn(page, account.who)
  await go(page, url)
  return { ctx, page }
}

// Two animation frames: enough for a scroll handler's state change to commit.
const settle = (page) => page.evaluate(
  () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
)

const barPaint = (page) => page.locator('.pnav').evaluate((el) => {
  const cs = getComputedStyle(el)
  const r = el.getBoundingClientRect()
  return { flag: el.dataset.navHidden, opacity: Number(cs.opacity), barTop: r.top, barBottom: r.bottom }
})

async function scrollDown(page) {
  await page.evaluate(() => window.scrollTo(0, 600))
  await page.evaluate(() => window.scrollTo(0, 800))
  await settle(page)
  expect(await page.evaluate(() => window.scrollY), 'precondition: the page did scroll').toBeGreaterThan(300)
}

// Shift+Tab backwards from the first focusable in main until focus is in the bar.
async function shiftTabIntoBar(page) {
  await page.evaluate(() => {
    const first = document.querySelector('#main')
      .querySelector('a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]')
    first.focus({ preventScroll: true })
  })
  for (let i = 0; i < 14; i++) {
    if (await page.evaluate(() => !!document.activeElement.closest('.pnav'))) return
    await page.keyboard.press('Shift+Tab')
  }
  expect(await page.evaluate(() => !!document.activeElement.closest('.pnav')), 'Shift+Tab reached the bar').toBe(true)
}

const expectBarShown = async (page) => {
  await expect.poll(async () => {
    const p = await barPaint(page)
    return p.opacity === 1 && p.barTop >= 0 && p.barBottom > 0
  }, { message: 'the bar is on screen' }).toBe(true)
}

for (const size of SIZES) {
  // Signed in, `/` is the app's home, so the same bar is read on the pricing screen.
  for (const [account, url] of [[SIGNED_OUT, '/'], [FREE, '/plans']]) {
    test.describe(`marketing bar focus, ${account.name} at ${size.name}`, () => {
      test('the header stays on screen after scrolling down: it never hides', async ({ browser }) => {
        const { ctx, page } = await openPage(browser, size, account, url)
        await scrollDown(page)
        await expectBarShown(page)
        // The old hide-on-scroll flag is gone, so there is no state for focus to undo.
        expect((await barPaint(page)).flag, 'the header still carries a hidden flag').toBeUndefined()
        await page.evaluate(() => window.scrollTo(0, 1400))
        await settle(page)
        await expectBarShown(page)
        await ctx.close()
      })

      test('keyboard focus entering the header from a scrolled page lands on screen', async ({ browser }) => {
        const { ctx, page } = await openPage(browser, size, account, url)
        await scrollDown(page)
        await shiftTabIntoBar(page)
        await expectBarShown(page)
        const focusBox = await page.evaluate(() => {
          const r = document.activeElement.getBoundingClientRect()
          return { top: r.top, bottom: r.bottom }
        })
        expect(focusBox.top, 'the focused control is on screen').toBeGreaterThanOrEqual(0)
        expect(focusBox.bottom).toBeLessThanOrEqual(size.height)
        await ctx.close()
      })

      test('a pointer press on a bar control leaves keyboard focus styling off and the bar in place', async ({ browser }) => {
        const { ctx, page } = await openPage(browser, size, account, url)
        // The search control. A full click would open the search dialog and take
        // focus into it, so the press is released off the control: the press
        // focuses it (as a pointer does) and no click follows.
        const search = page.locator('.pnav-find')
        const box = await search.boundingBox()
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        await page.mouse.down()
        await page.mouse.move(box.x + box.width / 2, box.y + box.height + 40)
        await page.mouse.up()
        expect(await page.evaluate(() => document.activeElement.closest('.pnav') !== null),
          'precondition: the click left focus on a bar control').toBe(true)
        expect(await page.evaluate(() => document.activeElement.matches(':focus-visible')),
          'a pointer click is not keyboard focus').toBe(false)
        await scrollDown(page)
        await expectBarShown(page)
        await ctx.close()
      })
    })
  }

  test(`the logo is named "UI L4B, go to the home page" and goes to /home at ${size.name}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, size, SIGNED_OUT, '/')
    const logo = page.getByRole('link', { name: 'UI L4B, go to the home page', exact: true })
    await expect(logo).toHaveCount(1)
    await expect(logo).toHaveAttribute('href', '/home')
    await ctx.close()
  })
}

// ── phone sheet ──────────────────────────────────────────────────────────────
const PHONE = SIZES[0]
for (const account of [SIGNED_OUT, FREE, PRO]) {
  test.describe(`phone menu sheet, ${account.name}`, () => {
    // The sheet's tab ring: every visible control in it, in document order (Close first).
    const ringSize = (page) => page.evaluate(() => [...document.querySelectorAll('.pnav-sheet button:not([disabled]),.pnav-sheet a[href]')]
      .filter((el) => el.getClientRects().length).length)
    const focusInfo = (page) => page.evaluate(() => {
      const a = document.activeElement
      return { close: a.matches('.mx-close'), inSheet: !!a.closest('.pnav-sheet') && !a.matches('.mx-close') }
    })

    test('Tab and Shift+Tab ring through Close and the sheet, wrapping both ways', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, account, '/create/palette')
      const opener = page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true })
      await opener.tap()
      await expect(page.locator('.pnav-sheet')).toBeVisible()
      await expect(opener).toHaveAttribute('aria-expanded', 'true')
      // The You sheet has no pressed section segment, so focus lands on Close, the first control.
      await expect(page.locator('.mx-close'), 'focus moves into the sheet on open').toBeFocused()
      const count = await ringSize(page)
      expect(count, 'precondition: Close plus the sheet\'s own controls').toBeGreaterThan(4)

      await page.keyboard.press('Shift+Tab')
      expect(await focusInfo(page), 'Shift+Tab off Close wraps to the sheet\'s last control').toEqual({ close: false, inSheet: true })
      await page.evaluate(() => { window.__ringLast = document.activeElement })
      await page.keyboard.press('Tab')
      await expect(page.locator('.mx-close'), 'Tab off the last control reaches Close').toBeFocused()

      // One full lap forward visits every control once and comes back to Close.
      const seen = new Set()
      for (let i = 0; i < count - 1; i += 1) {
        await page.keyboard.press('Tab')
        seen.add(await page.evaluate(() => document.activeElement.className + '|' + document.activeElement.textContent.trim()))
        expect(await page.evaluate(() => !!document.activeElement.closest('.pnav-sheet')), 'focus never leaves the sheet').toBe(true)
      }
      expect(seen.size, 'every control was reached').toBe(count - 1)
      expect(await page.evaluate(() => document.activeElement === window.__ringLast), 'the lap ends on the last control').toBe(true)
      await page.keyboard.press('Tab')
      await expect(page.locator('.mx-close'), 'and wraps to Close').toBeFocused()
      await ctx.close()
    })

    test('Enter on Close closes the sheet and focus returns to the You tab', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, account, '/create/palette')
      const opener = page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true })
      await opener.tap()
      await expect(page.locator('.pnav-sheet')).toBeVisible()
      await expect(page.locator('.mx-close'), 'the sheet\'s own Close button holds focus on open').toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.locator('.pnav-sheet')).toHaveCount(0)
      await expect(opener).toBeFocused()
      await expect(opener).toHaveAttribute('aria-expanded', 'false')
      await ctx.close()
    })

    test('#main is inert while the sheet is open and the header is not', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, account, '/create/palette')
      expect(await page.evaluate(() => document.querySelector('#main').inert), 'precondition: #main is live before').toBe(false)
      await page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true }).tap()
      await expect(page.locator('.pnav-sheet')).toBeVisible()
      expect(await page.evaluate(() => document.querySelector('#main').inert)).toBe(true)
      expect(await page.evaluate(() => document.querySelector('.pnav').closest('[inert]'))).toBeNull()
      expect(await page.evaluate(() => document.querySelector('.pnav-sheet').closest('[inert]'))).toBeNull()
      await page.keyboard.press('Escape')
      await expect(page.locator('.pnav-sheet')).toHaveCount(0)
      expect(await page.evaluate(() => document.querySelector('#main').inert), '#main is live again').toBe(false)
      await ctx.close()
    })
  })
}

for (const size of SIZES.slice(1)) {
  // The one header has no menu button from 768: the destinations are in the bar (and in More below 1100).
  // The phone tab bar is a phone-only thing at both.
  test(`the phone tab bar and the menu button are both hidden at ${size.name}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, size, SIGNED_OUT, '/create/palette')
    await expect(page.locator('.pnav')).toBeVisible()
    await expect(page.locator('.pnav-mobile')).toBeHidden()
    await expect(page.locator('.pnav-tabs')).toBeHidden()
    await ctx.close()
  })
}

// ── account popovers ─────────────────────────────────────────────────────────
for (const size of SIZES) {
  for (const account of [SIGNED_OUT, FREE, PRO]) {
    // Signed out there is no popover at all: Log in opens the dialog (covered below).
    if (!account.who) continue
    test(`the account popover is a named group, ${account.name} at ${size.name}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, size, account, '/create/palette')
      const trigger = page.locator('.pnav-avatar-btn')
      if (size.touch) await trigger.tap()
      else await trigger.click()
      const name = 'Account and settings'
      const pop = page.locator('#pnav-account-pop')
      await expect(pop).toBeVisible()
      await expect(pop).toHaveAttribute('role', 'group')
      await expect(page.getByRole('group', { name, exact: true })).toHaveCount(1)
      expect(await page.locator('[role="menu"]').count(), 'no element is role=menu').toBe(0)
      await ctx.close()
    })
  }
}

for (const size of SIZES.slice(1)) {
  test(`signed out at ${size.name}, Log in opens a dialog and no popover group exists`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, size, SIGNED_OUT, '/create/palette')
    const trigger = page.getByRole('button', { name: 'Log in', exact: true })
    if (size.touch) await trigger.tap()
    else await trigger.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.locator('#pnav-account-pop')).toHaveCount(0)
    expect(await page.locator('[role="menu"]').count(), 'no element is role=menu').toBe(0)
    await ctx.close()
  })
}

// ── phone tab bar ────────────────────────────────────────────────────────────
const TAB_ROUTES = [
  { url: '/projects', current: 'Dashboard' },
  { url: '/create/palette', current: 'Tools' },
  { url: '/discover', current: 'Discover' },
  { url: '/settings', current: null },
]
for (const account of [FREE, PRO]) {
  for (const { url, current } of TAB_ROUTES) {
    test(`on ${url} ${current ? `only the ${current} tab is current` : 'no tab is current'}, ${account.name}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, account, url)
      await expect(page.locator('.pnav-tabs')).toBeVisible()
      await expect(page.locator('.pnav-tab[aria-current="page"]')).toHaveCount(current ? 1 : 0)
      if (!current) { await expect(page.locator('.pnav-tab.is-current')).toHaveCount(0); await ctx.close(); return }
      await expect(page.locator('.pnav-tab[aria-current="page"]')).toHaveText(current)
      await expect(page.locator('.pnav-tab.is-current')).toHaveText(current)
      await ctx.close()
    })
  }
}
for (const { url, current } of TAB_ROUTES.filter((r) => ['Tools', 'Discover'].includes(r.current))) {
  test(`on ${url} only the ${current} tab is current, signed out`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, PHONE, SIGNED_OUT, url)
    await expect(page.locator('.pnav-tabs')).toBeVisible()
    await expect(page.locator('.pnav-tab[aria-current="page"]')).toHaveCount(1)
    await expect(page.locator('.pnav-tab[aria-current="page"]')).toHaveText(current)
    await ctx.close()
  })
}

// ── footer headings ──────────────────────────────────────────────────────────
// The one site footer (SpectrumFooter): a hidden h2 names the link block, and each column is an h3 under it. On a phone each row that opens is.
for (const size of SIZES) {
  for (const account of [SIGNED_OUT, FREE]) {
    test(`footer link groups are h3 headings under one h2, ${account.name} at ${size.name}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, size, account, '/privacy')
      await expect(page.locator('footer.sp-footer'), 'precondition: the V3 footer is rendered').toHaveCount(1)
      await expect(page.locator('footer.sp-footer').getByRole('heading', { level: 3 }))
        .toHaveText(size === PHONE ? ['Tools', 'Learn', 'Community', 'Support'] : ['Tools', 'Product', 'Learn', 'Support', 'Legal'])
      await expect(page.locator('footer.sp-footer').getByRole('heading', { level: 2 })).toHaveText(['Site links'])
      await expect(page.locator('footer.app-footer, footer .app-footer-group')).toHaveCount(0)
      await ctx.close()
    })
  }
}

// ── menu hash jump (the More menu, below 1100) ──────────────────────────────
{
  const size = SIZES[1]
  test(`a same-page section link in More lands focus on the section at ${size.name}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, size, SIGNED_OUT, '/')
    await homeSectionsLoaded(page)
    await page.locator('.pnav-dest-link--more').click()
    await page.locator('#pnav-more-pop').getByRole('link', { name: 'Try the tools' }).click()
    await expect(page.locator('#pnav-more-pop')).toHaveCount(0)
    // The section itself does come on screen (this part holds today).
    await expect.poll(() => page.evaluate(() => {
      const r = document.querySelector('#try').getBoundingClientRect()
      return r.top < innerHeight && r.bottom > 0
    }), { message: 'the Try the tools section is not on screen' }).toBe(true)
    // Focus lands on the section's heading, and the heading is on screen.
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName === 'H2' && !!document.activeElement.closest('#try')),
      { message: 'focus did not land on the Try the tools heading', timeout: 3000 }).toBe(true)
    await expect.poll(() => page.evaluate(() => {
      const r = document.activeElement.getBoundingClientRect()
      return r.top >= 0 && r.bottom <= innerHeight
    }), { message: 'the heading is not on screen' }).toBe(true)
    await ctx.close()
  })
}
