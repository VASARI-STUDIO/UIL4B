// The Tools menu promo, the phone bar with its You sheet, and the header's theme on /projects.
//
// What this pins:
//   · The Tools menu promo is UI L4B's own palette as four 44px bands, every text at 12px or more, in neither
//     of the old teal/charcoal colours, with an outline call to action.
//   · At 390 the bar reads Tools, Discover, Dashboard, You on every route. You opens the sheet, signed in or out,
//     with a "Learn and help" group (Learn, Plans, Help centre, Send feedback); Sign out is the last row; You is
//     current only while its sheet is open, and no tab is current on /learn or /plans.
//   · The header on /projects follows the theme.
//
// MUTATION (make the change, the named test goes red, put it back):
//   KitSwatches.jsx: drop a colour from KIT_COLOURS                   -> "the Tools menu promo ..."
//   PillNav.jsx: move the sign-out group above "Learn and help"        -> "Sign out is the last row"
//   PhoneTabBar.jsx: label the fourth tab Menu                         -> "the bar reads ..."
import { test, expect } from './base.js'
import { go, watch, signIn, expectRendered } from './helpers.js'
import { half } from './fixtures/dashboard-projects.js'

const THEMES = ['light', 'dark']

test.describe('the Tools menu promo', () => {
  for (const theme of THEMES) {
    test(`shows UI L4B's palette as four 44px bands with text of 12px or more, in ${theme}`, async ({ page }) => {
      watch(page, 'a visitor opening the Tools menu')
      await page.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* blocked store */ } }, theme)
      await page.setViewportSize({ width: 1440, height: 900 })
      await go(page, '/home')
      const trigger = page.getByRole('button', { name: 'Tools menu', exact: true })
      await trigger.focus()
      await trigger.press('ArrowDown')
      const promo = page.locator('.mx-promo')
      await expect(promo).toBeVisible()
      const bands = promo.locator('.pnav-prev-band')
      await expect(bands).toHaveCount(4)
      await expect(bands.locator('.pnav-prev-name')).toHaveText(['L4B Blue', 'Ink', 'Ivory', 'White'])
      await expect(bands.locator('.pnav-prev-hex')).toHaveText(['#2A60E8', '#0F0F10', '#F5F5F2', '#FFFFFF'])
      for (const h of await bands.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)))) {
        expect(h, 'a band is under 44px').toBeGreaterThanOrEqual(44)
      }
      const small = await promo.evaluate((el) => [...el.querySelectorAll('*')]
        .filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()))
        .map((n) => ({ t: n.textContent.trim().slice(0, 20), px: parseFloat(getComputedStyle(n).fontSize) }))
        .filter((x) => x.px < 12))
      expect(small, 'text under 12px in the promo').toEqual([])
      const html = await promo.evaluate((el) => el.outerHTML.toLowerCase())
      expect(html).not.toContain('#222831')
      expect(html).not.toContain('#00adb5')
      expect(await promo.innerText(), 'no em dash').not.toContain('\u2014')
      const cta = promo.locator('.mx-promo-cta')
      await expect(cta).toHaveClass(/ui-pill-out/)
      expect((await cta.boundingBox()).height).toBeGreaterThanOrEqual(44)
    })
  }
})

test.describe('the phone bar and the You sheet at 390', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const bar = (page) => page.locator('nav.pnav-tabs')

  for (const [name, who] of [['signed out', null], ['signed in', { plan: 'free', projects: 1 }]]) {
    test(`the bar reads Tools, Discover, Dashboard, You on every route, ${name}`, async ({ page }) => {
      watch(page, `a phone visitor, ${name}`)
      if (who) await signIn(page, who)
      for (const route of ['/home', '/tools', '/discover', '/learn', '/plans']) {
        await go(page, route)
        await expect(bar(page).locator('.pnav-tab'), route).toHaveText(['Tools', 'Discover', 'Dashboard', 'You'])
      }
    })

    test(`You opens the sheet with a Learn and help group, ${name}`, async ({ page }) => {
      watch(page, `a phone visitor opening You, ${name}`)
      if (who) await signIn(page, who)
      await go(page, '/discover')
      const you = bar(page).getByRole('button', { name: 'You', exact: true })
      await expect(you).not.toHaveClass(/is-current/)
      await you.tap()
      const sheet = page.locator('.pnav-sheet')
      await expect(sheet).toBeVisible()
      await expect(you, 'You is lit while its sheet is open').toHaveClass(/is-current/)
      const group = sheet.getByRole('group', { name: 'Learn and help' })
      await expect(group.locator('a')).toHaveText(['Learn', 'Plans', 'Help centre', 'Send feedback'])
      await expect(group.getByRole('link', { name: 'Plans' })).toHaveAttribute('href', '/plans')
      await expect(group.getByRole('link', { name: 'Help centre' })).toHaveAttribute('href', '/learn/help')
      for (const h of await group.locator('a').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)))) {
        expect(h, 'a sheet row is under 44px').toBeGreaterThanOrEqual(44)
      }
      expect(await sheet.innerText(), 'no em dash in the sheet').not.toContain('\u2014')
      if (who) {
        // Sign out is the last row of the sheet in reading order and on the page. The account row arrives once the
        // signed-in state resolves, so wait for it before reading which row is last.
        await expect(sheet.getByRole('button', { name: 'Sign out' })).toBeVisible()
        const last = await sheet.evaluate((el) => {
          const items = [...el.querySelectorAll('button:not([disabled]),a[href]')].filter((n) => n.getClientRects().length)
          const tail = items[items.length - 1]
          const lowest = Math.max(...items.map((n) => n.getBoundingClientRect().bottom))
          return { name: tail.textContent.trim(), lowest: Math.round(lowest), tailBottom: Math.round(tail.getBoundingClientRect().bottom) }
        })
        expect(last.name).toBe('Sign out')
        expect(last.tailBottom, 'Sign out is also the lowest control painted').toBe(last.lowest)
      } else {
        await expect(sheet.getByRole('button', { name: 'Log in' })).toBeVisible()
      }
      await sheet.locator('.mx-close').tap()
      await expect(sheet).toHaveCount(0)
      await expect(you).not.toHaveClass(/is-current/)
    })
  }

  test('no tab is lit on /learn or /plans', async ({ page }) => {
    watch(page, 'a phone visitor reading Learn and Plans')
    for (const route of ['/learn', '/plans']) {
      await go(page, route)
      await expect(bar(page).locator('.pnav-tab.is-current'), route).toHaveCount(0)
    }
  })
})

test.describe('/projects: the header', () => {
  for (const theme of THEMES) {
    test(`the header follows the ${theme} theme on /projects`, async ({ page }) => {
      watch(page, `a designer on the projects page in ${theme}`)
      await page.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* blocked store */ } }, theme)
      await page.setViewportSize({ width: 1440, height: 900 })
      await signIn(page, { plan: 'free', projects: [half()] })
      await go(page, '/projects')
      await expectRendered(page, '/projects')
      const lum = (s) => { const m = s.match(/[\d.]+/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 }
      const pnav = await page.locator('.pnav').first().evaluate((el) => getComputedStyle(el).backgroundColor)
      // The ground is the first painted background at or above the page.
      const page0 = await page.locator('.app-page').first().evaluate((el) => {
        let node = el
        while (node.parentElement && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(node).backgroundColor)) node = node.parentElement
        return getComputedStyle(node).backgroundColor
      })
      if (theme === 'light') expect(lum(pnav), `header ${pnav} is light`).toBeGreaterThan(0.7)
      else expect(lum(pnav), `header ${pnav} is dark`).toBeLessThan(0.15)
      expect(Math.abs(lum(pnav) - lum(page0)), `header ${pnav} matches the page ${page0}`).toBeLessThan(0.1)
    })
  }
})
