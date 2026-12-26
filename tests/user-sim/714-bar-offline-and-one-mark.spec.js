// THE BAR WHEN THINGS GO WRONG, and one mark for where you are.
//
// MUTATION: put React's lazy() back round the search window (the page is wiped), drop the
// .pnav-whynot line, or draw a dash on .pnav-tab.is-current: the matching test goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const find = (page) => page.locator('.pnav-find')

test.describe('the bar offline and while waiting', () => {
  test.beforeEach(async ({ page }) => { watch(page, 'someone on a poor connection') })

  for (const [width, height] of [[390, 664], [1440, 900]]) {
    test(`offline, the first search keeps the page and opens on reconnecting, ${width}`, async ({ page, context }) => {
      await page.setViewportSize({ width, height })
      // The early fetch never lands, as if the connection dropped before it.
      let held = true
      await page.route(/CommandPalette/, (route) => (held ? route.abort() : route.continue()))
      await go(page, '/create/palette')
      await context.setOffline(true)
      await find(page).click()
      const box = page.getByRole('dialog', { name: 'Search' })
      await expect(box).toContainText('You’re offline')
      await expect(page.locator('.pnav')).toBeVisible()
      await expect(page.locator('#main')).toBeAttached()
      await box.getByRole('button', { name: 'Close' }).click()
      await expect(box).toHaveCount(0)
      await expect(find(page)).toBeFocused()
      await find(page).click()
      held = false
      await context.setOffline(false)
      await expect(page.locator('.cp-input')).toBeFocused()
    })
  }

  test('a slow search shows its window at once', async ({ page }) => {
    let open
    const gate = new Promise((done) => { open = done })
    await page.route(/CommandPalette-.*\.js/, async (route) => { await gate; await route.continue() })
    await go(page, '/create/palette')
    await find(page).click()
    await expect(page.locator('.sw-panel')).toBeVisible()
    await expect(page.locator('.sw-panel')).toContainText('Opening search')
    open()
    await expect(page.locator('.cp-input')).toBeFocused()
    await expect(page.locator('.sw-panel')).toHaveCount(0)
  })

  test('offline, Log in looks asleep and says why when pressed', async ({ page, context }) => {
    await go(page, '/create/palette')
    await context.setOffline(true)
    const login = page.locator('.pnav-loginpill')
    await expect(login).toHaveCSS('opacity', '0.55')
    await login.click({ force: true })
    const why = page.locator('.pnav-whynot.is-shown')
    await expect(why).toContainText('Signing in')
    // Drawn, and on top of the connection notice that sits in the same place.
    expect(await why.evaluate((el) => { const r = el.getBoundingClientRect(); return !!document.elementFromPoint(r.left + 24, r.top + 24)?.closest('.pnav-whynot') })).toBe(true)
    await page.keyboard.press('Escape')
    await expect(why).toHaveCount(0)
  })

  // MUTATION: drop the pointer-events rule beside .pnav-loginpill in nav-bar.css: Plans' own rule swallows the press.
  test('offline on Plans, pressing Log in still says why', async ({ page, context }) => {
    watch(page, 'someone on Plans whose line dropped')
    await go(page, '/plans')
    await context.setOffline(true)
    const login = page.locator('.pnav-loginpill')
    await expect(login).toHaveAttribute('aria-disabled', 'true')
    const box = await login.boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.locator('.pnav-whynot.is-shown')).toBeVisible()
  })

  test('offline, an open menu still joins the bar and covers the notice', async ({ page, context }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    await context.setOffline(true)
    await expect(page.locator('.notice-stack')).toBeVisible()
    await page.locator('.pnav-dest-arrow[aria-label="Tools menu"]').click()
    // Read once the panel's own entrance has settled.
    await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('.mx-panel').getBoundingClientRect().top - document.querySelector('.pnav').getBoundingClientRect().bottom))).toBeLessThanOrEqual(1)
    const onTop = await page.evaluate(() => {
      const r = document.querySelector('.mx-panel').getBoundingClientRect()
      return !!document.elementFromPoint(r.left + r.width / 2, r.top + 12).closest('.mx-panel')
    })
    expect(onTop).toBe(true)
  })
})

test('one mark says where you are, at rest and scrolled', async ({ page }) => {
  watch(page, 'someone checking where they are')
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const [route, name] of [['/tools', 'Tools'], ['/plans', 'Plans'], ['/projects', 'Dashboard']]) {
    await go(page, route)
    for (const y of [0, 300]) {
      await page.evaluate((top) => window.scrollTo(0, top), y)
      const seen = await page.evaluate(() => {
        const lit = [...document.querySelectorAll('.pnav-dest.is-active')]
        const line = (el) => { const s = getComputedStyle(el); return s.textDecorationLine !== 'none' || parseFloat(s.borderBottomWidth) > 0 }
        return { names: lit.map((el) => el.querySelector('.pnav-label').textContent), lines: lit.flatMap((el) => [el, ...el.querySelectorAll('*')]).filter(line).length }
      })
      expect(seen, `${route} at ${y}`).toEqual({ names: [name], lines: 0 })
    }
  }
  await page.setViewportSize({ width: 390, height: 664 })
  const tab = page.locator('.pnav-tab.is-current')
  await expect(tab).toHaveCount(1)
  expect(await tab.evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none')
  expect(Number(await tab.evaluate((el) => getComputedStyle(el).fontWeight))).toBe(600)
})

test('Export offers a pill to press, and a Pro account sees one plan row', async ({ page }) => {
  watch(page, 'a Pro account on a phone')
  await signIn(page, { plan: 'pro', projects: 1 })
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/projects')
  await page.locator('.pnav-export').click()
  const cta = page.locator('.pnav-pop--export .pnav-pop-cta').first()
  await expect(cta).toBeVisible()
  await expect(cta).toHaveCSS('border-top-width', '1px')
  expect(await cta.evaluate((el) => el.offsetHeight)).toBe(44)
  await page.keyboard.press('Escape')
  await page.locator('.pnav-tab', { hasText: 'You' }).click()
  const sheet = page.locator('.mx-sheet--account')
  await expect(sheet.getByRole('link', { name: 'Manage plan' })).toBeVisible()
  await expect(sheet.getByRole('link', { name: 'Plans', exact: true })).toHaveCount(0)
  const rows = await sheet.locator('.pnav-sheet-row:visible, .pnav-pop-item:visible').evaluateAll((els) => [...new Set(els.map((el) => `${el.offsetHeight}/${getComputedStyle(el).fontSize}`))])
  expect(rows).toEqual(['48/15px'])
})

test('the phone account sheet holds the account\'s place while it loads', async ({ page }) => {
  watch(page, 'a signed-in visitor opening You before the account has answered')
  await page.addInitScript(() => localStorage.setItem('vs-session-hint', '1'))
  await signIn(page, { plan: 'free', projects: 1, authDelay: 6000 })
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/projects')
  await page.locator('.pnav-tab', { hasText: 'You' }).click()
  const sheet = page.locator('.mx-sheet--account')
  const wait = sheet.getByRole('status', { name: 'Loading your account' })
  await expect(wait).toBeVisible()
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const top = (await sheet.boundingBox()).y
  const heading = sheet.getByText('Learn and help')
  const from = (await heading.boundingBox()).y - (await sheet.boundingBox()).y
  await expect(sheet.getByRole('link', { name: 'Account and settings' })).toBeVisible({ timeout: 15_000 })
  await expect(wait).toHaveCount(0)
  const to = (await heading.boundingBox()).y - (await sheet.boundingBox()).y
  expect(Math.abs(to - from), 'the rows below move when the account arrives').toBeLessThanOrEqual(4)
  // The sheet stays the height it opened at, so nothing slides under a finger.
  expect(Math.abs((await sheet.boundingBox()).y - top)).toBeLessThanOrEqual(4)
  // The three themes stand in one tinted track, starting on the rows' edge.
  const track = sheet.locator('.theme-seg')
  expect(await track.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
  expect((await track.boundingBox()).x).toBe(16)
})

test('Tab goes down the phone account sheet in the order it is read', async ({ page }) => {
  watch(page, 'a keyboard user in the account sheet')
  await signIn(page, { plan: 'free', projects: 1 })
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/projects')
  await page.locator('.pnav-tab', { hasText: 'You' }).click()
  const sheet = page.locator('.mx-sheet--account')
  await expect(sheet.getByRole('link', { name: 'Account and settings' })).toBeVisible()
  const tops = await sheet.locator('.mx-sheet-scroll').evaluate((el) => [...el.querySelectorAll('a,button')].map((x) => Math.round(x.getBoundingClientRect().top)))
  expect(tops.length).toBeGreaterThan(6)
  expect(tops).toEqual([...tops].sort((a, b) => a - b))
  // Words, icons, lines and the theme track share the sheet's one left edge.
  const edges = await sheet.evaluate((el) => ['.pnav-pop-id .pnav-avatar, .pnav-pop-id', '.pnav-sheet-row svg', '.pnav-sheet-glabel', '.theme-seg'].map((q) => { const n = el.querySelector(q); return Math.round(n.getBoundingClientRect().left + parseFloat(getComputedStyle(n).paddingLeft) * (q === '.pnav-sheet-glabel' ? 1 : 0)) }))
  expect(new Set(edges).size, edges.join()).toBe(1)
})

test('search finds the guides and libraries the menus list', async ({ page }) => {
  watch(page, 'a visitor searching for a guide by name')
  await go(page, '/learn')
  await page.locator('.pnav-find').click()
  const box = page.getByRole('combobox')
  await box.fill('contrast')
  await expect(page.getByRole('group', { name: 'Guides' })).toContainText('Colour contrast and the WCAG thresholds')
  // Its exact name puts it first, above a tool that shares its words.
  await box.fill('modular type scales')
  await expect(page.getByRole('option').first()).toContainText(/modular type scales/i)
  await box.fill('palette library')
  await page.getByRole('group', { name: 'Libraries' }).getByRole('option', { name: /Palette Library/ }).click()
  await expect(page).toHaveURL(/\/discover\/palettes$/)
})

test('a tool that cannot be downloaded offline keeps the bar', async ({ page, context }) => {
  watch(page, 'someone opening a tool on a lost connection')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/palette')
  await context.setOffline(true)
  await page.evaluate(() => { window.history.pushState({}, '', '/create/alt-text'); window.dispatchEvent(new PopStateEvent('popstate')) })
  await expect(page.getByRole('heading', { name: /didn.t load/ })).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('nav.pnav')).toHaveCount(1)
  await expect(page.locator('.pnav-logo')).toBeVisible()
  await context.setOffline(false)
})

test('the bar keeps its search in one place from page to page', async ({ page }) => {
  watch(page, 'someone moving between Learn and Plans')
  await page.setViewportSize({ width: 1440, height: 900 })
  const at = []
  for (const route of ['/learn', '/plans']) { await go(page, route); at.push((await page.locator('.pnav-find').boundingBox()).x) }
  expect(at[0]).toBe(at[1])
})

// MUTATION: remove the holdKeys effect from PillNav: the first letters are lost.
test('search keeps what is typed while it loads', async ({ page }) => {
  watch(page, 'a fast typist on a slow line')
  await page.route(/CommandPalette[^/]*\.js/, async (route) => { await new Promise((done) => setTimeout(done, 1200)); await route.continue() })
  await go(page, '/learn')
  await page.keyboard.press('Control+k')
  await page.keyboard.type('contx', { delay: 40 })
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Enter')
  await page.keyboard.type('rast', { delay: 40 })
  await expect(page.locator('.cp-input')).toHaveValue('contrast')
  await expect(page).toHaveURL(/\/learn$/)
})

// MUTATION: drop the padding from .sw-note button: Reload is a circle its word does not fit.
for (const width of [390, 1440]) {
  test(`when search cannot download, Reload is a whole button, ${width}`, async ({ page }) => {
    watch(page, 'someone whose search did not arrive')
    await page.setViewportSize({ width, height: 664 })
    await page.route(/CommandPalette[^/]*\.js/, (route) => route.abort())
    await go(page, '/learn')
    await page.locator('.pnav-find').click()
    const reload = page.getByRole('dialog', { name: 'Search' }).getByRole('button', { name: 'Reload', exact: true })
    await expect(reload).toBeVisible()
    const room = await reload.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); const t = r.getBoundingClientRect(), b = el.getBoundingClientRect(); return Math.min(t.left - b.left, b.right - t.right) })
    expect(room).toBeGreaterThanOrEqual(16)
  })
}

// MUTATION: drop the sort by menuPlace in CommandPalette: Semantic comes before Gradient.
test('search lists the tools in the order the Tools menu shows them', async ({ page }) => {
  watch(page, 'someone who knows the menu')
  await go(page, '/learn')
  await page.locator('.pnav-find').click()
  const names = page.getByRole('group', { name: 'All tools' }).getByRole('option')
  await expect(names.first()).toBeVisible()
  const listed = await names.allInnerTexts()
  const at = ['Palette', 'Gradient', 'Contrast', 'Tint', 'Semantic'].map((n) => listed.findIndex((t) => t.trim().startsWith(n)))
  expect(at).toEqual([...at].sort((a, b) => a - b))
  expect(at[0]).toBe(0)
})

// MUTATION: make holdKeys stop on every press: what follows the click is lost.
// MUTATION: return `release` from holdKeys: the second opening starts with "ab".
test('a press inside search as it loads keeps the typing, and closing it forgets the typing', async ({ page }) => {
  watch(page, 'someone who clicks the field before it is ready')
  let arrive
  const ready = new Promise((done) => { arrive = done })
  await page.route(/CommandPalette[^/]*\.js/, async (route) => { await ready; await route.continue() })
  await go(page, '/learn')
  const field = page.locator('.cp-input')
  await page.locator('.pnav-find').click()
  await page.keyboard.type('ab')
  await page.keyboard.press('Escape')
  await expect(page.locator('.sw-panel')).toHaveCount(0)
  await page.locator('.pnav-find').click()
  await page.locator('.sw-top').click()
  await page.keyboard.type('tint')
  arrive()
  await expect(field).toHaveValue('tint')
  await page.keyboard.press('Escape')
  await expect(field).toHaveCount(0)
  await page.locator('.pnav-find').click()
  await expect(field).toHaveValue('')
})

// MUTATION: drop the 374px rule in v3-palette.css: the fourth suggestion sits alone on a second line.
test('at 320 the suggestions in search stay on one line', async ({ page }) => {
  watch(page, 'someone on the narrowest phone')
  await page.setViewportSize({ width: 320, height: 640 })
  await go(page, '/learn')
  await page.locator('.pnav-find').click()
  await expect(page.locator('.cp-try-btn:visible')).toHaveCount(3)
  const tops = await page.locator('.cp-try-btn:visible').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().top))
  expect(new Set(tops).size).toBe(1)
})

// MUTATION: draw the plan row in PillNav only once the plan is known: Learn moves by a row.
test('in the phone account sheet nothing moves when the plan arrives', async ({ page }) => {
  watch(page, 'a Free member whose plan is slow')
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free', slowReads: [{ path: 'users/test-uid-free', hold: true }] })
  await go(page, '/discover')
  await expect(page.locator('.pnav-avatar-btn')).toBeVisible()
  await page.locator('.pnav-tab', { hasText: 'You' }).click()
  const sheet = page.locator('.mx-sheet--account')
  const top = () => sheet.getByRole('link', { name: 'Learn', exact: true }).evaluate((el) => el.offsetTop)
  await expect(sheet.locator('a[href="/plans"]')).toHaveText(['Plans'])
  const before = await top()
  await page.evaluate(() => window.__UIL4B_TEST_HOLD__.release())
  await expect(sheet.locator('a[href="/plans"]')).toHaveText(['See what Pro adds'])
  expect(await top()).toBe(before)
})
