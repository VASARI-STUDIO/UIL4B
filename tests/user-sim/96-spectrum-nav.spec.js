// The header on the SALES pages (/home, /plans, /tools).
//
// There is one header. Since "One header" (757efe87c) the old marketing bar, its
// `.spnav*` markup, its scroll-hide and its burger are gone: `SpectrumNav` is a
// name that delegates to `PillNav`, the same bar every app page draws. This file
// keeps its name and its intent: a first-time visitor on a sales page gets the
// real header, not a lookalike.
//
// WHAT IT GUARDS.
//   · PillNav renders on every sales page, with the same height, the same
//     destinations in the same order and the same labels as an app page.
//   · The bar never hides on scroll (D10, "never hides"), under reduced motion
//     too, and it keeps its band so page content does not slide under it.
//   · One destination is current on a page that belongs to one, and none is on
//     /home.
//   · The logo goes to /home.
//   · "/" opens the nav's tool search. Control or Command K focuses the hero's own
//     command bar when the page has one, and opens the nav search when it has not.
//   · The bar is one row with no sideways scroll from 320 to 1440.
//
// DROPPED ON PURPOSE. Hide-on-scroll, the pinned-stage `[data-pins]` hide and
// return, and the reduced-motion hide were guards for a bar that hid. D10 says the
// bar never hides, so those tests are replaced by the "never hides" ones below,
// not ported. The phone burger dialog went with the bar; the phone menu is now
// the PillNav sheet, covered in 72-flow-followups and 222-nav-touch-and-labels.
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'

const SALES = ['/home', '/plans', '/tools']
// What an app page draws, for the same-bar comparison. /discover is signed-out friendly.
const APP_PAGE = '/discover'

/** The header's measurable shape: its band, its destinations in order, and what is current. */
async function readBar(page) {
  return page.evaluate(() => {
    const nav = document.querySelector('nav.pnav')
    const r = nav.getBoundingClientRect()
    const links = [...nav.querySelectorAll('.pnav-dests .pnav-dest-link')]
    return {
      count: document.querySelectorAll('nav.pnav').length,
      oldBar: document.querySelectorAll('.spnav, .spnav-bar, .spnav-burger').length,
      position: getComputedStyle(nav).position,
      top: Math.round(r.top),
      height: Math.round(r.height),
      navH: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')),
      labels: links.map((a) => a.textContent.trim()),
      hrefs: links.map((a) => a.getAttribute('href')),
      current: [...nav.querySelectorAll('[aria-current]')].map((a) => a.textContent.trim()),
      active: [...nav.querySelectorAll('.pnav-dest.is-active')].length,
    }
  })
}

test.describe('the header on the sales pages', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'a first-time visitor on a sales page') })
  test.use({ viewport: { width: 1440, height: 900 } })

  for (const route of SALES) {
    test(`${route} draws PillNav and none of the old marketing bar`, async ({ page }) => {
      await go(page, route)
      await expect(page.locator('nav.pnav')).toHaveCount(1)
      const bar = await readBar(page)
      expect(bar.oldBar, `${route} still draws the retired .spnav bar or its burger`).toBe(0)
      expect(bar.position, 'the header is fixed to the top').toBe('fixed')
      expect(bar.top).toBe(0)
      // --nav-h is 64 above 768px, and the bar fills it.
      expect(bar.navH, '--nav-h is the header height').toBe(64)
      expect(bar.height, `${route}: the header band`).toBe(64)
    })

    test(`${route} has the same height, destinations and order as an app page`, async ({ page }) => {
      await go(page, route)
      const sales = await readBar(page)
      await go(page, APP_PAGE)
      const app = await readBar(page)
      expect(sales.height, 'height differs from an app page').toBe(app.height)
      expect(sales.labels, 'labels or order differ from an app page').toEqual(app.labels)
      expect(sales.hrefs, 'routes differ from an app page').toEqual(app.hrefs)
      // Hand-checked, so the comparison cannot agree with a header that is wrong on both pages.
      expect(sales.labels, 'the destinations, in order').toEqual(['Tools', 'Discover', 'Learn', 'Plans', 'Dashboard'])
      expect(sales.hrefs).toEqual(['/tools', '/discover', '/learn', '/plans', '/projects'])
    })

    test(`${route} never hides on scroll, down or up`, async ({ page }) => {
      // D10: the bar never hides. The old bar set data-nav-hidden and slid away.
      await go(page, route)
      // Only /home has the lazy below-fold sections this helper waits for. On /plans and
      // /tools their ids never exist, so the helper burned its whole 20 s wait and then
      // threw, leaving too little of the 30 s test budget to scroll (failed on a slow box).
      if (route === '/home') await homeSectionsLoaded(page)
      const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      expect(max, 'POSITIVE CONTROL: the page is tall enough to scroll').toBeGreaterThan(1200)
      for (const y of [600, 1200, Math.min(max, 3000), 700, 200]) {
        await page.evaluate((to) => window.scrollTo(0, to), y)
        await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), { message: `scrolled to ${y}` }).toBeGreaterThan(y - 50)
        const shape = await page.evaluate(() => {
          const nav = document.querySelector('nav.pnav')
          const r = nav.getBoundingClientRect()
          return { top: Math.round(r.top), bottom: Math.round(r.bottom), opacity: getComputedStyle(nav).opacity, hiddenAttr: nav.hasAttribute('data-nav-hidden') }
        })
        expect(shape.top, `the bar left the top at scroll ${y}`).toBe(0)
        expect(shape.bottom, `the bar slid off screen at scroll ${y}`).toBe(64)
        expect(Number(shape.opacity), `the bar faded at scroll ${y}`).toBe(1)
        expect(shape.hiddenAttr, 'the old data-nav-hidden state is back').toBe(false)
      }
    })
  }

  test('it still never hides when the visitor has asked for less motion', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    await go(page, '/home')
    await page.evaluate(() => window.scrollTo(0, 1200))
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBeGreaterThan(1000)
    const bottom = await page.locator('nav.pnav').evaluate((el) => Math.round(el.getBoundingClientRect().bottom))
    expect(bottom, 'the bar left the screen under reduced motion').toBe(64)
    await ctx.close()
  })

  test('/plans marks Plans as the one current destination, and /tools marks Tools', async ({ page }) => {
    for (const [route, label] of [['/plans', 'Plans'], ['/tools', 'Tools']]) {
      await go(page, route)
      const bar = await readBar(page)
      expect(bar.current, `${route}: the one current destination`).toEqual([label])
      expect(bar.active, `${route}: exactly one active item`).toBe(1)
    }
  })

  test('/home marks no destination as current', async ({ page }) => {
    await go(page, '/home')
    const bar = await readBar(page)
    expect(bar.current, 'Home is none of the destinations').toEqual([])
    expect(bar.active, 'no item is drawn active on Home').toBe(0)
  })

  test('the logo goes to /home', async ({ page }) => {
    await go(page, '/plans')
    const logo = page.locator('nav.pnav a.pnav-logo')
    await expect(logo).toHaveAttribute('href', '/home')
    await logo.click()
    await expect(page).toHaveURL(/\/home$/)
  })
})

test.describe('the keyboard shortcuts', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'a visitor looking for a tool from the sales page') })
  test.use({ viewport: { width: 1440, height: 900 } })

  test('"/" opens tool search, and the bar carries no theme control', async ({ page }) => {
    await go(page, '/home')
    await expect(page.locator('nav.pnav > :not(.pnav-pop) [aria-label^="Theme"]'), 'the theme cycle is back on the bar').toHaveCount(0)
    await page.keyboard.press('/')
    await expect(page.locator('.cp-panel')).toBeVisible()
  })

  test('"/" typed into a field is text, not a shortcut', async ({ page }) => {
    await go(page, '/home')
    await page.locator('.hcmd-input').fill('')
    await page.locator('.hcmd-input').focus()
    await page.keyboard.type('a/b')
    await expect(page.locator('.hcmd-input')).toHaveValue('a/b')
    await expect(page.locator('.cp-panel')).toHaveCount(0)
  })

  test('Control+K focuses the hero command bar and does not open the nav search', async ({ page }) => {
    await go(page, '/home')
    await expect(page.locator('.hcmd-input')).not.toBeFocused()
    await page.keyboard.press('Control+k')
    await expect(page.locator('.hcmd-input'), 'the chord did not reach the hero command bar').toBeFocused()
    await expect(page.locator('.cp-panel'), 'the chord opened the nav search over the hero bar').toHaveCount(0)
  })

  // The header advertises Control+K (aria-keyshortcuts on .pnav-find), so its key handler
  // binds the chord too, standing down where a hero command bar owns it.
  test('Control+K opens the nav search on a page that has no hero command bar', async ({ page }) => {
    await go(page, '/mobile')
    await expect(page.locator('.hcmd-input')).toHaveCount(0)
    await page.keyboard.press('Control+k')
    await expect(page.locator('.cp-panel')).toBeVisible()
  })

  test('the search tooltip names the shortcut for the platform: Ctrl K, or the command key on an Apple machine', async ({ browser }) => {
    const hint = async (platform) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      // The hint reads userAgentData.platform first and navigator.platform second.
      await ctx.addInitScript((p) => Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => ({ platform: p }) }), platform)
      const page = await ctx.newPage()
      await go(page, '/home')
      const text = await page.locator('.pnav-find').getAttribute('title')
      await ctx.close()
      return text
    }
    expect(await hint('Win32'), 'a Windows or Linux visitor sees Ctrl K').toBe('Search (Ctrl K)')
    expect(await hint('MacIntel'), 'a Mac visitor sees the command key').toBe('Search (⌘K)')
  })
})

test.describe('the header at every width', () => {
  // The nav is the most common cause of horizontal overflow on this site: the
  // destinations fold into "More" and then into the phone menu button.
  for (const w of [320, 360, 390, 414, 430, 480, 560, 768, 834, 1024, 1280, 1440]) {
    test(`no horizontal overflow and one row of bar at ${w}px`, async ({ page }) => {
      watch(page, 'a visitor on a sales page')
      await page.setViewportSize({ width: w, height: 900 })
      await go(page, '/home')
      const shape = await page.evaluate(() => {
        const bar = document.querySelector('nav.pnav').getBoundingClientRect()
        const drawn = [...document.querySelectorAll('.pnav-logo, .pnav-dest-link, .pnav-find, .pnav-loginpill, .pnav-mobile')]
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
        const centres = drawn.map((r) => r.top + r.height / 2)
        return {
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          left: bar.left, right: bar.right, vw: innerWidth, barHeight: bar.height,
          spread: Math.max(...centres) - Math.min(...centres),
          farthest: Math.max(...drawn.map((r) => r.right)),
          count: drawn.length,
        }
      })
      expect(shape.over, `${w}px: the page scrolls sideways by`).toBeLessThanOrEqual(0)
      expect(shape.left, `${w}px: the bar starts off the left edge`).toBeGreaterThanOrEqual(0)
      expect(shape.right, `${w}px: the bar runs past the right edge`).toBeLessThanOrEqual(shape.vw)
      expect(shape.farthest, `${w}px: a control sits past the right edge`).toBeLessThanOrEqual(shape.vw)
      expect(shape.count, `${w}px: nothing is drawn`).toBeGreaterThan(1)
      // One row: every control shares a centre line.
      expect(shape.spread, `${w}px: the controls are not on one row`).toBeLessThan(2)
      // --nav-h: 64 from 768px, 56 under it.
      expect(shape.barHeight, `${w}px: the bar's band`).toBe(w >= 768 ? 64 : 56)
    })
  }
})
