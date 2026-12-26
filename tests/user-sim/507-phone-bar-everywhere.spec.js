// THE PHONE BAR IS ON EVERY PAGE, IT IS ONE NODE, AND IT SAYS WHERE YOU ARE.
//
// Nav PR 4 (design 13 Dec, section 3.4). At 390 wide the bottom bar is Tools,
// Discover, Dashboard and a You button, on every route, Home and Plans
// included. It lives on <body> in its own React root, outside the router, so a
// client navigation never rebuilds it. The tab that is lit comes from
// resolveNavOwner: Learn, Plans and Home own none. You takes the fill only while its sheet is open.
//
// Pinned here, at 390 (and 768 for "no bar"):
//   · the bar is on /home /tools /create/palette /discover /learn /plans /projects,
//     and holds exactly Tools, Discover, Dashboard, You;
//   · it is the SAME node across client navigations (a property tagged on it
//     survives), and there is only ever one nav.pnav-tabs;
//   · the right tab is current on each route, or none; Back and Forward keep
//     that right;
//   · You opens the sheet, shows aria-expanded and takes the fill while it is open;
//     Escape closes the sheet and returns focus to You;
//   · nothing visible sits under the bar: the last content, .pl-bar and .db-bar
//     end at or above the bar's top;
//   · the served HTML carries a static #boot-tabs before any JavaScript runs
//     (it is on screen with scripting off), and after hydration it has been
//     adopted: one nav, no #boot-tabs, no inert;
//   · at 768 there is no bar and no has-tabbar flag.
//
// MUTATIONS (each seen red, then restored):
//   · PhoneTabBar `createRoot(host)` into a fresh element per mount, or
//     PillNav drawing its own bar: "same node" fails;
//   · drop the `youCurrent` term from the You class in Bar(): "You takes the
//     fill while open" fails;
//   · delete `id="boot-tabs"` from phoneBarShell(): the served-HTML and
//     scripting-off tests fail.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const PHONE = { width: 390, height: 844 }

function savedProject() {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
  const now = new Date().toISOString()
  return { id: 'bars', name: 'Harbour', design, createdAt: now, updatedAt: now }
}

// Route, the one tab that is current there (null for none).
const ROUTES = [
  ['/home', null],
  ['/tools', 'Tools'],
  ['/create/palette', 'Tools'],
  ['/discover', 'Discover'],
  ['/learn', null],
  ['/plans', null],
  ['/projects', 'Dashboard'],
]

async function phone(page, url = '/home') {
  watch(page, 'phone bar everywhere')
  await page.setViewportSize(PHONE)
  await signIn(page, { plan: 'free', projects: [savedProject()] })
  await go(page, url)
  await expect(page.locator('nav.pnav-tabs')).toBeVisible()
}

// What the bar says right now: its tab names in order, which carry the fill.
const read = (page) => page.locator('nav.pnav-tabs .pnav-tab').evaluateAll((tabs) => tabs.map((el) => ({
  name: el.textContent.trim(),
  tag: el.tagName,
  current: el.classList.contains('is-current'),
  ariaCurrent: el.getAttribute('aria-current'),
  expanded: el.getAttribute('aria-expanded'),
  href: el.getAttribute('href'),
})))

const currentOf = async (page) => {
  const tabs = await read(page)
  return { names: tabs.filter((t) => t.current || t.ariaCurrent).map((t) => t.name), tabs }
}

test.describe('phone bar everywhere, 390', () => {
  for (const [route, want] of ROUTES) {
    test(`${route}: one bar of Tools, Discover, Dashboard, You; ${want ? `${want} is current` : 'no tab is current'}`, async ({ page }) => {
      await phone(page, route)
      await expect(page.locator('nav.pnav-tabs')).toHaveCount(1)
      const { names, tabs } = await currentOf(page)
      expect(tabs.map((t) => t.name)).toEqual(['Tools', 'Discover', 'Dashboard', 'You'])
      expect(tabs.map((t) => t.tag)).toEqual(['A', 'A', 'A', 'BUTTON'])
      expect(tabs.slice(0, 3).map((t) => t.href)).toEqual(['/tools', '/discover', '/projects'])
      expect(names).toEqual(want ? [want] : [])
      const menu = tabs[3]
      expect(menu.current, 'You is not filled while its sheet is shut').toBe(false)
      expect(menu.expanded).toBe('false')
      // The bar is really on screen at the foot, not just in the DOM.
      const box = await page.locator('nav.pnav-tabs').boundingBox()
      expect(box.y + box.height).toBeGreaterThan(PHONE.height - 2)
      expect(box.height).toBeGreaterThanOrEqual(48)
    })
  }

  test('the header hamburger is gone, the Log in pill shows and the bar still has You', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: PHONE })
    const page = await ctx.newPage()
    watch(page, 'phone bar signed out')
    await go(page, '/tools')
    await expect(page.locator('.pnav-burger')).toBeHidden()
    await expect(page.locator('.pnav-loginpill')).toBeVisible()
    // Signed out the fourth tab is still You: it opens the sheet (Log in, Learn, Plans, Help centre).
    await expect(page.locator('nav.pnav-tabs .pnav-tab', { hasText: 'You' })).toHaveCount(1)
    await ctx.close()
  })

  test('it is the same node across client navigations', async ({ page }) => {
    await phone(page, '/home')
    await page.evaluate(() => { document.querySelector('nav.pnav-tabs').__sameNode = 'tagged' })
    const bar = page.locator('nav.pnav-tabs')
    const step = async (link, url) => {
      await bar.getByRole('link', { name: link, exact: true }).click()
      if (link === 'Tools') await page.locator('.mx-sheet').getByRole('link', { name: 'All tools', exact: true }).click()
      await expect(page).toHaveURL(new RegExp(`${url}$`))
      await expect(page.locator('#root')).not.toBeEmpty()
      expect(await page.evaluate(() => [...document.querySelectorAll('nav.pnav-tabs')].map((n) => n.__sameNode)), `still the tagged node after ${url}`).toEqual(['tagged'])
    }
    await step('Tools', '/tools')
    await step('Discover', '/discover')
    await step('Dashboard', '/projects')
    // Across a shell change, bar to Home through the page's own link, and Plans through the sheet.
    await page.evaluate(() => { window.history.back() })
    await expect(page).toHaveURL(/\/discover$/)
    expect(await page.evaluate(() => [...document.querySelectorAll('nav.pnav-tabs')].map((n) => n.__sameNode))).toEqual(['tagged'])
    const menuTab = bar.getByRole('button', { name: 'You', exact: true })
    const sheet = page.locator('.pnav-sheet')
    // Back changes the URL before the page shell it lands on has mounted. The bar's Menu handler
    // belongs to the shell being replaced until then, so a tap in that gap does nothing (the same on
    // main). Tap again only while the sheet is still shut; never tap an open one, which would close it.
    await expect(async () => {
      if ((await menuTab.getAttribute('aria-expanded')) !== 'true') await menuTab.click()
      await expect(sheet).toBeVisible({ timeout: 1000 })
    }).toPass({ timeout: 10000 })
    await sheet.locator('a[href="/plans"]').first().click()
    await expect(page).toHaveURL(/\/plans$/)
    expect(await page.evaluate(() => [...document.querySelectorAll('nav.pnav-tabs')].map((n) => n.__sameNode)), 'still the tagged node on Plans').toEqual(['tagged'])
  })

  test('the active tab follows the route through Back and Forward', async ({ page }) => {
    await phone(page, '/tools')
    const bar = page.locator('nav.pnav-tabs')
    await bar.getByRole('link', { name: 'Discover', exact: true }).click()
    await expect(page).toHaveURL(/\/discover$/)
    await bar.getByRole('link', { name: 'Dashboard', exact: true }).click()
    await expect(page).toHaveURL(/\/projects$/)
    await expect.poll(async () => (await currentOf(page)).names).toEqual(['Dashboard'])

    await page.goBack()
    await expect(page).toHaveURL(/\/discover$/)
    await expect.poll(async () => (await currentOf(page)).names).toEqual(['Discover'])
    await page.goBack()
    await expect(page).toHaveURL(/\/tools$/)
    await expect.poll(async () => (await currentOf(page)).names).toEqual(['Tools'])
    await page.goForward()
    await expect(page).toHaveURL(/\/discover$/)
    await expect.poll(async () => (await currentOf(page)).names).toEqual(['Discover'])
    await page.goForward()
    await expect(page).toHaveURL(/\/projects$/)
    await expect.poll(async () => (await currentOf(page)).names).toEqual(['Dashboard'])
    await expect(bar.locator('.pnav-tab[aria-current="page"]')).toHaveCount(1)
  })

  test('You opens the sheet and takes the fill from the route tab while it is open, and Escape gives focus back to You', async ({ page }) => {
    await phone(page, '/tools')
    const menu = page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true })
    await menu.click()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    await expect(menu).toHaveAttribute('aria-expanded', 'true')
    const open = await currentOf(page)
    expect(open.names, 'You alone is filled while its sheet is open').toEqual(['You'])
    expect(open.tabs[3].current).toBe(true)
    await page.keyboard.press('Escape')
    await expect(page.locator('.pnav-sheet')).toHaveCount(0)
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await expect(menu).toBeFocused()
    expect((await currentOf(page)).names, 'the route tab is filled again once the sheet is shut').toEqual(['Tools'])
  })

  test('You on a route with no tab fills You alone, and nothing once it is shut', async ({ page }) => {
    await phone(page, '/plans')
    const menu = page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true })
    await menu.click()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    expect((await currentOf(page)).names, 'opening You on /plans lights You alone').toEqual(['You'])
    await page.keyboard.press('Escape')
    await expect(menu).toBeFocused()
    expect((await currentOf(page)).names).toEqual([])
  })

  const lastOfPage = async (page) => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(150)
    return page.evaluate(() => {
      const bar = document.querySelector('nav.pnav-tabs').getBoundingClientRect()
      // The lowest visible, painted thing inside the page's own content (not the bar, not fixed overlays).
      let lowest = 0
      let who = ''
      const root = document.querySelector('#main') || document.querySelector('#root')
      for (const el of root.querySelectorAll('*')) {
        const cs = getComputedStyle(el)
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed' || Number(cs.opacity) === 0) continue
        if (el.closest('.pnav-tabs,.pnav-sheet,[inert],[aria-hidden="true"],.pl-bar,.db-bar')) continue
        // Text in a closed panel (hidden="until-found") has a box but is never drawn.
        if (el.closest('[hidden]') && !el.checkVisibility()) continue
        const b = el.getBoundingClientRect()
        if (b.width < 2 || b.height < 2 || b.bottom > innerHeight + 4000) continue
        const text = el.children.length === 0 && el.textContent.trim().length > 0
        if (!text && !['IMG', 'BUTTON', 'A', 'INPUT', 'SVG', 'CANVAS'].includes(el.tagName.toUpperCase())) continue
        if (b.bottom > lowest) { lowest = b.bottom; who = `${el.tagName}.${String(el.className).slice(0, 40)} "${el.textContent.trim().slice(0, 30)}"` }
      }
      return { barTop: bar.top, lowest, who, scrollY: scrollY, max: document.documentElement.scrollHeight - innerHeight }
    })
  }

  for (const [route] of ROUTES) {
    test(`${route}: the last of the page ends above the bar`, async ({ page }) => {
      await phone(page, route)
      const r = await lastOfPage(page)
      expect(r.lowest, `the lowest visible thing (${r.who}) ends at or above the bar's top`).toBeLessThanOrEqual(r.barTop + 0.5)
    })
  }

  // The comparison is closed at rest, and /plans#compare opens it.
  for (const [state, route] of [['closed', '/plans'], ['open', '/plans#compare']]) {
    test(`/plans, comparison ${state}, text at double size: nothing is cut and the last of the page clears the bar`, async ({ page }) => {
      await phone(page, route)
      await expect(page.locator('#pl-cmp-body .pl-stack')).toBeVisible({ visible: state === 'open' })
      const cut = () => page.evaluate(() => [...document.querySelectorAll('#compare *')].filter((el) => {
        if (el.children.length || !el.textContent.trim() || el.closest('.sr-only') || !el.checkVisibility()) return false
        const text = document.createRange()
        text.selectNodeContents(el)
        const r = text.getBoundingClientRect()
        return r.right > innerWidth + 1 || r.left < -1
      }).map((el) => el.textContent.trim().slice(0, 40)))
      await page.evaluate(() => {
        const all = [...document.querySelectorAll('#main *, footer *')].map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
        for (const [el, size] of all) el.style.fontSize = `${size * 2}px`
      })
      expect(await cut()).toEqual([])
      const r = await lastOfPage(page)
      expect(r.lowest, `the lowest visible thing (${r.who}) ends at or above the bar's top`).toBeLessThanOrEqual(r.barTop + 0.5)
      // The check itself: push the drawn words sideways and they are reported.
      await page.addStyleTag({ content: '#compare .pl-cmp > span, #compare .pl-stack * { position: relative; left: 200px }' })
      expect((await cut()).length).toBeGreaterThan(0)
    })
  }

  test('the check above still sees drawn text that sits under the bar', async ({ page }) => {
    await phone(page, '/plans#compare')
    await page.evaluate(() => {
      const last = document.createElement('p')
      last.textContent = 'Under the bar'
      last.style.cssText = 'position:absolute;margin:0;left:20px'
      document.querySelector('#pl-cmp-body').append(last)
      last.style.top = '0'
      const shift = document.documentElement.scrollHeight - 20 - (last.getBoundingClientRect().top + scrollY)
      last.style.top = `${shift}px`
    })
    const r = await lastOfPage(page)
    expect(r.who).toContain('Under the bar')
    expect(r.lowest).toBeGreaterThan(r.barTop)
  })

  test('/plans: the docked .pl-bar ends at or above the bar when it shows', async ({ page }) => {
    await phone(page, '/plans')
    const pl = page.locator('.pl-bar')
    await expect(pl).toHaveCount(1)
    await expect.poll(async () => {
      await page.mouse.wheel(0, 500)
      return pl.getAttribute('data-on')
    }, { message: 'the plan bar docks once the main call to action scrolls away', timeout: 15000 }).toBe('true')
    const r = await page.evaluate(() => ({
      plBottom: document.querySelector('.pl-bar').getBoundingClientRect().bottom,
      plTop: document.querySelector('.pl-bar').getBoundingClientRect().top,
      barTop: document.querySelector('nav.pnav-tabs').getBoundingClientRect().top,
      gap: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dock-gap')),
    }))
    expect(r.plTop, 'the bar is actually in view').toBeLessThan(r.barTop)
    expect(r.plBottom).toBeLessThanOrEqual(r.barTop + 0.5)
    expect(r.barTop - r.plBottom, 'it leaves the --dock-gap above the bar').toBeGreaterThanOrEqual(r.gap - 1)
  })

  test('/projects: scrolled to the end, the last thing on the page ends at or above the bar', async ({ page }) => {
    await phone(page, '/projects')
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const r = await page.evaluate(() => {
      const kids = [...document.querySelectorAll('#main *')].filter((el) => el.getClientRects().length && el.getBoundingClientRect().height > 0)
      return {
        contentBottom: Math.max(...kids.map((el) => el.getBoundingClientRect().bottom)),
        barTop: document.querySelector('nav.pnav-tabs').getBoundingClientRect().top,
      }
    })
    expect(r.contentBottom, 'nothing on /projects hides under the bar').toBeLessThanOrEqual(r.barTop + 0.5)
  })

  test('/projects: the bar follows the theme like every other route', async ({ page }) => {
    await phone(page, '/projects')
    const bar = () => page.locator('nav.pnav-tabs').evaluate((el) => getComputedStyle(el).backgroundColor)
    const onProjects = await bar()
    expect(onProjects, 'the light theme draws no dashboard-dark bar').not.toBe('rgb(6, 6, 7)')
    await go(page, '/tools')
    expect(await bar(), 'the bar matches /tools in the same theme').toBe(onProjects)
    // No black page under a light header: the dashboard itself follows the light theme too.
    await page.emulateMedia({ colorScheme: 'light' })
    await phone(page, '/projects')
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light')
    const ground = await page.locator('.ws').evaluate((el) => {
      let node = el
      while (node && getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)') node = node.parentElement
      return node ? getComputedStyle(node).backgroundColor.match(/\d+/g).slice(0, 3).map(Number) : null
    })
    expect(Math.min(...ground), 'the light page is painted on a light ground').toBeGreaterThan(200)
  })
})

test.describe('the served shell', () => {
  // The trailing slash is the preview server's: without it the root shell is served.
  for (const [route, want] of ROUTES.filter(([r]) => r !== '/home')) {
    test(`${route}: the HTML carries a static #boot-tabs with ${want || 'no'} tab current, before any script`, async ({ request }) => {
      const res = await request.get(`${route}/`)
      expect(res.status()).toBe(200)
      const html = await res.text()
      expect(html.match(/id="boot-tabs"/g) || []).toHaveLength(1)
      const nav = html.match(/<nav class="pnav-tabs" id="boot-tabs"[^>]*>[\s\S]*?<\/nav>/)[0]
      expect(nav).toMatch(/\binert\b/)
      expect([...nav.matchAll(/<span>([^<]+)<\/span>/g)].map((m) => m[1])).toEqual(['Tools', 'Discover', 'Dashboard', 'You'])
      const lit = [...nav.matchAll(/class="pnav-tab is-current" href="([^"]+)"/g)].map((m) => m[1])
      const href = { Tools: '/tools', Discover: '/discover', Dashboard: '/projects' }[want]
      expect(lit).toEqual(href ? [href] : [])
      expect(html).toContain("classList.add('has-tabbar')")
    })
  }

  test('with scripting off the bar is on screen at the foot at 390', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: PHONE, javaScriptEnabled: false })
    const page = await ctx.newPage()
    // go() waits for the route JavaScript draws, which never comes here: that is the point. The frame's goto is the plain load.
    await page.mainFrame().goto('/tools/')
    const bar = page.locator('#boot-tabs')
    await expect(bar).toBeVisible()
    const box = await bar.boundingBox()
    expect(box.y + box.height).toBeGreaterThan(PHONE.height - 2)
    await expect(bar.locator('.pnav-tab')).toHaveCount(4)
    await ctx.close()
  })

  test('after hydration the shell bar is adopted: one nav, no #boot-tabs, not inert', async ({ page }) => {
    await phone(page, '/tools')
    await expect(page.locator('nav.pnav-tabs')).toHaveCount(1)
    await expect(page.locator('#boot-tabs')).toHaveCount(0)
    const state = await page.locator('nav.pnav-tabs').evaluate((el) => ({ inert: el.inert, hidden: el.getAttribute('aria-hidden'), label: el.getAttribute('aria-label') }))
    expect(state).toEqual({ inert: false, hidden: null, label: 'App sections' })
    await expect(page.locator('nav.pnav-tabs').getByRole('link', { name: 'Discover', exact: true })).toBeEnabled()
    await expect(page.locator('html')).toHaveClass(/has-tabbar/)
  })
})

test.describe('768 and up', () => {
  for (const route of ['/home', '/tools', '/plans']) {
    test(`${route}: no bar and no has-tabbar flag at 768`, async ({ page }) => {
      watch(page, 'phone bar at 768')
      await page.setViewportSize({ width: 768, height: 1024 })
      await signIn(page, { plan: 'free', projects: [savedProject()] })
      await go(page, route)
      await expect(page.locator('nav.pnav-tabs')).toBeHidden()
      await expect(page.locator('html')).not.toHaveClass(/has-tabbar/)
    })
  }

  test('growing from 390 to 768 takes the bar and the flag away, and shrinking brings them back', async ({ page }) => {
    await phone(page, '/tools')
    await expect(page.locator('html')).toHaveClass(/has-tabbar/)
    await page.setViewportSize({ width: 768, height: 1024 })
    await expect(page.locator('nav.pnav-tabs')).toBeHidden()
    await expect(page.locator('html')).not.toHaveClass(/has-tabbar/)
    await page.setViewportSize(PHONE)
    await expect(page.locator('nav.pnav-tabs')).toBeVisible()
    await expect(page.locator('html')).toHaveClass(/has-tabbar/)
  })
})
