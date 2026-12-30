// THE EXPORT SCREEN ON THE PALETTE BUILDER: your colours lead the signed-out wall, "This palette" hands over one picture or the CSS,
// and the screen fits a phone.
//
// The kit page route is answered by the real handler (kit-page-route.js), which records every request.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { serveExportRoutes } from './export-live.js'
import { exportPanel, primaryButton, kitCard, filePill, shapeTile } from './export-rows.js'
import { routeKitPage, pngSize } from './kit-page-route.js'

const HEXES = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
const BOARD = `/create/palette?c=${HEXES.map((h) => h.slice(1)).join(',')}`
const TOOLBOOK = '45-uil4b'

async function openExport(page, { url = BOARD } = {}) {
  watch(page, 'a visitor exporting their palette without an account')
  await go(page, url)
  const opener = page.locator('.pnav-export:visible, .pnav-tab--menu:visible').first()
  await expect(opener).toBeVisible({ timeout: 15000 })
  if (await opener.evaluate((el) => el.classList.contains('pnav-export'))) await opener.click()
  else { await opener.click(); await page.locator('.pnav-sheet-row', { hasText: 'Export' }).click() }
  const panel = exportPanel(page)
  await expect(panel).toBeVisible({ timeout: 15000 })
  await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))))
  return { panel, opener }
}

const tab = (panel, name) => panel.getByRole('group', { name: 'What to export' }).getByRole('button', { name, exact: true })
const whose = (panel) => panel.getByRole('group', { name: 'Whose brand' })
const mine = (panel) => panel.getByRole('button', { name: /, in your colours$/ })
const previews = (seen) => seen.filter((r) => r.preview)

test('signed out, your own colour page leads the wall, and Sample shows samples only', async ({ page }) => {
  const seen = await routeKitPage(page)
  const { panel } = await openExport(page)

  const first = panel.locator('.xk-pg').first()
  await expect(first).toHaveAccessibleName(/^Open page \d+, .+, in your colours$/)
  await expect(panel.locator('.xk-about:visible')).toHaveText('First page is yours. Log in for the rest')
  await expect(panel.locator('.xk-mine iframe')).toHaveCount(1)
  await expect(whose(panel).getByRole('button', { name: 'Your brand' })).toHaveAttribute('aria-pressed', 'true')

  await whose(panel).getByRole('button', { name: /Sample/ }).click()
  await expect(mine(panel)).toHaveCount(0)
  await expect(panel.locator('.xk-mine')).toHaveCount(0)
  await expect(panel.locator('.xk-about:visible')).toHaveText('Sample pages, in our brand')
  const pages = await panel.locator('.xk-pg').count()
  await expect(panel.locator('.xk-pg img'), 'every page is a sample picture').toHaveCount(pages)
  expect(seen).toHaveLength(1)
})

test('the wall and This palette share one page request, and the Image downloads as a PNG', async ({ page }) => {
  const seen = await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(mine(panel)).toHaveCount(1)
  expect(seen).toEqual([{ theme: TOOLBOOK, pageId: expect.any(String), preview: true }])

  await tab(panel, 'This palette').click()
  await expect(panel.locator('.xk-sheet iframe')).toHaveCount(1)
  await expect(primaryButton(panel)).toHaveText('Download image')
  expect(seen, 'the picture already drawn for the wall is used again').toHaveLength(1)

  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), primaryButton(panel).click()])
  expect(download.suggestedFilename()).toMatch(/\.png$/)
  const bytes = Buffer.concat(await (await download.createReadStream()).toArray())
  expect(pngSize(bytes)).toEqual({ width: 2560, height: 1440 })
  await expect(panel.getByRole('heading', { name: 'Image downloaded' })).toBeFocused()
  expect(previews(seen)).toHaveLength(1)
})

test('This palette as Code copies the CSS of the board and asks the server for nothing more', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const seen = await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(mine(panel)).toHaveCount(1)
  await tab(panel, 'This palette').click()
  await filePill(panel, 'Code').click()
  await expect(primaryButton(panel)).toHaveText('Copy CSS')
  await primaryButton(panel).click()
  await expect(panel.getByRole('status').filter({ hasText: 'CSS copied.' })).toBeVisible()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  for (const hex of HEXES) expect(copied.toUpperCase()).toContain(hex)
  expect(copied).toMatch(/--[\w-]+:\s*#[0-9a-f]{6};/i)
  const shown = await panel.getByRole('region', { name: 'Your CSS' }).locator(':scope > div').allTextContents()
  expect(shown.join('\n').trim(), 'the screen shows what is copied').toBe(copied.replace(/\r/g, '').replace(/^$/gm, ' ').trim())
  expect(seen).toHaveLength(1)
})

test('a Pro kit signed out makes no page request, on the wall or in This palette', async ({ page }) => {
  const seen = await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(mine(panel)).toHaveCount(1)

  await kitCard(panel, 'Foundry').click()
  await expect(mine(panel)).toHaveCount(0)
  await expect(primaryButton(panel)).toHaveText('See what Pro adds')
  await tab(panel, 'This palette').click()
  await expect(panel.getByText('Foundry sample', { exact: true })).toBeVisible()
  await expect(primaryButton(panel)).toHaveText('See what Pro adds')
  // a request would leave at once; give it time to reach the route
  await page.waitForTimeout(500)
  expect(seen.map((r) => r.theme)).toEqual([TOOLBOOK])

  await primaryButton(panel).click()
  await expect(panel, 'the Export screen closes for the Pro offer').toHaveCount(0)
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('a colour page that fails leaves the sample wall standing', async ({ page }) => {
  let asked = 0
  await page.route(/\/api\/ai\?export=document/, (route) => { asked += 1; return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'build_failed' }) }) })
  const { panel } = await openExport(page)
  await expect.poll(() => asked).toBe(1)
  await expect(panel.locator('.xk-about:visible')).toHaveText('Sample pages, in our brand')
  await expect(mine(panel)).toHaveCount(0)
  await expect(panel.locator('.xk-mine')).toHaveCount(0)
  const pages = await panel.locator('.xk-pg').count()
  expect(pages).toBeGreaterThan(1)
  await expect(panel.locator('.xk-pg img')).toHaveCount(pages)
  await expect(panel.locator('.xk-pg img').first()).toHaveJSProperty('complete', true)
})

test('a double-click on Download image at 390x600 starts one picture and does not cancel it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  const seen = await routeKitPage(page)
  let files = 0
  // the file request is never answered; previews go on to the handler above
  await page.route(/\/api\/ai\?export=document/, (route) => {
    if (route.request().postDataJSON()?.preview) return route.fallback()
    files += 1
    return undefined
  })
  const { panel } = await openExport(page)
  await tab(panel, 'This palette').click()
  await expect(panel.locator('.xk-sheet iframe')).toHaveCount(1)
  await expect.poll(() => seen.length).toBe(1)

  const at = await primaryButton(panel).boundingBox()
  // near the top edge, where Cancel comes to sit under the pointer
  const point = { x: at.x + at.width / 2, y: at.y + 8 }
  await page.mouse.dblclick(point.x, point.y, { delay: 40 })
  await expect.poll(() => files).toBe(1)
  // the second click has landed by now; a cancel would have taken the heading away
  await page.waitForTimeout(500)
  await expect(panel.getByRole('heading', { name: 'Making your image' })).toBeVisible()
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.textContent, point), 'the pointer rests on Cancel').toBe('Cancel')
  expect(files).toBe(1)
})

/** Every control on show in the dialog that is shorter than 40px. */
const short = (panel) => panel.evaluate((el) => [...el.querySelectorAll('button, a[href], input, select')]
  .filter((c) => c.checkVisibility({ checkVisibilityCSS: true }) && !c.closest('[inert]'))
  .map((c) => ({ name: c.getAttribute('aria-label') || c.textContent.trim().slice(0, 40), h: Math.round(c.getBoundingClientRect().height * 10) / 10 }))
  .filter((c) => c.h > 0 && c.h < 39.5))

const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

for (const [width, height] of [[390, 664], [390, 600], [360, 640]]) {
  test(`at ${width}x${height} the main button shows without scrolling, no control is under 40px and the page never scrolls sideways`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await expect(mine(panel)).toHaveCount(1)

    const check = async (where) => {
      await expect(primaryButton(panel), where).toBeInViewport({ ratio: 1 })
      expect(await short(panel), where).toEqual([])
      expect(await sideways(page), where).toBeLessThanOrEqual(0)
      expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth), where).toBeLessThanOrEqual(0)
    }
    await check('the whole kit')
    await filePill(panel, 'Website').click()
    await check('the website')
    await filePill(panel, 'Book').click()
    await kitCard(panel, 'Foundry').click()
    await check('a Pro kit')
    await kitCard(panel, 'Toolbook').click()
    await shapeTile(panel, 'A4').click()
    await check('A4')
    await tab(panel, 'This palette').click()
    await check('this palette as an image')
    await filePill(panel, 'Code').click()
    await check('this palette as code')
  })
}

test('Escape closes the screen and puts the keyboard back on Export', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await routeKitPage(page)
  watch(page, 'a keyboard user who opens Export and backs out')
  await go(page, BOARD)
  const opener = page.locator('.pnav-export:visible').first()
  await opener.focus()
  await page.keyboard.press('Enter')
  const panel = exportPanel(page)
  await expect(panel).toBeVisible()
  await expect(mine(panel)).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(opener).toBeFocused()
})

for (const [motion, turns] of [['no-preference', true], ['reduce', false]]) {
  test(`with motion ${motion}, a picked kit's outline ${turns ? 'turns once' : 'stays still'}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion })
    await page.setViewportSize({ width: 1440, height: 900 })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await kitCard(panel, 'Foundry').click()
    await expect(kitCard(panel, 'Foundry')).toHaveAttribute('data-fresh', '')
    // read in the frame after the pick, while a turn would still be running
    const running = await kitCard(panel, 'Foundry').evaluate((el) => new Promise((done) => requestAnimationFrame(() => done(
      el.querySelector('.xk-ring').getAnimations({ subtree: true }).filter((a) => a.animationName && a.playState === 'running' && a.effect.getComputedTiming().activeDuration > 50).map((a) => [a.animationName, a.effect.getComputedTiming().iterations]),
    ))))
    if (turns) {
      expect(running).toHaveLength(1)
      expect(running[0][1], 'once').toBe(1)
    } else expect(running).toEqual([])
  })
}

test('in dark mode the wall shows between the pages of your own book, not a white sheet', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'free' })
  await serveExportRoutes(page)
  const { panel } = await openExport(page)
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await tab(panel, 'Whole brand kit').click()
  await expect(panel.locator('.xk-wall.is-live iframe')).toBeVisible()
  const [a, b] = await panel.locator('.xk-pg').evaluateAll((els) => els.slice(0, 2).map((el) => el.getBoundingClientRect().toJSON()))
  const shot = await page.screenshot({ clip: { x: a.right + 2, y: a.top + 80, width: b.left - a.right - 4, height: 20 } })
  const light = await page.evaluate(async (src) => {
    const img = new Image()
    img.src = src
    await img.decode()
    const c = document.createElement('canvas')
    c.width = 1; c.height = 1
    const g = c.getContext('2d')
    g.drawImage(img, 0, 0, 1, 1)
    return Math.max(...g.getImageData(0, 0, 1, 1).data.slice(0, 3))
  }, `data:image/png;base64,${shot.toString('base64')}`)
  expect(light).toBeLessThan(90)
})

test('signed out, A4 leads with your own page too, and the website says it is a sample', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'A4', exact: true }).click()
  await expect(panel.locator('.xk-pg').first()).toHaveAccessibleName(/, in your colours$/)
  const box = await panel.locator('.xk-mine').boundingBox()
  expect(box.height).toBeGreaterThan(box.width)
  await expect(panel.locator('.xk-mine iframe').contentFrame().locator('body')).toContainText(HEXES[0])
  await panel.getByRole('button', { name: 'Website', exact: true }).click()
  await expect(panel.locator('.xk-about:visible')).toHaveText('Sample website. Log in to see yours')
})

for (const [width, height] of [[844, 390], [720, 450]]) {
  test(`at ${width}x${height} every choice is on screen beside the wall`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    for (const name of [/^Daybook/, 'Website', 'A4', 'Edit content']) await expect(panel.getByRole('button', { name, exact: typeof name === 'string' })).toBeInViewport({ ratio: 1 })
    await expect(primaryButton(panel)).toBeInViewport({ ratio: 1 })
  })
}

for (const [width, height] of [[390, 600], [1024, 768]]) {
  test(`at ${width}x${height} the log-in takes the choices' room and nothing in it is cut off`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await tab(panel, 'Whole brand kit').click()
    await primaryButton(panel).click()
    await expect(panel.locator('#ui-login-title')).toBeInViewport({ ratio: 1 })
    await expect(panel.getByRole('button', { name: 'Create one' })).toBeInViewport({ ratio: 1 })
    await expect(panel.locator('.xk-pk')).toBeHidden()
    await expect(panel.getByRole('button', { name: /^(Back|Cancel|Close)$/ })).toHaveCount(width < 1024 ? 1 : 2)
    await panel.getByRole('button', { name: width < 1024 ? 'Back' : 'Cancel' }).click()
    await expect(panel.locator('.xk-pk')).toBeVisible()
  })
}

test('a page notice waits behind the window, and a page already drawn stays when the connection drops', async ({ page, context }) => {
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(panel.locator('.xk-mine iframe')).toHaveCount(1)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message: 'Opened the shared palette.', action: { label: 'Go back to it', onAction: () => {} } } })))
  await expect(page.locator('.toast.show')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Go back to it' })).toBeHidden()

  await context.setOffline(true)
  await expect(primaryButton(panel)).toHaveAttribute('aria-disabled', 'true')
  await expect(panel.locator('.xk-mine iframe')).toHaveCount(1)
  await expect(whose(panel).getByRole('button', { name: 'Your brand' })).toHaveAttribute('aria-pressed', 'true')
  await context.setOffline(false)

  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(page.getByRole('button', { name: 'Go back to it' })).toBeVisible()
})

test('signed out, Edit content says when the words appear on the pages', async ({ page }) => {
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'Edit content' }).click()
  await expect(panel.getByText('Your words show on the pages once you log in.')).toBeInViewport({ ratio: 1 })
})

for (const [width, height] of [[390, 664], [390, 600]]) {
  test(`at ${width}x${height} the website opens at a size a person can read, and Back returns to its button`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await panel.getByRole('button', { name: 'Website', exact: true }).click()
    await panel.getByRole('button', { name: 'Phone', exact: true }).click()
    const site = panel.locator('.xk-site .xk-scr')
    const small = await site.boundingBox()
    const bigger = panel.getByRole('button', { name: 'See it bigger' })
    await expect(bigger).toBeInViewport({ ratio: 1 })
    await bigger.click()
    await expect(panel.locator('.xk-title')).toHaveText('ToolbookSample website')
    await expect.poll(async () => (await site.boundingBox()).width).toBeGreaterThan(small.width * 1.75)
    await expect(site).toBeInViewport({ ratio: 1 })
    await panel.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(bigger).toBeFocused()
  })
}

test('the pages run in book order, after your own page when there is one', async ({ page }) => {
  await routeKitPage(page)
  const { panel } = await openExport(page)
  const numbers = () => panel.locator('.xk-pg').evaluateAll((all) => all.map((b) => Number(b.dataset.n)))
  await expect(mine(panel)).toHaveCount(1)
  const [first, ...rest] = await numbers()
  expect(first).toBeGreaterThan(1)
  expect(rest).toEqual([...rest].sort((a, b) => a - b))
  await panel.getByRole('button', { name: 'One page', exact: true }).click()
  await expect(panel.locator('.xk-cap')).toContainText(`Page ${first} of `)
  await expect(panel.locator('.xk-cap')).toContainText('in your colours')
  await panel.getByRole('button', { name: 'All pages', exact: true }).click()
  await whose(panel).getByRole('button', { name: /Sample/ }).click()
  await expect(mine(panel)).toHaveCount(0)
  const all = await numbers()
  expect(all).toEqual(all.map((_, i) => i + 1))
  await panel.getByRole('button', { name: 'One page', exact: true }).click()
  await expect(panel.locator('.xk-cap')).toContainText('1 of ')
})

for (const [width, height] of [[390, 664], [1440, 900]]) for (const dark of [false, true]) {
  test(`at ${width}, ${dark ? 'dark' : 'light'}, every picked option is drawn the same way`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    if (dark) await page.emulateMedia({ colorScheme: 'dark' })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    if (dark) await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.mouse.move(0, 0)
    const looks = async () => panel.locator('.xk-seg [aria-pressed="true"], .xk-tile[aria-pressed="true"]').evaluateAll((all) => all.map((b) => { const c = getComputedStyle(b); return `${c.backgroundColor} ${c.color} ${c.boxShadow} ${c.fontWeight}` }))
    await expect.poll(async () => new Set(await looks()).size).toBe(1)
    expect((await looks()).length).toBeGreaterThanOrEqual(4)
  })
}

for (const [width, height] of [[390, 664], [390, 600], [360, 640]]) {
  test(`at ${width}x${height} the pages keep half the screen, for a free kit and a Pro one`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    for (const kit of ['Toolbook', 'Foundry']) {
      await kitCard(panel, kit).click()
      await expect.poll(async () => (await panel.locator('.xk-st').boundingBox()).height).toBeGreaterThanOrEqual(height * 0.5)
      const lead = await panel.locator('.xk-pg').first().boundingBox()
      expect(lead.width, 'the first page takes most of the width').toBeGreaterThan(width * 0.8)
      await expect(panel.locator('.xk-pg').first()).toBeInViewport({ ratio: 1 })
    }
    await expect(panel.getByRole('button', { name: 'Edit content' })).toBeInViewport({ ratio: 1 })
    await expect(primaryButton(panel)).toBeInViewport({ ratio: 1 })
  })
}

test('signed in, the drawn book stays when the connection drops, and nothing shows as a broken picture', async ({ page, context }) => {
  await serveExportRoutes(page)
  await signIn(page, { plan: 'free' })
  const { panel } = await openExport(page)
  const book = panel.locator('.xk-wall iframe[title$="your brand"]')
  await expect(book).toHaveCount(1, { timeout: 20000 })
  const broken = () => panel.locator('.xk-st img').evaluateAll((all) => all.filter((i) => i.complete && !i.naturalWidth).length)
  await context.setOffline(true)
  await expect(panel.getByText('You’re offline.', { exact: false }).first()).toBeVisible()
  await expect(book).toHaveCount(1)
  expect(await broken()).toBe(0)
  await panel.getByRole('button', { name: 'A4', exact: true }).click()
  await expect(panel.locator('.xk-pg').first()).toBeVisible()
  await expect.poll(broken).toBe(0)
  await context.setOffline(false)
  await expect(book).toHaveCount(1, { timeout: 20000 })
})

const SAMPLES = /\/export-kits\/.+\.webp/
const stageNote = (panel) => panel.locator('.xk-st .xk-snote')
for (const [width, height] of [[320, 568], [390, 664], [1440, 900]]) {
  test(`at ${width}x${height} sample pages that did not load say so, and Try again brings them`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    let fail = true
    await page.route(SAMPLES, (route) => (fail ? route.fulfill({ status: 503, body: '' }) : route.fallback()))
    const { panel } = await openExport(page)
    await expect(stageNote(panel)).toContainText('The sample pages didn’t load.')
    // No picture on the wall or on a kit card shows as broken, and each card keeps its size.
    await expect.poll(() => panel.locator('.xk-pg img, .xk-im img').evaluateAll((all) => all.filter((i) => i.complete && !i.naturalWidth).length)).toBe(0)
    expect((await panel.locator('.xk-im').first().boundingBox()).height).toBeGreaterThan(20)
    fail = false
    await stageNote(panel).getByRole('button', { name: 'Try again' }).click()
    await expect(panel.locator('.xk-pg:focus')).toHaveCount(1)
    await expect(stageNote(panel)).toHaveCount(0)
    await expect.poll(() => panel.locator('.xk-pg img').evaluateAll((all) => all.filter((i) => i.naturalWidth).length)).toBeGreaterThan(0)
    await expect.poll(() => panel.locator('.xk-im img').evaluateAll((all) => all.filter((i) => i.naturalWidth).length)).toBeGreaterThan(3)
  })
}

test('sample pages that are slow to arrive say they are loading, and stop once one is in', async ({ page }) => {
  await routeKitPage(page)
  let release
  const gate = new Promise((done) => { release = done })
  await page.route(SAMPLES, async (route) => { await gate; await route.fallback() })
  const { panel } = await openExport(page)
  await expect(stageNote(panel)).toHaveText('Loading the sample pages…')
  release()
  await expect(stageNote(panel)).toHaveCount(0)
})

test('signed out and offline, a page that never arrived is a plain box', async ({ page, context }) => {
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await context.setOffline(true)
  await panel.getByRole('button', { name: 'A4', exact: true }).click()
  await panel.getByRole('button', { name: 'Page images', exact: true }).click()
  await expect.poll(() => panel.locator('.xk-pg img').evaluateAll((all) => all.filter((i) => i.complete && !i.naturalWidth).length)).toBe(0)
  await context.setOffline(false)
  await expect.poll(() => panel.locator('.xk-pg img').evaluateAll((all) => all.filter((i) => i.naturalWidth).length)).toBeGreaterThan(2)
})

test('the page count is said once the book is drawn, not before', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await serveExportRoutes(page)
  let release
  const held = new Promise((r) => { release = r })
  await page.route(/live-preview/, async (route) => { await held; await route.fallback() })
  await signIn(page, { plan: 'free' })
  const { panel } = await openExport(page)
  await expect(panel.getByRole('group', { name: /^Toolbook pages/ })).toBeVisible()
  release()
  await expect(panel.getByRole('group', { name: /^Toolbook, \d+ pages/ })).toBeVisible({ timeout: 20000 })
})

test('on a computer, pointing at a file lifts it, and the picked one keeps its look', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  const fill = (name) => panel.locator('.xk-tile', { hasText: name }).evaluate((el) => getComputedStyle(el).backgroundColor)
  for (const [name, changes] of [['Website', true], ['Book', false]]) {
    const rest = await fill(name)
    await panel.locator('.xk-tile', { hasText: name }).hover()
    expect((await fill(name)) !== rest, name).toBe(changes)
    await page.mouse.move(0, 0)
  }
})

test('in forced colours, your colour page keeps its colours', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(panel.locator('.xk-mine iframe')).toHaveAttribute('srcdoc', /forced-color-adjust:none/)
})

test('with the keyboard, a choice in focus does not look picked, and a Pro kit keeps the focus', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'Wide', exact: true }).focus()
  await page.keyboard.press('Tab')
  const a4 = panel.getByRole('button', { name: 'A4', exact: true })
  await expect(a4).toBeFocused()
  const look = await a4.evaluate((el) => { const c = getComputedStyle(el); return { offset: parseFloat(c.outlineOffset), style: c.outlineStyle, inside: c.boxShadow.includes('inset') } })
  expect(look).toEqual({ offset: 3, style: 'dashed', inside: false })
  const foundry = kitCard(panel, 'Foundry')
  await foundry.focus()
  await page.keyboard.press('Enter')
  await expect(panel.locator('#xk-gate-h')).toBeVisible()
  await page.waitForTimeout(150)
  await expect(foundry).toBeFocused()
  await expect(panel.getByRole('status').filter({ hasText: 'Your brand in Foundry, with Pro.' })).toHaveCount(1)
})

test('All pages keeps the focus it was pressed with, and an A4 pair says which page is yours', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'A4', exact: true }).click()
  await expect(mine(panel)).toHaveCount(1)
  await panel.getByRole('button', { name: 'One page', exact: true }).click()
  await expect(panel.locator('.xk-cap')).toContainText(/Pages \d+ and \d+ of \d+\. Yours is \d+/)
  const all = panel.getByRole('button', { name: 'All pages', exact: true })
  await all.focus()
  await page.keyboard.press('Enter')
  await expect(panel.locator('.xk-wall')).toHaveCount(1)
  await page.waitForTimeout(150)
  await expect(all).toBeFocused()
})

for (const [width, height] of [[320, 568], [340, 640]]) {
  test(`at ${width} wide, every button that turns the page is whole and nothing shifts`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await panel.locator('.xk-pg').first().click()
    const pager = panel.getByRole('group', { name: 'Page' })
    for (const name of ['All pages', 'Previous page', 'Next page', 'Your brand']) {
      const box = await panel.getByRole('button', { name, exact: true }).boundingBox()
      expect(box.x, name).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, name).toBeLessThanOrEqual(width)
    }
    await pager.getByRole('button', { name: 'Next page' }).click()
    expect(await panel.locator('.xk-st').evaluate((el) => el.scrollLeft)).toBe(0)
  })
}

for (const [width, height] of [[390, 664], [390, 600]]) {
  test(`at ${width}x${height} the pages themselves get half the screen, and no page count is promised before login`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await expect(mine(panel)).toHaveCount(1)
    expect((await panel.locator('.xk-sv').boundingBox()).height).toBeGreaterThanOrEqual(height * 0.5)
    await expect(panel.locator('.xk-seeall')).toHaveText('All pages')
    const pages = await panel.locator('.xk-sv').boundingBox()
    const row = await panel.locator('.xk-row').boundingBox()
    expect(pages.y + pages.height, 'the switches cover no page').toBeLessThanOrEqual(row.y)
  })
}

test('the website is described as what downloads, and in forced colours the Edit content fields have an edge', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ forcedColors: 'active' })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'Website', exact: true }).click()
  await expect(panel.getByText('A web page and its fonts, in a zip')).toBeVisible()
  await expect(panel.locator('.xk-url')).toHaveText('index.html')
  await panel.getByRole('button', { name: 'Edit content', exact: true }).click()
  for (const field of ['Brand line', 'About the brand']) {
    expect(await panel.getByLabel(field).evaluate((el) => getComputedStyle(el).borderTopWidth), field).toBe('1px')
  }
})

test('in One page, End and Home go to the last and the first page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'One page', exact: true }).click()
  await page.keyboard.press('End')
  await expect(panel.locator('.xk-cap')).toContainText(/Page (\d+) of \1/)
  await page.keyboard.press('Home')
  await expect(panel.locator('.xk-cap')).toContainText(/Page 1 of \d+/)
})

for (const [width, height] of [[390, 664], [768, 1024]]) {
  test(`at ${width}x${height}, an opened sample page says so, and the desktop website opens bigger`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await expect(mine(panel)).toHaveCount(1)
    await panel.locator('.xk-pg').nth(1).click()
    await expect(panel.getByText(/^Sample page\. Log in to see yours/)).toBeInViewport({ ratio: 1 })
    await panel.getByRole('button', { name: 'Website', exact: true }).click()
    const site = panel.locator('.xk-site .xk-scr')
    const small = await site.boundingBox()
    await panel.getByRole('button', { name: 'See it bigger' }).click()
    await expect.poll(async () => (await site.boundingBox()).width).toBeGreaterThan(small.width * 1.5)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  })
}

test('on a computer, an opened sample page says so, and your own does not', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(mine(panel)).toHaveCount(1)
  await panel.locator('.xk-pg').nth(1).click()
  await expect(panel.getByText('Sample page. Log in to see yours')).toBeVisible()
  await page.keyboard.press('Escape')
  await panel.locator('.xk-pg').first().click()
  await expect(panel.locator('.xk-cap')).toContainText('in your colours')
  await expect(panel.getByText('Sample page. Log in to see yours')).toHaveCount(0)
})

test('on a phone, a swipe turns the open page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.locator('.xk-pg').first().click()
  const count = panel.locator('#xk-one-t')
  const from = Number((await count.textContent()).split(' ')[0])
  const swipe = (x0, x1) => panel.locator('.xk-sv').evaluate((el, [a, b]) => {
    const at = (x) => [new Touch({ identifier: 1, target: el, clientX: x, clientY: 200 })]
    el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: at(a), changedTouches: at(a) }))
    el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: at(b) }))
  }, [x0, x1])
  await swipe(300, 120)
  await expect(count).toContainText(`${from + 1} of`)
  await swipe(120, 300)
  await expect(count).toContainText(`${from} of`)
})

test('the switch says whose pages are on screen, and Your brand goes back to your own page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(mine(panel)).toHaveCount(1)
  const own = whose(panel).getByRole('button', { name: 'Your brand' })
  await expect(own).toHaveAttribute('aria-pressed', 'true')
  await panel.locator('.xk-pg').nth(1).click()
  await expect(panel.getByText('Sample page. Log in to see yours.')).toBeVisible()
  await expect(own).toHaveAttribute('aria-pressed', 'false')
  await own.click()
  await expect(panel.getByText('Log in to see every page in your brand.')).toBeVisible()
  await expect(own).toHaveAttribute('aria-pressed', 'true')
})

test('signed in, pages that did not draw say so, and Try again draws them', async ({ page }) => {
  await serveExportRoutes(page)
  let fail = true
  await page.route(/\/api\/ai\?export=live-preview/, (route) => (fail ? route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) : route.fallback()))
  await signIn(page, { plan: 'free' })
  const { panel } = await openExport(page)
  const note = panel.locator('.xk-st').getByRole('status').filter({ hasText: 'Your pages didn’t draw' })
  await expect(note).toBeVisible({ timeout: 20000 })
  const own = whose(panel).getByRole('button', { name: 'Your brand' })
  await expect(own).toHaveAttribute('aria-pressed', 'false')
  fail = false
  await note.getByRole('button', { name: 'Try again' }).click()
  await expect(primaryButton(panel)).toBeFocused()
  await expect(panel.locator('.xk-wall iframe[title$="your brand"]')).toHaveCount(1, { timeout: 20000 })
  await expect(own).toHaveAttribute('aria-pressed', 'true')
  await expect(note).toHaveCount(0)
})

test('Your brand on a Pro kit names the plan and points at the Pro line', async ({ page }) => {
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await kitCard(panel, 'Foundry').click()
  await whose(panel).getByRole('button', { name: /^Your brand\s+with Pro$/ }).click()
  // On a computer the one line is beside the switch; the foot doesn't say it again.
  const line = panel.locator('.xk-sbar .xk-about')
  await expect(line).toHaveText('Sample pages. Pro makes them in your brand')
  await expect(line).toHaveCSS('font-weight', '600')
  expect((await panel.locator('#xk-gate-h').boundingBox()).width).toBeLessThanOrEqual(1)
})

test('the website preview is not a stop for the keyboard', async ({ page }) => {
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'Website', exact: true }).click()
  await expect(panel.locator('.xk-site iframe')).toHaveAttribute('tabindex', '-1')
})

test('on a tablet, Edit content keeps the pages in view above the fields', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'Edit content', exact: true }).click()
  const field = await panel.getByLabel('Brand line').boundingBox()
  const pages = await panel.locator('.xk-sv').boundingBox()
  expect(pages.height).toBeGreaterThan(150)
  expect(pages.y + pages.height).toBeLessThan(field.y)
  await expect(primaryButton(panel)).toBeInViewport({ ratio: 1 })
})

test('a wrong logo file is tied to its button, and Remove leaves the keyboard on Add logo', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'Edit content', exact: true }).click()
  const input = panel.locator('.exp-logo input[type="file"]')
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
  await expect(panel.getByRole('button', { name: 'Add logo' })).toHaveAccessibleDescription(/That file won’t work as a logo/)
  const foot = await panel.locator('.xk-ft').boundingBox()
  await expect.poll(async () => { const b = await panel.locator('.exp-logo-error').boundingBox(); return b.y + b.height }, 'the message is above the foot').toBeLessThanOrEqual(foot.y)
  await input.setInputFiles({ name: 'mark.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><path d="M0 0h64v64H0z"/></svg>') })
  await panel.getByRole('button', { name: 'Remove' }).click()
  await expect(panel.getByRole('button', { name: 'Add logo' })).toBeFocused()
})

for (const [width, height] of [[390, 664], [390, 600]]) {
  test(`at ${width}x${height}, A4 pages run down the screen and get half of it, and picking a Pro kit moves nothing`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await expect(mine(panel)).toHaveCount(1)
    await panel.getByRole('button', { name: 'A4', exact: true }).click()
    const wall = panel.locator('.xk-sv')
    await expect(wall).toHaveAttribute('data-mode', 'wall')
    await expect(panel.getByText('First page is yours. Log in for the rest.')).toBeVisible()
    const ground = await panel.locator('.xk-st').boundingBox()
    expect((await panel.locator('.xk-ring').first().boundingBox()).y - 4 - ground.y - ground.height, 'the picked ring stands clear of the wall').toBeGreaterThanOrEqual(8)
    expect((await wall.boundingBox()).height).toBeGreaterThanOrEqual(height * 0.5)
    expect(await wall.evaluate((el) => [el.scrollWidth <= el.clientWidth, el.scrollHeight > el.clientHeight])).toEqual([true, true])
    const before = (await kitCard(panel, 'Foundry').boundingBox()).y
    await kitCard(panel, 'Foundry').click()
    await expect(panel.locator('#xk-gate-h')).toBeVisible()
    expect(Math.abs((await kitCard(panel, 'Foundry').boundingBox()).y - before)).toBeLessThanOrEqual(1)
  })
}

test('on a phone, an opened page can be seen bigger, slides sideways, and Escape steps back to it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(mine(panel), 'their own page has taken its place first').toHaveCount(1)
  await panel.locator('.xk-pg').nth(1).click()
  const small = await panel.locator('.xk-frame').boundingBox()
  await panel.getByRole('button', { name: 'See page 1 bigger' }).click()
  const slider = panel.getByRole('group', { name: 'Page, slides sideways' })
  await expect(slider).toBeVisible()
  await expect.poll(async () => (await panel.locator('.xk-frame').boundingBox()).width).toBeGreaterThan(small.width * 2)
  expect(await slider.evaluate((el) => el.scrollWidth > el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(panel.getByRole('button', { name: 'See page 1 bigger' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'See page 1 bigger' })).toBeFocused()
})

test('on a phone, Edit content keeps the pages in view above the fields', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'Edit content', exact: true }).click()
  await expect(panel.locator('.xk-pg').first()).toBeInViewport({ ratio: 1 })
  await expect(panel.getByLabel('Brand line')).toBeInViewport({ ratio: 1 })
  await expect(primaryButton(panel)).toBeInViewport({ ratio: 1 })
})

test('while logging in, the two tabs say they can’t be used', async ({ page }) => {
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await primaryButton(panel).click()
  await expect(panel.locator('#ui-login-title')).toBeVisible()
  await expect(tab(panel, 'This palette')).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('Escape')
  await expect(tab(panel, 'This palette')).not.toHaveAttribute('aria-disabled', 'true')
})

test('on a phone, "This palette" can be seen bigger, and Back returns to its button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await tab(panel, 'This palette').click()
  await panel.getByRole('button', { name: 'See it bigger' }).click()
  const slider = panel.getByRole('group', { name: 'Picture, slides sideways' })
  expect(await slider.evaluate((el) => el.scrollWidth > el.clientWidth * 2 && el.scrollHeight <= el.clientHeight)).toBe(true)
  await expect(panel.locator('.xk-title')).toBeFocused()
  await panel.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(panel.getByRole('button', { name: 'See it bigger' })).toBeFocused()
})

test('on a phone, one line says whose pages these are, and a locked "Your brand" brings it forward', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(panel.locator('.xk-msg')).toHaveText('First page is yours. Log in for the rest.')
  await kitCard(panel, 'Foundry').click()
  await expect(panel.locator('.xk-about')).toHaveCount(0)
  const line = panel.locator('#xk-gate-h')
  await expect(line).toHaveText('Your brand in Foundry, with Pro.')
  await whose(panel).getByRole('button', { name: /Your brand/ }).click()
  await expect(line).toBeFocused()
  await expect(line).toHaveCSS('font-weight', '600')
})

test('at 320x568 the pages get half the screen, on the wall, on an opened page and on the website', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(mine(panel)).toHaveCount(1)
  const half = async (name) => expect((await panel.locator('.xk-sv').boundingBox()).height, name).toBeGreaterThanOrEqual(284)
  await half('the wall')
  await panel.locator('.xk-pg').first().click()
  await expect(panel.locator('.xk-pager')).toBeVisible()
  await half('an opened page')
  await panel.getByRole('button', { name: 'All pages', exact: true }).click()
  await panel.getByRole('button', { name: 'Website', exact: true }).click()
  await half('the website')
  expect(await sideways(page)).toBeLessThanOrEqual(0)
})

test('Back from the plans page opens Export again on the same kit, from the website too', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await panel.getByRole('button', { name: 'Website', exact: true }).click()
  await expect(panel.locator('.xk-site iframe')).toBeVisible()
  await expect(panel.locator('.xk-site iframe').contentFrame().locator('body')).toContainText('Build the kit once')
  await kitCard(panel, 'Foundry').click()
  await expect(panel.locator('.xk-site iframe')).toHaveAttribute('src', /foundry/i)
  await page.waitForTimeout(800)
  await primaryButton(panel).click()
  await expect(page).toHaveURL(/\/plans/)
  await page.goBack()
  await expect(page).toHaveURL(/\/create\/palette/)
  await expect(exportPanel(page)).toBeVisible({ timeout: 15000 })
  await expect(kitCard(exportPanel(page), 'Foundry')).toHaveAttribute('aria-pressed', 'true')
})

test('Back before the plans page has drawn opens Export again too', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await kitCard(panel, 'Foundry').click()
  await expect(kitCard(panel, 'Foundry')).toHaveAttribute('aria-pressed', 'true')
  // Back as soon as the address changes: the router is told of both moves before it draws either.
  await page.evaluate(() => {
    const push = window.history.pushState
    window.history.pushState = function pushState(state, title, url) {
      const out = push.call(this, state, title, url)
      if (String(url).includes('/plans')) { window.__left = true; window.history.back() }
      return out
    }
  })
  await primaryButton(panel).click()
  await page.waitForFunction(() => window.__left)
  await expect(page).toHaveURL(/\/create\/palette/)
  await expect(exportPanel(page)).toBeVisible({ timeout: 15000 })
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('uil4b.exportReturn'))).toBeNull()
  await expect(kitCard(exportPanel(page), 'Foundry')).toHaveAttribute('aria-pressed', 'true')
})

for (const width of [390, 1440]) {
  test(`at ${width}, closing Export after Back from the plans page puts the focus on the Export button`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await kitCard(panel, 'Foundry').click()
    await primaryButton(panel).click()
    await expect(page).toHaveURL(/\/plans/)
    await expect(page.locator('.pricing').first()).toBeVisible()
    await page.goBack()
    await expect(exportPanel(page)).toBeVisible({ timeout: 15000 })
    await expect(exportPanel(page).locator(':focus')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(exportPanel(page)).toHaveCount(0)
    await expect(page.locator('.pnav-export')).toBeFocused()
  })
}

test('offline, picking a shape that was never drawn keeps the pages on show and says so', async ({ page, context }) => {
  await routeKitPage(page)
  const { panel } = await openExport(page)
  await expect(panel.locator('.xk-pg img').first()).toBeVisible()
  await expect(mine(panel)).toHaveCount(1)
  const wide = await panel.locator('.xk-pg').nth(1).boundingBox()
  await context.setOffline(true)
  await panel.getByRole('button', { name: 'A4', exact: true }).click()
  await expect(panel.getByText('A4 pages show when you’re back.')).toBeVisible()
  expect((await panel.locator('.xk-pg').nth(1).boundingBox()).width).toBe(wide.width)
  await expect(mine(panel), 'their own page stays with the pages on show').toHaveCount(1)
  await expect(whose(panel).getByRole('button', { name: /Your brand/ })).toHaveAttribute('aria-pressed', 'true')
  await context.setOffline(false)
  await expect.poll(async () => { const b = await panel.locator('.xk-pg').nth(1).boundingBox(); return b.height > b.width }).toBe(true)
})

test('at 320 the picked kit has a tick, in the lock’s place on a Pro kit, and every name fits its card', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await routeKitPage(page)
  const { panel } = await openExport(page)
  for (const name of ['Toolbook', 'Foundry', 'Fieldwork', 'Daybook']) {
    const card = kitCard(panel, name)
    await card.click()
    await expect(card).toHaveAttribute('aria-pressed', 'true')
    await expect(card.locator('.xk-nm>span:first-child svg')).toBeVisible()
    const box = await card.boundingBox()
    const label = await card.locator('.xk-nm>span:first-child').boundingBox()
    expect(label.x + label.width, name).toBeLessThanOrEqual(box.x + box.width + 1)
  }
})

for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 664], [640, 360], [667, 375], [844, 390]]) {
  test(`at ${width}x${height} a picked kit's name stays on its own card, even where letters draw a little wider`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    for (const name of ['Toolbook', 'Foundry', 'Fieldwork', 'Daybook']) {
      const card = kitCard(panel, name)
      await card.click()
      await expect(card).toHaveAttribute('aria-pressed', 'true')
      const over = await card.evaluate((el, wider) => {
        const r = document.createRange()
        r.selectNodeContents(el.querySelector('.xk-nm>span:first-child'))
        const words = r.getBoundingClientRect()
        // Linux draws the same letters up to about 4% wider than Windows, so on Windows that much is added.
        return words.right + words.width * wider - el.getBoundingClientRect().right
      }, process.platform === 'win32' ? 0.04 : 0)
      expect(over, name).toBeLessThanOrEqual(1)
    }
  })
}

for (const [width, height] of [[320, 568], [390, 600], [390, 664], [768, 1024]]) {
  test(`at ${width}x${height} the bigger website opens with its whole headline on screen`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await panel.getByRole('button', { name: 'Website', exact: true }).click()
    await panel.getByRole('button', { name: 'See it bigger' }).click()
    await expect(panel.locator('.xk-site.is-pan')).toBeVisible()
    const frame = panel.locator('.xk-view iframe')
    const heading = panel.frameLocator('.xk-view iframe').locator('h1').first()
    await expect(heading).toBeVisible({ timeout: 15000 })
    // The letters only: a line's own box runs the full width of the page.
    const words = await heading.evaluate((el) => {
      const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      let right = 0
      while (texts.nextNode()) {
        const r = document.createRange()
        r.selectNodeContents(texts.currentNode)
        for (const b of r.getClientRects()) right = Math.max(right, b.right)
      }
      return right
    })
    expect(words).toBeGreaterThan(300)
    const at = await frame.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x, z: b.width / el.offsetWidth } })
    expect(at.x + words * at.z).toBeLessThanOrEqual(width - 8)
  })
}

for (const [width, height] of [[640, 360], [664, 390], [844, 390]]) {
  test(`a phone on its side at ${width}x${height}: the tick is whole, names stand apart, and nothing passes the margin or wraps`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    const cards = panel.locator('.xk-card')
    for (const i of [0, 1, 2, 3]) {
      await cards.nth(i).click()
      const name = cards.nth(i).locator('.xk-nm>span:first-child')
      await expect.poll(async () => (await name.locator('svg').boundingBox())?.width || 0).toBeGreaterThanOrEqual(12)
      const end = await name.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right })
      if (i < 3) expect(end).toBeLessThanOrEqual((await cards.nth(i + 1).boundingBox()).x - 2)
    }
    await cards.nth(1).click()
    const main = panel.getByRole('button', { name: 'See what Pro adds' })
    const right = (await main.boundingBox()).x + (await main.boundingBox()).width
    for (const seg of await panel.locator('.xk-pk .xk-seg').all()) { const b = await seg.boundingBox(); expect(b.x + b.width).toBeLessThanOrEqual(right + 1) }
    expect(await main.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return { lines: new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size, over: el.scrollWidth > el.clientWidth } })).toEqual({ lines: 1, over: false })
  })
}

for (const height of [768, 900, 1100]) {
  test(`on a computer ${height} tall, the window never cuts through the words of the top bar`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    const top = (await panel.boundingBox()).y
    const words = await page.locator('.pnav-export').first().evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return { y: b.y, height: b.height } })
    expect(top <= words.y || top >= words.y + words.height, `window at ${top}, words ${words.y} to ${words.y + words.height}`).toBe(true)
  })
}

for (const [width, height] of [[320, 568], [390, 664], [768, 1024], [1440, 900]]) {
  test(`with text drawn at twice the size at ${width}x${height}, Close stays on screen, kit names stand apart and no button cuts its words`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await expect(panel).not.toHaveAttribute('data-large')
    await panel.evaluate((el) => {
      const all = [el, ...el.querySelectorAll('*')].map((e) => { const s = getComputedStyle(e); return [e, parseFloat(s.fontSize), parseFloat(s.lineHeight)] })
      for (const [e, size, line] of all) { e.style.setProperty('font-size', `${size * 2}px`, 'important'); if (line) e.style.setProperty('line-height', `${line * 2}px`, 'important') }
    })
    await expect(panel).toHaveAttribute('data-large', 'more')
    const close = panel.getByRole('button', { name: 'Close', exact: true })
    await expect(close).toBeInViewport({ ratio: 1 })
    const box = await close.boundingBox()
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    const faults = await panel.evaluate((el) => {
      const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
      const over = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
      const names = [...el.querySelectorAll('.xk-nm > span:first-child')].map(words)
      const out = names.flatMap((a, i) => names.slice(i + 1).filter((b) => over(a, b)).map(() => 'two kit names overlap'))
      for (const b of el.querySelectorAll('.xk-primary, .xk-edit, .xk-seeall, .xk-tabs button')) {
        const box = b.getBoundingClientRect(), text = words(b)
        if (box.width && (text.left < box.left - 1 || text.right > box.right + 1 || text.bottom > box.bottom + 1 || b.scrollWidth > b.clientWidth + 1 || box.right > window.innerWidth)) out.push(`cut: ${b.innerText}`)
      }
      const tabs = el.querySelector('.xk-tabs').getBoundingClientRect()
      if (tabs.top < el.getBoundingClientRect().top) out.push('the tabs pass the top')
      return out
    })
    expect(faults).toEqual([])
    const main = primaryButton(panel)
    await main.scrollIntoViewIfNeeded()
    await expect(main).toBeInViewport({ ratio: 1 })
  })
}

for (const [how, media, look] of [
  ['with less motion, the bar is full and faint, not stuck part of the way', { reducedMotion: 'reduce' }, (bar) => bar.full && bar.opacity < 0.5],
  ['in forced colours, the bar can be seen', { forcedColors: 'active' }, (bar) => bar.fill !== bar.ground && bar.edge === 'solid'],
]) {
  test(`while the website is being made ${how}`, async ({ page }) => {
    await page.emulateMedia(media)
    await signIn(page, { plan: 'free' })
    await serveExportRoutes(page)
    await page.route(/\/api\/ai\?export=(?!live-preview|kit-page)/, () => {})
    const { panel } = await openExport(page)
    await tab(panel, 'Whole brand kit').click()
    await panel.getByRole('button', { name: 'Website', exact: true }).click()
    await expect(primaryButton(panel)).toHaveText('Download website')
    await primaryButton(panel).click()
    await expect(panel.locator('.xk-bar')).toBeVisible()
    const bar = await panel.locator('.xk-bar').evaluate((el) => {
      const s = getComputedStyle(el.firstElementChild)
      return { full: el.firstElementChild.offsetWidth >= el.clientWidth, opacity: Number(s.opacity), fill: s.backgroundColor, ground: getComputedStyle(el.closest('.xk')).backgroundColor, edge: getComputedStyle(el).borderTopStyle }
    })
    expect(look(bar), JSON.stringify(bar)).toBe(true)
  })
}

test.describe('a phone with larger text', () => {
  test.use({ isMobile: true, hasTouch: true })
  for (const [width, height] of [[320, 568], [360, 640], [390, 664]]) {
    for (const percent of [110, 115, 125, 150]) {
      test(`at ${width}x${height} and ${percent}% text, Close and the main button stay whole, names stand apart, and a new view starts at its top`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await routeKitPage(page)
        const { panel } = await openExport(page)
        await page.addStyleTag({ content: `.xk, .xk * { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important }` })
        await expect(panel).toHaveAttribute('data-large', percent < 135 ? 'some' : 'more')
        await kitCard(panel, 'Foundry').click()
        await expect(panel.getByRole('button', { name: 'Close', exact: true })).toBeInViewport({ ratio: 1 })
        const main = panel.getByRole('button', { name: 'See what Pro adds' })
        if (percent < 135) await expect(main).toBeInViewport({ ratio: 1 })
        expect(await main.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); const a = r.getBoundingClientRect(), b = el.getBoundingClientRect(); return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom })).toBe(true)
        const names = await panel.locator('.xk-nm > span:first-child').evaluateAll((els) => els.map((e) => { const r = document.createRange(); r.selectNodeContents(e); const w = r.getBoundingClientRect(), c = e.closest('.xk-card').getBoundingClientRect(); return w.right <= c.right + 1 }))
        expect(names).toEqual([true, true, true, true])
        await panel.locator('.xk-b').evaluate((el) => { el.scrollTop = 1e5 })
        await panel.getByRole('button', { name: 'Edit content', exact: true }).click()
        await expect(panel.getByRole('heading', { name: 'Edit content' })).toBeVisible()
        await expect.poll(() => panel.locator('.xk-b').evaluate((el) => el.scrollTop)).toBe(0)
        await panel.getByRole('button', { name: 'Back', exact: true }).click()
        const edit = panel.getByRole('button', { name: 'Edit content', exact: true })
        await expect(edit).toBeFocused()
        await expect(edit).toBeInViewport({ ratio: 1 })
      })
    }
  }
})

test.describe('larger text on a phone, upright and on its side', () => {
  test.use({ isMobile: true, hasTouch: true })
  const larger = (page, percent) => page.addStyleTag({ content: `.xk, .xk * { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important }` })
  const whole = (locator, name) => expect(locator, name).toBeInViewport({ ratio: 1 })

  for (const [width, height, percent] of [[320, 568, 115], [320, 568, 130], [390, 664, 130], [664, 390, 115], [664, 390, 130], [844, 390, 105], [844, 390, 130]]) {
    test(`at ${width}x${height} and ${percent}%, the main button shows without scrolling, every choice is 44px wide, and Cancel shows while a file is made`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await signIn(page, { plan: 'free' })
      await serveExportRoutes(page)
      await page.route(/\/api\/ai\?export=(?!live-preview|kit-page)/, () => {})
      const { panel } = await openExport(page)
      await larger(page, percent)
      await expect(panel).toHaveAttribute('data-large', 'some')
      await tab(panel, 'Whole brand kit').click()
      await whole(primaryButton(panel), 'the main button')
      expect(Math.round((await panel.getByRole('button', { name: 'A4', exact: true }).boundingBox()).width)).toBeGreaterThanOrEqual(44)
      if (width > height) {
        const [pages, kits] = [await panel.locator('.xk-st').boundingBox(), await panel.locator('.xk-grid').boundingBox()]
        expect(kits.x, 'the choices sit beside the pages').toBeGreaterThanOrEqual(pages.x + pages.width)
      }
      await panel.getByRole('button', { name: 'Website', exact: true }).click()
      await primaryButton(panel).click()
      await whole(panel.getByRole('button', { name: 'Cancel', exact: true }), 'Cancel')
      await whole(panel.getByRole('button', { name: 'See it bigger' }), 'See it bigger')
    })
  }

  for (const [width, height, percent] of [[844, 390, 105], [667, 375, 115], [844, 390, 200], [320, 568, 115], [390, 664, 200], [768, 1024, 115]]) {
    test(`at ${width}x${height} and ${percent}%, All pages fills the screen with pages`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await routeKitPage(page)
      const { panel } = await openExport(page)
      await larger(page, percent)
      await expect(panel).toHaveAttribute('data-large', percent < 135 ? 'some' : 'more')
      await panel.getByRole('button', { name: /all pages|^See all/i }).first().click()
      await expect.poll(async () => (await panel.locator('.xk-sv').boundingBox()).height, 'the pages get at least half the screen').toBeGreaterThanOrEqual(height / 2)
      await expect(panel.locator('.xk-pg').first()).toBeInViewport({ ratio: 0.8 })
    })
  }

  // MUTATION: delete the `position:static` rule for .xk-ft under (max-width:639px) and (max-height:520px).
  for (const percent of [115, 200]) test(`at 568x320 and ${percent}%, the price and its button never lie over the kits`, async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await kitCard(panel, 'Foundry').evaluate((el) => el.click())
    await expect(panel.locator('#xk-gate-h')).toBeVisible()
    await larger(page, percent)
    await expect(panel).toHaveAttribute('data-large', percent < 135 ? 'some' : 'more')
    for (const part of [kitCard(panel, 'Fieldwork'), panel.locator('.xk-gate'), panel.getByRole('link', { name: 'See what Pro adds' }).or(panel.getByRole('button', { name: 'See what Pro adds' })).first()]) {
      await part.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      const hit = await part.evaluate((el) => { const r = el.getBoundingClientRect(); const on = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return Boolean(on) && (el.contains(on) || on.contains(el) || on.closest('label') === el.closest('label') && Boolean(el.closest('label'))) })
      expect(hit, 'nothing covers it once it is scrolled to').toBe(true)
    }
  })

  test('at 200%, the About box is whole on screen when it has the focus', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await larger(page, 200)
    await expect(panel).toHaveAttribute('data-large', 'more')
    await panel.getByRole('button', { name: 'Edit content' }).click()
    const about = panel.locator('textarea')
    await panel.getByLabel('Brand line').focus()
    await page.keyboard.press('Tab')
    await expect(about).toBeFocused()
    await whole(about, 'the About box')
  })

  test('at 320 and 200%, the example email in the log in shows whole', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await larger(page, 200)
    await expect(panel).toHaveAttribute('data-large', 'more')
    await panel.getByRole('button', { name: 'Save as PDF' }).click()
    const email = panel.locator('input[type="email"]')
    await expect(email).toBeVisible()
    // The words drawn at the placeholder's own size, against the room inside the box.
    const room = await email.evaluate((el) => {
      const box = getComputedStyle(el), hint = getComputedStyle(el, '::placeholder'), pen = document.createElement('canvas').getContext('2d')
      pen.font = `${hint.fontWeight} ${hint.fontSize} ${hint.fontFamily}`
      return el.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight) - pen.measureText(el.placeholder).width
    })
    expect(room).toBeGreaterThanOrEqual(0)
  })

  for (const width of [320, 390]) {
    test(`at ${width} and 200%, "No account? Create one" reads as one sentence`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 })
      await routeKitPage(page)
      const { panel } = await openExport(page)
      await larger(page, 200)
      await expect(panel).toHaveAttribute('data-large', 'more')
      await panel.getByRole('button', { name: 'Save as PDF' }).click()
      const link = panel.locator('.auth-link:has(.auth-link-strong)')
      await expect(link).toBeVisible()
      // Each word starts to the right of the one before it, or on a lower line.
      const inOrder = await link.evaluate((el) => {
        const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), at = []
        while (texts.nextNode()) for (const m of texts.currentNode.data.matchAll(/\S+/g)) {
          const r = document.createRange()
          r.setStart(texts.currentNode, m.index); r.setEnd(texts.currentNode, m.index + m[0].length)
          at.push(r.getBoundingClientRect())
        }
        return at.length > 2 && at.every((b, i) => !i || b.top >= at[i - 1].bottom - 4 || (Math.abs(b.top - at[i - 1].top) < 4 && b.left >= at[i - 1].right))
      })
      expect(inOrder).toBe(true)
      expect(await link.locator('.auth-link-strong').evaluate((el) => el.getClientRects().length), 'the link itself stays on one line').toBe(1)
    })
  }

  test('at 200%, going back from the log in shows the button that has the focus', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await routeKitPage(page)
    const { panel } = await openExport(page)
    await larger(page, 200)
    await expect(panel).toHaveAttribute('data-large', 'more')
    await panel.getByRole('button', { name: 'Save as PDF' }).click()
    await expect(panel.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
    await panel.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(panel.getByRole('button', { name: 'Save as PDF' })).toBeVisible()
    await whole(panel.locator(':focus'), 'what has the focus')
  })
})

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test(`at ${width}x${height}, redrawing the pages adds no step to Back, so one Back still closes Export`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await serveExportRoutes(page)
    await signIn(page, { plan: 'pro' })
    const { panel } = await openExport(page)
    const book = panel.locator('.xk-wall iframe[title$="your brand"]')
    const drawnBook = async () => { await expect(book).toHaveCount(1, { timeout: 20000 }); await page.waitForTimeout(800) }
    await drawnBook()
    const steps = await page.evaluate(() => window.history.length)
    for (const shape of ['A4', 'Wide']) { await shapeTile(panel, shape).click(); await drawnBook() }
    // The wall is laid out again for a new width: the same pages, drawn into a new layout.
    await page.setViewportSize({ width: width - 40, height })
    await drawnBook()
    expect(await page.evaluate(() => window.history.length)).toBe(steps)
    await page.goBack()
    await expect(panel).toHaveCount(0)
  })
}

for (const how of ['shape', 'kit']) {
  test(`sample pages that come back after a change of ${how} fill the kit cards too`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await routeKitPage(page)
    let fail = true
    await page.route(SAMPLES, (route) => (fail ? route.fulfill({ status: 503, body: '' }) : route.fallback()))
    const { panel } = await openExport(page)
    await expect(stageNote(panel)).toContainText('The sample pages didn’t load.')
    await expect(panel.locator('.xk-card .xk-blank').first()).toBeAttached()
    fail = false
    if (how === 'shape') await shapeTile(panel, 'A4').click()
    else await kitCard(panel, 'Foundry').click()
    await expect(stageNote(panel)).toHaveCount(0)
    await expect(panel.locator('.xk-card .xk-blank')).toHaveCount(0)
  })
}
