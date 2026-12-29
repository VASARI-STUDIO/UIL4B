// A TOOL'S BACK CONTROL RETURNS TO WHERE THE TOOL WAS OPENED, AND BROWSER BACK RESTORES SCROLL.
//
//   /tools?q=pal    -> tool -> its Back control: /tools?q=pal, the opened row focused, the list in view
//   Home tool index -> tool -> its Back control: "Back to Home", and Home at the scroll it was left at
//   /discover       -> tool -> its Back control: "Back to Discover"
//   a tool opened directly: "Back to all tools" goes to /tools
//   browser Back restores the scroll of the page left; a plain forward link starts at the top
//   a wheel scroll right after Back is not undone by the restore
//   a tampered sessionStorage origin (off-site, javascript:, a bad query) falls back to /tools
//
// Run at 390, 768 and 1440.
//
// MUTATIONS (each turns the test named red):
//   ToolBack ignores the recorded origin (always /tools)          -> the three "Back control" tests
//   recordOrigin never called in App.jsx                          -> the three "Back control" tests
//   placeLabel allows any path / clean() lets a bad query through -> "a tampered origin"
//   remove the `stop` listener in restoreScroll's onInput (App)   -> "a wheel scroll right after Back"
//   App resets to the top on POP again                            -> "browser Back restores scroll"
//   App skips the top reset on a plain forward link               -> "a plain forward link starts at the top"
//   drop `state={{ navRestore }}` from ToolBack                   -> the Home scroll check
//   drop focus() in ToolsMap's restore, or the POP guard on it     -> "/tools?q=pal ... row focused"
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, restingScrollY, watch } from './helpers.js'

const TOOL = '/create/gradient/'
const ROWS = '[data-tool-row]'
// Named "All tools" when there is nowhere else to go back to, "Back to <place>" otherwise.
const back = (page) => page.getByRole('link', { name: /^(Back to |All tools$)/ }).first()
const scrollY = (page) => page.evaluate(() => Math.max(window.scrollY, document.querySelector('.main')?.scrollTop || 0))
const pathAndSearch = (page) => { const u = new URL(page.url()); return u.pathname.replace(/\/$/, '') + u.search }

for (const width of [390, 768, 1440]) {
  test.describe(`Back to where a tool was opened at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } })

    // The palette tool keeps its Back control in the overflow menu below 1440 (see the test.fail at the end),
    // so the narrow widths search for the gradient tool, whose Back control is always on the bar.
    const Q = width >= 1440 ? 'pal' : 'gradi'
    test('/tools?q=pal -> tool -> Back control: the same search', async ({ page }) => {
      watch(page, 'a visitor searching for a tool')
      await go(page, `/tools/?q=${Q}`)
      const row = page.locator(ROWS).first()
      await expect(row).toBeVisible()
      await row.click()
      await expect(page).toHaveURL(/\/create\//)
      await expect(back(page)).toHaveAccessibleName('Back to Tools')
      await back(page).click()
      await expect.poll(() => pathAndSearch(page)).toBe(`/tools?q=${Q}`)
      await expect(page.getByRole('searchbox', { name: 'Find a tool' })).toHaveValue(Q)
    })

    // KNOWN PRODUCT GAP (expected to fail): ToolsMap focuses the opened row only on a history POP, and the
    // Back control is a Link (PUSH). Remove test.fail() when ToolsMap restores focus for the Back control too.
    test('the Back control puts focus on the row that was opened', async ({ page }) => {
      await go(page, `/tools/?q=${Q}`)
      const row = page.locator(ROWS).first()
      const id = await row.getAttribute('data-tool-row')
      await row.click()
      await expect(page).toHaveURL(/\/create\//)
      await back(page).click()
      await expect.poll(() => pathAndSearch(page)).toBe(`/tools?q=${Q}`)
      await expect(page.locator(`[data-tool-row="${id}"]`), 'the row that was opened has focus').toBeFocused({ timeout: 2500 })
    })

    // KNOWN PRODUCT GAP (expected to fail): in the palette tool's overflow menu, Back is a fixed navigate('/tools').
    test('palette: the overflow-menu Back returns to the origin', async ({ page }) => {
      test.skip(width >= 1440, 'the Back control is on the bar at 1440')
      await go(page, '/tools/?q=pal')
      await page.locator('[data-tool-row="palette"]').click()
      await expect(page).toHaveURL(/\/create\/palette/)
      await page.getByRole('button', { name: 'More tools', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Back to Tools' }).click()
      await expect.poll(() => pathAndSearch(page), { timeout: 2500 }).toBe('/tools?q=pal')
    })

    test('/tools down a long list -> tool -> Back control: the list is where it was left', async ({ page }) => {
      watch(page, 'a visitor deep in the tools list')
      await go(page, '/tools/')
      const last = page.locator(ROWS).last()
      await last.scrollIntoViewIfNeeded()
      const y0 = await restingScrollY(page, 'the tools list')
      expect(y0, 'the list is longer than the screen').toBeGreaterThan(200)
      const id = await last.getAttribute('data-tool-row')
      await last.click()
      await expect(page).toHaveURL(/\/create\//)
      await back(page).click()
      await expect.poll(() => pathAndSearch(page)).toBe('/tools')
      await expect(page.locator(`[data-tool-row="${id}"]`)).toBeInViewport()
      expect(await scrollY(page), 'not reset to the top').toBeGreaterThan(200)
    })

    test('Home tool index -> tool -> Back control: "Back to Home", at the scroll it was left at', async ({ page }) => {
      watch(page, 'a visitor on the home page')
      await go(page, '/')
      await homeSectionsLoaded(page)
      // Lenis (the smooth scroll) mounts in an idle callback, up to 2s after the page. Taking over
      // while this test scrolls and measures is what once left the position never at rest on a slow
      // runner, so let it mount first. It stamps `lenis` on <html> as it starts.
      await expect(page.locator('html.lenis')).toBeAttached({ timeout: 10000 })
      const open = page.locator('#try-index .mv-row a, .pho-rest a').first() // the phone lists its tools in .pho-rest
      await open.scrollIntoViewIfNeeded() // so the click itself does not move the page
      const y0 = await restingScrollY(page, 'the home page')
      expect(y0).toBeGreaterThan(300)
      await open.click()
      await expect(page).toHaveURL(/\/create\//)
      await expect(back(page)).toHaveAccessibleName('Back to Home')
      await back(page).click()
      await expect.poll(() => pathAndSearch(page)).toBe('')
      await expect.poll(() => scrollY(page), { timeout: 5000, message: 'Home is back near where it was left' }).toBeGreaterThan(y0 - 60)
      await expect.poll(async () => Math.abs((await scrollY(page)) - y0), { timeout: 5000, message: 'home after Back' }).toBeLessThan(60)
      await page.waitForTimeout(600)
      expect(Math.abs((await scrollY(page)) - y0), 'and it stays there').toBeLessThan(60)
    })

    test('/discover -> tool -> Back control: "Back to Discover"', async ({ page }) => {
      watch(page, 'a visitor browsing Discover')
      await go(page, '/discover/')
      await page.locator('a.srf-td-l[href^="/create/gradient"]').first().click()
      await expect(page).toHaveURL(/\/create\/gradient/)
      await expect(back(page)).toHaveAccessibleName('Back to Discover')
      await back(page).click()
      await expect.poll(() => pathAndSearch(page)).toBe('/discover')
    })

    test('a tool opened directly: "Back to all tools" goes to /tools', async ({ page }) => {
      watch(page, 'a visitor following a shared tool link')
      await go(page, TOOL)
      await expect(back(page)).toHaveAccessibleName('All tools')
      await back(page).click()
      await expect.poll(() => pathAndSearch(page)).toBe('/tools')
    })

    test('browser Back restores the scroll of the page left; a plain forward link starts at the top', async ({ page }) => {
      watch(page, 'a visitor moving between two long pages')
      await go(page, '/')
      await homeSectionsLoaded(page)
      const all = page.locator('#try-index .mv-more-h a, .pho-rest .pho-link')
      await all.scrollIntoViewIfNeeded() // so the click itself does not move the page
      const y0 = await restingScrollY(page, 'the home page')
      expect(y0).toBeGreaterThan(300)
      await all.click()
      await expect.poll(() => pathAndSearch(page)).toBe('/tools')
      await expect(page.locator(ROWS).first()).toBeVisible()
      expect(await restingScrollY(page, 'a page opened by a plain link'), 'a forward link starts at the top').toBeLessThan(5)
      await page.locator(ROWS).last().scrollIntoViewIfNeeded()
      const y1 = await restingScrollY(page, 'the tools list')
      expect(y1).toBeGreaterThan(200)
      await page.goBack()
      await expect.poll(() => pathAndSearch(page)).toBe('')
      await expect.poll(() => scrollY(page), { timeout: 5000 }).toBeGreaterThan(y0 - 60)
      await expect.poll(async () => Math.abs((await scrollY(page)) - y0), { timeout: 5000, message: 'home after browser Back' }).toBeLessThan(60)
      await page.waitForTimeout(600)
      expect(Math.abs((await scrollY(page)) - y0), 'and it stays there').toBeLessThan(60)
      await page.goForward()
      await expect.poll(() => pathAndSearch(page)).toBe('/tools')
      await expect.poll(() => scrollY(page), { timeout: 5000, message: 'forward returns to the saved position' }).toBeGreaterThan(y1 - 60)
    })

    test('a wheel scroll right after Back is not snapped back', async ({ page }) => {
      watch(page, 'a visitor who scrolls the moment they arrive')
      await go(page, '/tools/')
      const last = page.locator(ROWS).last()
      await last.scrollIntoViewIfNeeded()
      const y0 = await restingScrollY(page, 'the tools list')
      expect(y0).toBeGreaterThan(200)
      await last.click()
      await expect(page).toHaveURL(/\/create\//)
      await back(page).click()
      // No wait: the wheel lands inside the restore window.
      await page.waitForURL(/\/tools\/?$/)
      await page.mouse.move(width / 2, 300)
      await page.mouse.wheel(0, -(y0 + 400))
      await page.waitForTimeout(150)
      const after = await restingScrollY(page, 'the page after the visitor scrolled')
      await page.waitForTimeout(900) // longer than the restore window
      const later = await scrollY(page)
      expect(Math.abs(later - after), 'nothing pulled the page back after the visitor scrolled').toBeLessThan(3)
      expect(later, 'the visitor scroll up was not undone').toBeLessThan(y0 - 100)
    })
  })
}

test.describe('a tampered origin falls back to /tools', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  const KEY = 'uil4b:origin:/create/gradient'

  // A reload keeps sessionStorage and is not a fresh visit, so the stored value is what the Back control reads.
  async function reloadWith(page, value) {
    await go(page, TOOL)
    await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEY, value])
    await page.reload()
    await expect(back(page)).toBeVisible()
  }

  test('a stored valid origin is used (control for the cases below)', async ({ page }) => {
    await reloadWith(page, JSON.stringify({ path: '/tools', search: '?q=pal', hash: '' }))
    await expect(back(page)).toHaveAccessibleName('Back to Tools')
    await expect(back(page)).toHaveAttribute('href', '/tools?q=pal')
  })

  for (const path of ['//evil.example', 'javascript:alert(1)', 'https://evil.example/tools', '/\\evil.example']) {
    test(`path ${path} falls back to /tools with no off-site request`, async ({ page }) => {
      const offsite = []
      page.on('request', (r) => { if (/evil\.example/.test(r.url())) offsite.push(r.url()) })
      await reloadWith(page, JSON.stringify({ path, search: '', hash: '' }))
      await expect(back(page)).toHaveAccessibleName('All tools')
      await expect(back(page)).toHaveAttribute('href', '/tools')
      await back(page).click()
      await expect.poll(() => new URL(page.url()).pathname.replace(/\/$/, '')).toBe('/tools')
      expect(new URL(page.url()).hostname).not.toMatch(/evil/)
      expect(offsite).toEqual([])
    })
  }

  test('an allowed path with an off-site query keeps the path and drops the query', async ({ page }) => {
    await reloadWith(page, JSON.stringify({ path: '/tools', search: 'https://evil.example', hash: '#x' }))
    await expect(back(page)).toHaveAttribute('href', '/tools#x')
  })

  test('a stored value that is not JSON falls back to /tools', async ({ page }) => {
    await reloadWith(page, '{not json')
    await expect(back(page)).toHaveAttribute('href', '/tools')
  })
})
