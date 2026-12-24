// V3 app shell: the bar, the account and "..." popovers, the phone header, tab
// bar and sheet, and the footer. Written as people use them: open, click, press
// keys, change width, change theme. Test seam: the rendered header at /create/palette
// (selectors: .pnav, .pnav-dest-link, .pnav-dest-arrow, .pnav-find, .pnav-export, .pnav-upgrade, .pnav-avatar-btn,
// .pnav-loginpill, .pnav-tab, .pnav-sheet, .sp-footer).
//
// Run: LANE=shell PLAYWRIGHT_PORT=4310 npx playwright test -c pw-lane.config.js tests/user-sim/v3-shell.spec.js
//
// MUTATIONS (each should fail the named test, then be put back):
//   · In v3-shell.css change `.pnav{...height` / the bar's `--chrome-h` read: "the bar is 64px" fails.
//   · Delete `.pnav-upgrade::before{...}`: "Start for free ... chroma ring" fails.
//   · Show the words below 1024: "search ladder" fails.
//   · Change the 999px symbol-wordmark query to 939px: "wordmark" fails at 960.
//   · Remove the `.skip-link` focus rule that brings it on screen: "skip link" fails.
//   · Remove `aria-current` from the current phone tab (PhoneTabBar.jsx): "phone tab bar" fails.
//   · Make the "..." menu's Escape handler a no-op (usePopover): "popover back out" fails.
//   · Delete `[data-theme="dark"]{--v3-ground:...}` in v3-shell.css: "theme" fails (bar stays light).
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const FREE = { plan: 'free', projects: 1 }
const WIDE = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }

async function open(browser, size, { theme = 'light', who = FREE, url = '/create/palette', touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch })
  const page = await ctx.newPage()
  watch(page, `shell ${size.width} ${theme}`)
  await page.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* blocked */ } }, theme)
  if (who) await signIn(page, who)
  await go(page, url)
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  return { ctx, page }
}

const box = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom } })

const arrow = (page, name) => page.locator(`.pnav-dest-arrow[aria-label="${name} menu"]`)

test.describe('desktop bar at 1440', () => {
  test('the bar is 56px, one row, with the logo, destinations, search, export and account in order', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    const bar = await box(page.locator('nav.pnav, .pnav').first())
    expect(Math.round(bar.h)).toBe(56)
    const xs = []
    for (const sel of ['.pnav-logo', '.pnav-dest-link >> nth=0', '.pnav-find', '.pnav-export', '.pnav-avatar-btn']) {
      xs.push((await box(page.locator(sel).first())).x)
    }
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    for (const sel of ['.pnav-logo', '.pnav-find', '.pnav-avatar-btn']) {
      const b = await box(page.locator(sel).first())
      expect(b.y).toBeGreaterThanOrEqual(bar.y)
      expect(b.bottom).toBeLessThanOrEqual(bar.bottom + 0.5)
    }
    await ctx.close()
  })

  test('search by mouse opens the palette, Escape returns focus to the field', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    const field = page.locator('.pnav-find')
    await field.click()
    const dialog = page.getByRole('dialog', { name: /search/i })
    await expect(dialog).toBeVisible()
    await page.keyboard.type('contrast')
    await expect(page.getByRole('option').first()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(field).toBeFocused()
    await ctx.close()
  })

  test('search by keyboard: slash opens it, Enter goes to the active result', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await page.locator('main, body').first().click({ position: { x: 5, y: 300 } })
    await page.keyboard.press('/')
    const dialog = page.getByRole('dialog', { name: /search/i })
    await expect(dialog).toBeVisible()
    await page.keyboard.type('contrast')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/create\/contrast/)
    await ctx.close()
  })

  test('the three menus open by click, show their rows, and Escape closes them', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    for (const name of ['Tools', 'Discover', 'Learn']) {
      const trigger = arrow(page, name)
      await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await expect(page.locator('#pnav-mega')).toBeVisible()
      expect(await page.locator('#pnav-mega .mx-row, #pnav-mega .mx-tool').count()).toBeGreaterThan(2)
      await page.keyboard.press('Escape')
      await expect(page.locator('#pnav-mega')).toBeHidden()
      await expect(trigger).toBeFocused()
    }
    await ctx.close()
  })

  test('theme: the account menu\'s Dark button flips the page and the bar follows', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE, { theme: 'light' })
    const bg = () => page.locator('.pnav').first().evaluate((el) => getComputedStyle(el).backgroundColor)
    const light = await bg()
    await page.locator('.pnav-avatar-btn').click()
    await page.getByRole('button', { name: 'Dark theme' }).click()
    await expect.poll(() => page.locator('html').getAttribute('data-theme')).toBe('dark')
    expect(await bg()).not.toBe(light)
    await ctx.close()
  })

  test('keyboard bar: the skip link is first, off screen at rest, and Enter lands on #main', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    const skip = page.locator('a.skip-link')
    expect((await box(skip)).bottom).toBeLessThanOrEqual(0)
    await page.keyboard.press('Tab')
    await expect(skip).toBeFocused()
    // The link slides in over 180ms: wait for it to land rather than read mid-slide.
    await expect.poll(async () => (await box(skip)).y).toBeGreaterThanOrEqual(0)
    await page.keyboard.press('Enter')
    await expect(page.locator('#main')).toBeFocused()
    await ctx.close()
  })

  test('keyboard bar: Tab walks the logo, then each destination and its menu arrow, with a visible ring', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await page.keyboard.press('Tab') // skip link
    const order = []
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab')
      order.push(await page.evaluate(() => {
        const el = document.activeElement
        // A word with a menu arrow is marked as one whole item, on the item itself.
        const cs = getComputedStyle(el.matches('.pnav-dest--menu > .pnav-dest-link') ? el.parentElement : el)
        // A menu arrow draws its mark around the arrow, not around its whole box.
        const own = getComputedStyle(el, '::after')
        const circle = own.content !== 'none' && own.borderTopStyle === 'solid' && parseFloat(own.borderTopWidth) >= 2 && parseFloat(own.width) >= 18
        return { name: el.getAttribute('aria-label') || el.textContent.trim(), ring: circle || (parseFloat(cs.outlineWidth) >= 2 && cs.outlineStyle !== 'none') }
      }))
    }
    expect(order.map((o) => o.name)).toEqual([expect.stringMatching(/UI L4B/), 'Tools', 'Tools menu', 'Discover', 'Discover menu'])
    for (const o of order) expect(o.ring).toBe(true)
    await ctx.close()
  })

  test('back out: Escape and an outside click close the account popover', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    const avatar = page.locator('.pnav-avatar-btn')
    await avatar.click()
    await expect(avatar).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(avatar).toHaveAttribute('aria-expanded', 'false')
    await expect(avatar).toBeFocused()
    await avatar.click()
    await page.mouse.click(300, 600)
    await expect(avatar).toHaveAttribute('aria-expanded', 'false')
    await ctx.close()
  })

  test('signed out: the Log in pill opens the sign-in dialog and Not now closes it', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE, { who: null })
    const pill = page.locator('.pnav-loginpill')
    await expect(pill).toBeVisible()
    await pill.click()
    const dialog = page.getByRole('dialog', { name: /log in/i })
    await expect(dialog).toBeVisible()
    await page.getByRole('button', { name: 'Not now' }).click()
    await expect(dialog).toBeHidden()
    await ctx.close()
  })

  test('account menu: identity, links, and Sign out is reachable', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await page.locator('.pnav-avatar-btn').click()
    const pop = page.getByRole('dialog', { name: 'Account and settings' }).or(page.locator('.pnav-pop').first())
    await expect(pop).toBeVisible()
    for (const name of ['Account and settings', 'Help centre', 'Send feedback']) {
      await expect(pop.getByRole('link', { name })).toBeVisible()
    }
    await expect(pop.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await ctx.close()
  })

  test('widths: nothing wraps or leaves the bar at 1440, 1200, 1100, 940, 820 and 768', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    for (const w of [1440, 1200, 1139, 1100, 999, 940, 820, 768]) {
      await page.setViewportSize({ width: w, height: 900 })
      await page.waitForTimeout(120)
      const m = await page.evaluate(() => {
        const bar = document.querySelector('.pnav').getBoundingClientRect()
        const kids = [...document.querySelectorAll('.pnav-inner > *')].map((e) => e.getBoundingClientRect())
        return { h: bar.height, right: Math.max(...kids.map((k) => k.right)), vw: innerWidth, sw: document.documentElement.scrollWidth }
      })
      expect(Math.round(m.h), `bar height at ${w}`).toBe(56)
      expect(m.right, `content inside the bar at ${w}`).toBeLessThanOrEqual(m.vw + 0.5)
      expect(m.sw, `no sideways scroll at ${w}`).toBeLessThanOrEqual(m.vw)
    }
    await ctx.close()
  })

  test('search ladder: a field from 1024, icon alone below', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    const read = async (w) => {
      await page.setViewportSize({ width: w, height: 900 })
      await page.waitForTimeout(120)
      return page.evaluate(() => {
        const f = document.querySelector('.pnav-find').getBoundingClientRect()
        const t = document.querySelector('.pnav-find-text')
        return { w: f.width, h: f.height, text: !!t && getComputedStyle(t).display !== 'none' }
      })
    }
    for (const w of [1440, 1100, 1024]) expect((await read(w)).text, `the word shows at ${w}`).toBe(true)
    for (const w of [1023, 768]) {
      const icon = await read(w)
      expect(icon.text, `icon only at ${w}`).toBe(false)
      expect([Math.round(icon.w), Math.round(icon.h)], `a 44px target at ${w}`).toEqual([44, 44])
    }
    await ctx.close()
  })

  test('wordmark: the symbol shows from 768 to 899, the full lockup from 900', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    const shown = async (w) => {
      await page.setViewportSize({ width: w, height: 900 })
      await page.waitForTimeout(120)
      return page.evaluate(() => ({
        wide: getComputedStyle(document.querySelector('.pnav-word .brand-logo-wide')).display !== 'none',
        narrow: getComputedStyle(document.querySelector('.pnav-word .brand-logo-narrow')).display !== 'none',
      }))
    }
    expect(await shown(899)).toEqual({ wide: false, narrow: true })
    expect(await shown(900)).toEqual({ wide: true, narrow: false })
    await ctx.close()
  })

  // The one site footer (SpectrumFooter) shows on every page.
  test('the footer links go to real pages', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE, { url: '/privacy' })
    const footer = page.locator('footer.sp-footer')
    await footer.scrollIntoViewIfNeeded()
    const hrefs = await footer.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    expect(hrefs.length).toBeGreaterThan(5)
    await footer.locator('a[href^="/"]').first().click()
    await expect(page.locator('.pnav')).toBeVisible()
    await ctx.close()
  })
})

for (const theme of ['light', 'dark']) {
  test(`the bar's ground and hairline come from the role tokens in ${theme}`, async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE, { theme })
    const v = await page.evaluate(() => {
      const bar = getComputedStyle(document.querySelector('.pnav'))
      const root = getComputedStyle(document.documentElement)
      return { bg: bar.backgroundColor, ground: root.getPropertyValue('--v3-ground').trim(), blur: bar.backdropFilter }
    })
    expect(v.ground).not.toBe('')
    expect(v.blur === 'none' || v.blur === '').toBe(true)
    expect(v.bg).not.toMatch(/rgba\(.*,\s*0\.\d+\)/)
    await ctx.close()
  })
}

test.describe('phone at 390 (touch)', () => {
  test('header: search and avatar are 44px targets, the Menu tab is one too, and all fit the width', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true })
    await expect(page.locator('.pnav-mobile'), 'the header hamburger is gone below 768').toBeHidden()
    for (const sel of ['.pnav-find', '.pnav-avatar-btn', '.pnav-tab--menu']) {
      const b = await box(page.locator(sel).first())
      expect(b.w, sel).toBeGreaterThanOrEqual(43.5)
      expect(b.h, sel).toBeGreaterThanOrEqual(43.5)
      expect(b.right, sel).toBeLessThanOrEqual(390)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await ctx.close()
  })

  test('tab bar: four tabs, the current one is marked, and it sits on the bottom edge', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true })
    const tabs = page.locator('.pnav-tab')
    await expect(tabs).toHaveCount(4)
    await expect(page.locator('.pnav-tab[aria-current="page"]')).toHaveCount(1)
    await expect(page.locator('.pnav-tab[aria-current="page"]')).toContainText('Tools')
    const b = await box(page.locator('.pnav-tabs'))
    expect(Math.round(b.bottom)).toBe(844)
    // BREAK: set `--tabbar-h` back to 61px in global.css (the bar is then 61 high).
    expect(Math.round(b.h), 'the tab bar is 64px (1 line + 3 + 56 + 4, no safe area in the test)').toBe(64)
    const token = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--tabbar-h').trim())
    expect(token, 'the page reserves the same 64px the bar occupies').toBe('64px')
    await ctx.close()
  })

  test('You sheet: the You tab opens it, a row routes, and Close menu closes it', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true, url: '/projects' })
    await page.locator('nav.pnav-tabs .pnav-tab--menu').tap()
    const sheet = page.locator('.pnav-sheet')
    await expect(sheet).toBeVisible()
    await expect(page.locator('nav.pnav-tabs .pnav-tab--menu')).toHaveAttribute('aria-expanded', 'true')
    // The sheet's own Close menu button: the scrim now sits above the header toggle (nav z-index 50, scrim 69).
    await sheet.getByRole('button', { name: 'Close menu' }).tap()
    await expect(sheet).toBeHidden()
    await page.locator('nav.pnav-tabs .pnav-tab--menu').tap()
    await page.locator('.pnav-sheet-row', { hasText: 'Help centre' }).tap()
    await expect(page).toHaveURL(/\/learn\/help/)
    await expect(sheet).toBeHidden()
    await ctx.close()
  })

  // MUTATION: drop the `content:none` rule for .mx-start in menu-stage.css: the ring comes back.
  test('Start for free in the signed-out sheet is filled, so it has no chroma ring, and a keyboard focus shows', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { who: null })
    // The You sheet has no Start for free; the sheet's tool sections do, and open on a phone for the open-menu event.
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:open-menu', { detail: { section: 'create' }, cancelable: true })))
    const up = page.locator('.pnav-sheet .pnav-upgrade')
    await expect(up).toBeVisible()
    const look = (el) => el.evaluate((node) => ({ ring: getComputedStyle(node, '::before').content, fill: getComputedStyle(node).backgroundColor, outline: getComputedStyle(node).outlineStyle }))
    const rest = await look(up)
    expect(rest.ring).toBe('none')
    expect(rest.fill, 'it is a filled button').not.toBe('rgba(0, 0, 0, 0)')
    // Positive control: the quiet button beside it does carry one.
    expect((await look(page.locator('.mx-sh-foot button'))).ring).not.toBe('none')
    await up.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(up).toBeFocused()
    expect((await look(up)).outline, 'keyboard focus is drawn').toBe('solid')
    await ctx.close()
  })

  test('search sheet: the header search opens the palette', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true })
    await page.locator('.pnav-find').tap()
    await expect(page.getByRole('dialog', { name: /search/i })).toBeVisible()
    await ctx.close()
  })

  test('the header avatar: signed in it opens the account menu with Sign out, and the You tab is in the bar', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true })
    await expect(page.locator('.pnav-tab', { hasText: 'You' })).toHaveCount(1)
    await page.locator('.pnav-avatar-btn').tap()
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await ctx.close()
  })

  test('keyboard back out: Escape closes the sheet and focus returns to the tab', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true })
    const tab = page.locator('.pnav-tab--menu')
    await tab.tap()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.pnav-sheet')).toBeHidden()
    await expect(tab, 'focus returns to the You tab').toBeFocused()
    await ctx.close()
  })

  test('theme: the account menu carries the theme switch and the page changes with it', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true, theme: 'light' })
    await page.locator('.pnav-avatar-btn').tap()
    const dark = page.getByText('Dark', { exact: true }).first()
    await dark.tap()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await ctx.close()
  })

  test('widths: nothing leaves the screen at 390 and 320, light and dark', async ({ browser }) => {
    for (const theme of ['light', 'dark']) {
      const { ctx, page } = await open(browser, PHONE, { touch: true, theme })
      for (const w of [390, 320]) {
        await page.setViewportSize({ width: w, height: 700 })
        await page.waitForTimeout(150)
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${theme} ${w}`).toBeLessThanOrEqual(w)
        const right = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.pnav-inner > *')].map((e) => e.getBoundingClientRect().right)))
        expect(right, `${theme} ${w} header`).toBeLessThanOrEqual(w + 0.5)
      }
      await ctx.close()
    }
  })

  for (const w of [320, 359, 360, 390]) {
    test(`header at ${w}: no sideways scroll, 44px buttons, and the ${w < 360 ? 'symbol' : 'full lockup'} wordmark`, async ({ browser }) => {
      const { ctx, page } = await open(browser, { width: w, height: 700 }, { touch: true })
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `page width at ${w}`).toBeLessThanOrEqual(w)
      const right = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.pnav-inner > *')].map((e) => e.getBoundingClientRect().right)))
      expect(right, 'the header stays inside the width').toBeLessThanOrEqual(w + 0.5)
      for (const sel of ['.pnav-find', '.pnav-avatar-btn', '.pnav-tab--menu']) {
        const b = await box(page.locator(sel).first())
        expect(b.w, `${sel} width at ${w}`).toBeGreaterThanOrEqual(43.5)
        expect(b.h, `${sel} height at ${w}`).toBeGreaterThanOrEqual(43.5)
        expect(b.right, `${sel} at ${w}`).toBeLessThanOrEqual(w)
      }
      // BREAK: change `@media(max-width:359px)` to `(max-width:0px)` in v3-shell.css (the wide lockup then shows at 320).
      const narrow = page.locator('.pnav-word .brand-logo-narrow')
      const wide = page.locator('.pnav-word .brand-logo-wide')
      if (w < 360) {
        await expect(narrow).toBeVisible()
        await expect(wide).toBeHidden()
      } else {
        await expect(wide).toBeVisible()
        await expect(narrow).toBeHidden()
      }
      await ctx.close()
    })
  }

  test('footer: two columns of links, every link a 44px target', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true, url: '/privacy' })
    const footer = page.locator('footer.sp-footer')
    await footer.scrollIntoViewIfNeeded()
    // The Legal column is hidden on a phone (its links sit in the baseline row), so a zero-height box is not a target.
    const hs = (await footer.locator('.sp-footer-links a').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height))).filter((h) => h > 0)
    expect(hs.length).toBeGreaterThan(5)
    for (const h of hs) expect(h).toBeGreaterThanOrEqual(43.5)
    await ctx.close()
  })
})
