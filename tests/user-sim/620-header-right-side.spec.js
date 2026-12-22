// THE HEADER: pages on the left, search, Export and you on the right.
//
// MUTATION: set the fold back to 1100, drop `flex: 0 0 auto` from .pnav-act, or
// remove the data-page-search watcher: the matching test goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

// What is showing in the bar, left to right.
const bar = (page) => page.locator('.pnav-inner').evaluate((el) => {
  const shown = (n) => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden'
  const name = (n) => (n.matches('.pnav-logo') ? 'logo' : n.getAttribute('aria-label') || n.innerText.trim())
  return [...el.querySelectorAll('a[href], button')].filter((n) => shown(n) && !n.closest('.pnav-pop'))
    .map((n) => { const r = n.getBoundingClientRect(); return { name: name(n), left: r.left, right: r.right, width: r.width, height: r.height, text: n.innerText.trim(), tall: n.querySelector('.pnav-label')?.getBoundingClientRect().height || 0 } })
})

const WIDTHS = [320, 360, 390, 768, 999, 1000, 1024, 1440, 1920]
const expected = (width, you) => {
  const right = ['Search tools and guides', 'Export', you]
  if (width < 768) return ['logo', ...right]
  const left = width >= 1000
    ? ['Tools', 'Tools menu', 'Discover', 'Discover menu', 'Learn', 'Learn menu', 'Plans', 'Dashboard']
    : ['Tools', 'Tools menu', 'Discover', 'Discover menu', 'Dashboard', 'More']
  return ['logo', ...left, ...right]
}

async function checkWidths(page, you) {
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 })
      const at = `${theme} at ${width}`
      await expect.poll(async () => (await bar(page)).map((n) => n.name), { message: at }).toEqual(expected(width, you))
      const items = await bar(page)
      items.forEach((item, i) => {
        expect(item.width, `${at}: ${item.name} width`).toBeGreaterThanOrEqual(44)
        expect(item.height, `${at}: ${item.name} height`).toBeGreaterThanOrEqual(43.5)
        expect(item.tall, `${at}: ${item.name} wraps`).toBeLessThanOrEqual(21)
        expect(item.right, `${at}: ${item.name} off screen`).toBeLessThanOrEqual(width + 0.5)
        if (i) expect(item.left, `${at}: ${item.name} overlaps ${items[i - 1].name}`).toBeGreaterThanOrEqual(items[i - 1].right - 0.5)
      })
      // "You" is flush with the page margin (the avatar's 36px circle, not its 44px box).
      const margin = width >= 1100 ? Math.max(32, (width - 1680) / 2) : width >= 768 ? 24 : 16
      const edge = items.at(-1).right - (you === 'Log in' ? 0 : 4)
      expect(Math.abs(width - edge - margin), `${at}: margin ${width - edge}`).toBeLessThanOrEqual(1)
      const search = items.find((n) => n.name === 'Search tools and guides')
      expect(search.text, `${at}: search word`).toBe(width >= 1000 ? 'Search' : '')
      expect(items.find((n) => n.name === 'Export').text, `${at}: Export word`).toBe('Export')
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${at}: side scroll`).toBeLessThanOrEqual(0)
    }
  }
}

test.describe('header right side', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'someone using the header') })

  for (const who of ['signed out', 'free', 'pro']) {
    test(`every width folds as specified, ${who}`, async ({ page }) => {
      test.setTimeout(60_000)
      if (who !== 'signed out') await signIn(page, { plan: who, projects: 1 })
      await go(page, '/create/palette')
      await checkWidths(page, who === 'signed out' ? 'Log in' : 'Account and settings')
    })
  }

  test('the account slot keeps its size while the account is resolving', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('vs-session-hint', '1'))
    await signIn(page, { plan: 'free' })
    await go(page, '/create/palette')
    const box = await page.locator('.pnav-avatar-btn').boundingBox()
    expect([box.width, box.height]).toEqual([44, 44])
  })

  test('Dashboard is the current page on the projects list and inside a project', async ({ page }) => {
    await signIn(page, { plan: 'free', projects: 2 })
    for (const [url, current] of [['/projects', 'page'], ['/projects/seed-2', 'location']]) {
      await go(page, url)
      await expect(page.locator('.pnav-dests').getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', current)
    }
  })

  test('with no work, Export opens a popover by click and keyboard, and closes', async ({ page }) => {
    await go(page, '/projects')
    const button = page.locator('.pnav-export')
    const pop = page.locator('#pnav-export-pop')
    await button.click()
    await expect(pop).toContainText('Open a project to export it')
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await page.mouse.click(700, 500)
    await expect(pop).toHaveCount(0)
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(pop).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(pop).toHaveCount(0)
    await expect(button).toBeFocused()
    await button.click()
    await pop.getByRole('link', { name: 'Open Palette' }).click()
    await expect(page).toHaveURL(/\/create\/palette$/)
    await expect(pop).toHaveCount(0)
    await go(page, '/create/file-converter')
    await button.click()
    await pop.getByRole('link', { name: 'Go to your dashboard' }).click()
    await expect(page).toHaveURL(/\/projects$/)
  })

  test('on a phone the popover is a sheet that Back closes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 })
    await go(page, '/create/palette')
    await go(page, '/projects')
    await page.locator('.pnav-export').click()
    const pop = page.locator('#pnav-export-pop')
    await expect(pop).toBeVisible()
    await expect.poll(async () => Math.round((await pop.boundingBox()).y + (await pop.boundingBox()).height)).toBe(600)
    await page.goBack()
    await expect(pop).toHaveCount(0)
    await expect(page.locator('.pnav-export'), 'Back hands focus to the button that opened it').toBeFocused()
    await expect(page).toHaveURL(/\/projects$/)
  })

  test("search waits for the page's own search box to scroll away, and moves nothing", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 })
    await go(page, '/create/file-converter')
    const search = page.locator('.pnav-find')
    await expect(search).toBeVisible()
    const where = async () => (await page.locator('.pnav-export').boundingBox()).x
    const x = await where()
    await page.evaluate(() => {
      const box = document.createElement('div')
      box.setAttribute('data-page-search', '')
      box.style.cssText = 'position:absolute;top:200px;left:0;width:300px;height:44px'
      document.body.style.minHeight = '3000px'
      document.body.appendChild(box)
    })
    await expect(search).toBeHidden()
    expect(await where()).toBe(x)
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('dialog', { name: /search/i })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.evaluate(() => window.scrollTo(0, 600))
    await expect(search).toBeVisible()
    // Held while it has focus, gone once focus leaves.
    await search.focus()
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    await expect(search).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(search).toBeHidden()
  })

  test('tab order is the drawn order', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 })
    await go(page, '/create/palette')
    await page.locator('.pnav-logo').focus()
    for (const name of expected(1440, 'Log in').slice(1)) {
      await page.keyboard.press('Tab')
      const got = await page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.innerText.trim())
      expect(got).toBe(name)
    }
  })
})

test('on a phone the open sheets cover the bottom bar, so their last row can be tapped', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/projects')
  for (const [button, sheet] of [['.pnav-export', '#pnav-export-pop'], ['.pnav-avatar-btn', '#pnav-account-pop']]) {
    await page.locator(button).click()
    const reached = await page.locator(sheet).evaluate((el) => {
      el.scrollTop = el.scrollHeight
      const last = [...el.querySelectorAll('a, button')].filter((n) => n.getClientRects().length).at(-1)
      const r = last.getBoundingClientRect()
      return last.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })
    expect(reached, `${sheet}: the last row is on top`).toBe(true)
    await page.keyboard.press('Escape')
  }
})

test.describe('on a phone, the dimmed page behind a sheet', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })
  for (const [name, path, button, sheet] of [
    ['Export', '/discover', '.pnav-export', '#pnav-export-pop'],
    ['account', '/learn', '.pnav-avatar-btn', '#pnav-account-pop'],
  ]) {
    test(`${name}: a tap closes the sheet and never reaches the link underneath`, async ({ page }) => {
      await signIn(page, { plan: 'free', projects: 1 })
      await go(page, path)
      // Put a real link of the page under the point that will be tapped.
      const at = { x: 195, y: 130 }
      await page.evaluate(() => window.scrollTo(0, 600))
      await page.evaluate(({ x, y }) => {
        const a = document.createElement('a')
        a.href = '/plans'
        a.id = 'under'
        a.textContent = 'under'
        a.style.cssText = `position:fixed;left:${x - 60}px;top:${y - 25}px;width:120px;height:50px;z-index:1`
        a.addEventListener('click', () => { window.__under = true })
        document.querySelector('#main').append(a)
      }, at)
      expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).id, at), 'control: the link is what a tap would hit').toBe('under')
      await page.locator(button).tap()
      await expect(page.locator(sheet)).toBeVisible()
      await page.touchscreen.tap(at.x, at.y)
      await expect(page.locator(sheet)).toHaveCount(0)
      await page.waitForTimeout(400)
      expect(await page.evaluate(() => !!window.__under), 'the link underneath was pressed').toBe(false)
      expect(new URL(page.url()).pathname).toBe(path)
      await expect(page.locator(button)).toBeFocused()
    })
  }
})

for (const width of [390, 1440]) {
  test(`nothing in the header moves when the account arrives, at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await signIn(page, { plan: 'free', projects: 1 })
    await go(page, '/learn')
    await signIn(page, { plan: 'free', projects: 1, authDelay: 2500 })
    await page.goto('/learn', { waitUntil: 'domcontentloaded' })
    const at = () => page.evaluate(() => ['.pnav-find', '.pnav-export'].map((s) => document.querySelector(s).getBoundingClientRect().x))
    await expect(page.locator('.pnav-avatar-slot'), 'control: the account is still loading').toBeVisible()
    const waiting = await at()
    await expect(page.locator('.pnav-avatar-btn')).toBeVisible()
    expect(await at()).toEqual(waiting)
  })
}

for (const width of [390, 1440]) {
  test(`when work arrives with the Export popover open, focus moves to Export, at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    let release
    const gate = new Promise((r) => { release = r })
    await page.route(/\/assets\/.*Palette.*\.js/i, async (route) => { await gate; await route.continue() })
    await page.goto('/create/palette', { waitUntil: 'domcontentloaded' })
    await page.locator('.pnav-export').click()
    const pop = page.locator('#pnav-export-pop')
    await expect(pop).toBeVisible()
    await pop.getByRole('link').first().focus()
    release()
    await expect(page.locator('.pnav-export.is-live')).toBeVisible()
    await expect(pop).toHaveCount(0)
    await expect(page.locator('.pnav-export')).toBeFocused()
  })
}

test('on a phone the theme buttons in the account sheet are 44 tall', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/learn')
  await page.locator('.pnav-avatar-btn').click()
  const buttons = page.locator('#pnav-account-pop .theme-seg-btn')
  await expect(buttons).toHaveCount(3)
  // The sheet scales up as it opens, so wait for the settled size.
  for (const b of await buttons.all()) await expect.poll(async () => (await b.boundingBox()).height).toBeGreaterThanOrEqual(43.9)
})
