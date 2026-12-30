// THE HEADER: pages on the left, search, Export and you on the right.
//
// MUTATION: set the fold back to 1100, drop `flex: 0 0 auto` from .pnav-act, or
// remove the data-page-search watcher: the matching test goes red.
import { test, expect } from './base.js'
import { go, goRaw, signIn, watch } from './helpers.js'

// What is showing in the bar, left to right.
const bar = (page) => page.locator('.pnav-inner').evaluate((el) => {
  const shown = (n) => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden'
  const name = (n) => (n.matches('.pnav-logo') ? 'logo' : n.getAttribute('aria-label') || n.innerText.trim())
  return [...el.querySelectorAll('a[href], button')].filter((n) => shown(n) && !n.closest('.pnav-pop'))
    .map((n) => { const r = n.getBoundingClientRect(); return { name: name(n), left: r.left, right: r.right, width: r.width, height: r.height, text: n.innerText.trim(), tall: n.querySelector('.pnav-label')?.getBoundingClientRect().height || 0 } })
})

const WIDTHS = [320, 360, 390, 768, 999, 1000, 1024, 1440, 1920]
// Signed in, the search finds saved projects too, and says so.
const searchName = (you) => (you === 'Log in' ? 'Search tools and guides' : 'Search tools and projects')
const expected = (width, you) => {
  const right = [searchName(you), 'Export', you]
  if (width < 768) return ['logo', ...right]
  const left = ['Tools', 'Tools menu', 'Discover', 'Discover menu', 'Learn', 'Learn menu', 'Plans', 'Dashboard']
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
        expect(item.width, `${at}: ${item.name} width`).toBeGreaterThanOrEqual(item.name.endsWith(' menu') ? 28 : 44)
        expect(item.height, `${at}: ${item.name} height`).toBeGreaterThanOrEqual(43.5)
        expect(item.tall, `${at}: ${item.name} wraps`).toBeLessThanOrEqual(21)
        expect(item.right, `${at}: ${item.name} off screen`).toBeLessThanOrEqual(width + 0.5)
        if (i) expect(item.left, `${at}: ${item.name} overlaps ${items[i - 1].name}`).toBeGreaterThanOrEqual(items[i - 1].right - 0.5)
      })
      // "You" is flush with the page margin (the avatar's 32px disc, not its 44px box).
      const margin = width >= 1100 ? Math.max(32, (width - 1680) / 2) : width >= 768 ? 24 : 16
      const edge = items.at(-1).right - (you === 'Log in' ? 0 : 6)
      expect(Math.abs(width - edge - margin), `${at}: margin ${width - edge}`).toBeLessThanOrEqual(1)
      const search = items.find((n) => n.name === searchName(you))
      expect(search.text, `${at}: search word`).toContain(width >= 1100 ? searchName(you) : '')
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
    await expect(pop).toContainText('Start with a palette, then export it')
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

  // MUTATION: drop the short-screen block from nav-bar.css: the bar is 0 tall.
  test('on a short screen the tabs keep their height at the foot of the page', async ({ page }) => {
    // Palette on its side gives the tabs' room to the colours, so that shape is read on Type scale.
    for (const [width, height, route] of [[720, 450, '/create/type-scale'], [390, 440, '/create/type-scale'], [390, 440, '/create/palette']]) {
      await page.setViewportSize({ width, height })
      await go(page, route)
      const tabs = await page.locator('.pnav-tab').evaluateAll((els) => els.map((el) => ({
        tall: el.getBoundingClientRect().height,
        clear: el.querySelector('span').getBoundingClientRect().top >= el.querySelector('svg').getBoundingClientRect().bottom,
      })))
      expect(tabs.length).toBe(4)
      for (const tab of tabs) expect(tab, `${width}x${height}`).toEqual({ tall: 64, clear: true })
    }
  })

  // MUTATION: drop the phone branch from toggleMenu in PillNav: the circle opens its own pop-up.
  test('on a phone the account circle and the You tab open the same sheet', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await signIn(page, { plan: 'pro', projects: 1 })
    await go(page, '/create/palette')
    const sheet = page.locator('.mx-sheet--account:not([data-closing])')
    const circle = page.getByRole('button', { name: 'Account and settings', exact: true })
    await circle.click()
    await expect(sheet).toBeVisible()
    await expect(page.locator('#pnav-account-pop')).toHaveCount(0)
    const first = await sheet.innerText()
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(circle).toBeFocused()
    await page.locator('.pnav-tab', { hasText: 'You' }).click()
    await expect(sheet).toBeVisible()
    expect(await sheet.innerText()).toBe(first)
  })

  // MUTATION: put (pointer:coarse) back out of the account sizes in nav-bar.css.
  test('on a touch tablet every account control is 44px tall', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true })
    const page = await context.newPage()
    watch(page, 'someone on a tablet')
    await signIn(page, { plan: 'free', projects: 1 })
    await go(page, '/create/palette')
    await page.getByRole('button', { name: 'Account and settings', exact: true }).click()
    const tall = await page.locator('#pnav-account-pop :is(a, button):visible').evaluateAll((els) => els.map((el) => el.offsetHeight))
    expect(tall.length).toBeGreaterThan(5)
    expect(Math.min(...tall)).toBeGreaterThanOrEqual(44)
    await context.close()
  })

  test("the bar's search shows on the homepage from the start", async ({ page }) => {
    for (const width of [390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      await go(page, '/home')
      await expect(page.locator('.pnav-find'), `${width}`).toBeVisible()
    }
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
  for (const [button, sheet] of [['.pnav-export', '#pnav-export-pop'], ['.pnav-avatar-btn', '.mx-sheet--account .mx-sheet-scroll']]) {
    await page.locator(button).click()
    await expect.poll(() => page.locator(sheet).evaluate((el) => el.closest('.pnav-pop, .mx-sheet').getAnimations().filter((a) => a.playState === 'running').length)).toBe(0)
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
    await goRaw(page, '/learn')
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
    await goRaw(page, '/create/palette')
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

test('on a phone a tap above the account sheet closes it and stays on the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/learn')
  await page.locator('.pnav-avatar-btn').click()
  const sheet = page.locator('.mx-sheet--account')
  await expect(sheet).toBeVisible()
  await expect.poll(async () => (await sheet.boundingBox()).y).toBeLessThan(400)
  await page.mouse.click(40, 8)
  await expect(sheet).toHaveCount(0)
  expect(new URL(page.url()).pathname).toBe('/learn')
  await expect(page.locator('.pnav-avatar-btn')).toBeFocused()
})

test('on a phone the theme buttons in the account sheet are 44 tall', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/learn')
  await page.locator('.pnav-avatar-btn').click()
  const buttons = page.locator('.mx-sheet--account .theme-seg-btn')
  await expect(buttons).toHaveCount(3)
  // The sheet slides up as it opens, so wait for it to settle.
  await expect.poll(() => page.locator('.mx-sheet--account').evaluate((el) => el.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0)
  for (const b of await buttons.all()) await expect.poll(async () => (await b.boundingBox()).height).toBeGreaterThanOrEqual(43.9)
  // The track grows with them, so the chosen button never hangs out of it.
  const track = await page.locator('.mx-sheet--account .theme-seg').boundingBox()
  for (const b of await buttons.all()) {
    const box = await b.boundingBox()
    expect(box.y).toBeGreaterThanOrEqual(track.y)
    expect(box.y + box.height).toBeLessThanOrEqual(track.y + track.height)
  }
})

test.describe('the bar on a tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true })
  test('the words are evenly spaced, and each arrow is 44 wide', async ({ page }) => {
    await go(page, '/create/palette')
    const gaps = await page.locator('.pnav-dest').evaluateAll((els) => els.map((el) => {
      const box = el.getBoundingClientRect()
      const word = el.querySelector('.pnav-label').getBoundingClientRect()
      const end = (el.querySelector('.pnav-chev') || el.querySelector('.pnav-label')).getBoundingClientRect()
      return Math.abs((word.left - box.left) - (box.right - end.right))
    }))
    for (const gap of gaps) expect(gap, 'space before the word against space after it').toBeLessThanOrEqual(3)
    const next = await page.locator('.pnav-dest').evaluateAll((els) => els.slice(1).map((el, i) => {
      const last = els[i].querySelector('.pnav-chev') || els[i].querySelector('.pnav-label')
      return el.querySelector('.pnav-label').getBoundingClientRect().left - last.getBoundingClientRect().right
    }))
    expect(Math.max(...next) - Math.min(...next), `the gaps between items: ${next}`).toBeLessThanOrEqual(3)
    for (const arrow of await page.locator('.pnav-dest-arrow').all()) expect((await arrow.boundingBox()).width).toBeGreaterThanOrEqual(44)
  })
})

test('a menu word with an arrow is marked as one whole item, and the arrow by itself', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await go(page, '/create/palette')
  await page.locator('.pnav-logo').focus()
  await page.keyboard.press('Tab')
  const item = page.locator('.pnav-dest').first()
  await expect(item.locator('.pnav-dest-link')).toBeFocused()
  await expect(item).toHaveCSS('outline-style', 'solid')
  await expect(item.locator('.pnav-dest-link')).toHaveCSS('outline-style', 'none')
  await page.keyboard.press('Tab')
  await expect(item.locator('.pnav-dest-arrow')).toBeFocused()
  await expect(item).toHaveCSS('outline-style', 'none')
  const [mark, word] = await item.evaluate((el) => {
    const arrow = el.querySelector('.pnav-dest-arrow')
    const label = el.querySelector('.pnav-label').getBoundingClientRect()
    return [arrow.getBoundingClientRect().left + parseFloat(getComputedStyle(arrow, '::after').left), label.right]
  })
  expect(mark, "the arrow's mark stops short of the word").toBeGreaterThanOrEqual(word - 0.5)
})

for (const [width, ring] of [[1023, 'none'], [1024, '""'], [1440, '""']]) {
  test(`the chroma ring is on the search field and never the bare icon, at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await go(page, '/create/palette')
    const find = page.locator('.pnav-find')
    await find.hover()
    expect(await find.evaluate((el) => getComputedStyle(el, '::before').content)).toBe(ring)
  })
}

test('the search field and the window it opens say the same thing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await go(page, '/create/palette')
  const words = await page.locator('.pnav-find-text').innerText()
  await page.locator('.pnav-find').click()
  await expect(page.getByRole('dialog', { name: /search/i }).locator('input')).toHaveAttribute('placeholder', words)
})

test('a computer zoomed until the bar folds still has a way into the menus', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 })
  await go(page, '/create/palette')
  const menu = page.locator('.pnav-mobile')
  await expect(menu).toBeVisible()
  expect((await menu.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
  await menu.click()
  await expect(page.locator('.pnav-sheet')).toBeVisible()
})

test('the phone Export sheet has a title and a close button that hands focus back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/projects')
  const trigger = page.locator('.pnav-export')
  await trigger.click()
  const sheet = page.locator('#pnav-export-pop')
  await expect(sheet.getByRole('heading', { name: 'Export' })).toBeVisible()
  const close = sheet.getByRole('button', { name: 'Close' })
  expect(await close.evaluate((el) => el.offsetWidth)).toBeGreaterThanOrEqual(44)
  await close.click()
  await expect(sheet).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('a pressed word in the bar dims, so the press is felt', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await go(page, '/create/palette')
  const plans = page.locator('.pnav-dest-link[data-label="Plans"]')
  await plans.hover()
  await page.mouse.down()
  await expect(plans.locator('.pnav-label')).toHaveCSS('opacity', '0.6')
  await page.mouse.move(700, 500)
  await page.mouse.up()
})

test('a Free account sheet offers the plans page once', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/projects')
  await page.locator('.pnav-tab', { hasText: 'You' }).click()
  await expect(page.locator('.mx-sheet--account a[href="/plans"]')).toHaveText(['See what Pro adds'])
})
