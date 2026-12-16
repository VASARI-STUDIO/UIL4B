// Every free call to action opens the thing itself for a visitor with no
// account: "Open the toolkit", "Use for free", "Start for free", the landing's
// "Open …" tool pills, and the app header's sheet and tab bar links. Each one
// is clicked, signed out, and the page it lands on must render its own h1
// (a tool or the workspace) with no sign-in dialog in the way.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const FREE = /^(Open the toolkit|Use for free|Start for free|Start free|Open [A-Z][\w ]+)$/
const LOGIN = '#ui-login-title'

async function freeLinks(page, scope) {
  return page.locator(scope).locator('a[href]').evaluateAll((els, src) => {
    const re = new RegExp(src)
    return els
      // A link in an inert panel (a tab that isn't selected) can't be reached
      // until its tab is chosen, so it isn't one of the page's CTAs yet.
      .filter((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert]'))
      .map((el, i) => ({ i, text: (el.textContent || '').replace(/[↗\s]+/g, ' ').trim(), href: el.getAttribute('href') }))
      .filter((l) => re.test(l.text))
  }, FREE.source)
}

async function assertOpened(page, label) {
  await expect(page).toHaveURL(/\/(projects|create|discover)(\/|$|\?)/)
  await expect(page.locator('h1').first(), `${label} landed on a page with no heading`).toBeAttached()
  await page.waitForTimeout(400)
  await expect(page.locator(LOGIN), `${label} asked a visitor to sign in`).toHaveCount(0)
}

const SALES = [
  ['/', 390], ['/', 1440], ['/plans', 390], ['/plans', 1440], ['/mobile', 390], ['/mobile', 1440],
  // /tools is the map now: rows and a search, no free call to action to press (140-tools-page.spec.js asserts none).
]

for (const [route, width] of SALES) {
  test(`${route} at ${width}: every free CTA opens without an account`, async ({ browser }) => {
    test.setTimeout(180000)
    const context = await browser.newContext({ viewport: { width, height: 900 } })
    const page = await context.newPage()
    watch(page, `a visitor with no account on ${route} (${width}px)`)
    await go(page, route)
    const links = await freeLinks(page, 'body')
    expect(links.length, `no free CTA found on ${route}`).toBeGreaterThan(0)
    for (const l of links) {
      await go(page, route)
      const target = page.locator('body').locator('a[href]').filter({ hasText: l.text }).filter({ visible: true })
        .and(page.locator(`a[href="${l.href}"]:not([inert] a)`)).first()
      await target.scrollIntoViewIfNeeded()
      await target.click()
      await assertOpened(page, `"${l.text}" on ${route}`)
    }
    // The bar's Menu tab opens the sheet without an account. (Its own "Start for free" link is opened by the
    // sheet test below, so this checks only that the sheet is reachable on every page.)
    if (width < 768) {
      await go(page, route)
      await page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true }).click()
      await expect(page.locator('.pnav-sheet')).toBeVisible()
    }
    await context.close()
  })
}

test('the app header: the phone sheet\'s "Start for free" and the tab bar open without an account', async ({ browser }) => {
  test.setTimeout(120000)
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  watch(page, 'a visitor with no account in the app on a phone')
  await go(page, '/learn/help')
  await page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true }).click()
  const sheet = page.locator('.pnav-sheet')
  await expect(sheet).toBeVisible()
  // The You sheet is the account section: a signed-out visitor sees Log in, and it asks for nothing on its own.
  await expect(sheet.getByRole('button', { name: 'Log in', exact: true })).toBeVisible()
  await expect(page.locator(LOGIN)).toHaveCount(0)
  // "Start for free" lives on the sheet's tool sections, which the header's open-menu event opens on a phone.
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:open-menu', { detail: { section: 'create' }, cancelable: true })))
  await expect(sheet.locator('.pnav-acc-trigger').first()).toBeVisible()
  await sheet.getByRole('link', { name: 'Start for free' }).click()
  await assertOpened(page, 'the sheet\'s "Start for free"')

  await go(page, '/learn/help')
  const tabs = await page.locator('.pnav-tabs a[href]').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  const free = tabs.filter((h) => /^\/(projects|create|discover)/.test(h))
  expect(free.length, 'the tab bar has no link into the app').toBeGreaterThan(0)
  for (const href of free) {
    await go(page, '/learn/help')
    await page.locator(`.pnav-tabs a[href="${href}"]`).first().click()
    await assertOpened(page, `the tab bar's ${href}`)
  }
  await context.close()
})

test('the app header at 1440: the Tools menu opens a tool without an account', async ({ page }) => {
  watch(page, 'a visitor with no account picking a tool from the header')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn/help')
  await page.locator('.pnav-dest-arrow[aria-label="Tools menu"]').click()
  const tool = page.locator('#pnav-mega a[href^="/create/"]').first()
  await expect(tool).toBeVisible()
  await tool.click()
  await assertOpened(page, 'the Create menu\'s first tool')
})
