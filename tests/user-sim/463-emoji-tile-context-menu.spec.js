// THE EMOJI TILE'S RIGHT-CLICK MENU: COPY, COPY CODE, DOWNLOAD; THE SAME MENU FROM THE KEYBOARD.
//
// What a person relies on:
//   - right-clicking an emoji tile in /create/emoji opens the house menu with three rows: Copy, Copy
//     code and Download (emoji have no groups in the data model, so there is no Add to group row);
//   - Copy puts the emoji character on the clipboard, Copy code the code points the dialog lists;
//   - Download is Pro: a Free viewer gets the Pro popup for emoji export (its link goes to /plans)
//     and no file, and nothing is sent to the export route; a Pro viewer gets a PNG the server drew;
//   - Shift+F10 and the Menu key open the same menu from a focused tile, and Escape closes it and
//     puts focus back on that tile.
//
// The Pro file comes from the real handler (serveGlyphExport) answering as a verified Pro account, with
// the art set's answer stubbed, the way 268-icon-editor-stroke.spec.js does it.
//
// HOW TO SEE EACH FAIL (src/ unless named):
//   EmojiGrid.jsx the cell's onContextMenu removed                                  -> every right-click test
//   useEmojiTileMenu.jsx the 'copy' row copies formatCodePoints(state.shown)         -> "Copy puts the character ..."
//   useEmojiTileMenu.jsx the 'code' row copies `state.shown`                         -> "Copy puts the character ..." (code half)
//   useEmojiTileMenu.jsx download `isPro ? downloadEmoji(state) : onOpen(...)` becomes `downloadEmoji(state)` always
//                                                                                    -> "Free: Download shows the Pro prompt ..."
//   useEmojiTileMenu.jsx `format: FORMAT` becomes 'svg' (the filename ends .svg)      -> "Pro: Download saves the PNG ..."
//   EmojiGrid.jsx the cell's onKeyDown removed                                       -> "Shift+F10 opens it ..."
//   useEmojiTileMenu.jsx `returnTo={state?.cell || null}` becomes `null`              -> "Escape closes the menu and returns focus ..."
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { serveGlyphExport } from '../../api/_lib/library/glyphExport.js'

test.use({ viewport: { width: 1440, height: 900 } })

const ROUTE = '/create/emoji'
const WAVE = '\u{1F44B}'
const isExport = (u) => u.pathname === '/api/ai' && u.searchParams.get('export') === 'glyph'
const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText())

/**
 * The page has stopped scrolling. Right after a search the library can still move the page (the results
 * list settles and the scroll position follows); a pointer-placed menu closes on any scroll, so a menu
 * opened in that window is closed again by it. Waits for the scroll position to hold for 600 ms.
 */
const pageStill = (page) => page.evaluate(() => new Promise((resolve) => {
  let last = window.scrollY
  let since = performance.now()
  const tick = () => {
    if (window.scrollY !== last) { last = window.scrollY; since = performance.now() }
    if (performance.now() - since >= 600) resolve(last)
    else requestAnimationFrame(tick)
  }
  tick()
}))

async function findWave(page) {
  const field = page.locator('input[type="search"]')
  await field.click()
  await field.fill('waving hand')
  const cell = page.locator(`.emoji-cell[title^="Details for ${WAVE}"]`)
  await expect(cell).toHaveCount(1, { timeout: 15_000 })
  await pageStill(page)
  return cell
}

/** Answer the export route by running the real handler as a verified Pro account; the art set's answer is stubbed. */
async function serveExportAsPro(page, asked) {
  await page.route(isExport, async (route) => {
    const req = route.request()
    asked.push(req.postDataJSON())
    let status = 500
    let payload = null
    const res = {
      setHeader() {},
      status(code) { status = code; return res },
      json(body) { payload = body; return res },
    }
    await serveGlyphExport(
      { method: req.method(), headers: { authorization: 'Bearer test' }, body: req.postDataJSON() },
      res,
      {
        verifyIdToken: async () => ({ uid: 'pro-1', email: 'pro@example.com', email_verified: true }),
        readUser: async () => ({ lifetimeEntitlement: { active: true } }),
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          json: async () => ({ prefix: 'noto', icons: { 'waving-hand': { body: '<circle cx="64" cy="64" r="48"/>' } }, width: 128, height: 128 }),
        }),
      },
    )
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(payload) })
  })
}

test('right-click shows Copy, Copy code and Download', async ({ page }) => {
  watch(page, 'a visitor right-clicking an emoji')
  await go(page, ROUTE)
  const cell = await findWave(page)
  await cell.click({ button: 'right' })
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitem')).toHaveText(['Copy', 'Copy code', 'Download'])
})

test('Copy puts the character on the clipboard, Copy code the code points', async ({ page }) => {
  watch(page, 'a visitor copying an emoji from its menu')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  await go(page, ROUTE)
  const cell = await findWave(page)
  await cell.click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Copy', exact: true }).click()
  await expect.poll(() => clipboard(page)).toBe(WAVE)
  await expect(page.getByRole('menu')).toBeHidden()
  await pageStill(page)

  await cell.click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Copy code', exact: true }).click()
  await expect.poll(() => clipboard(page)).toMatch(/1F44B/i)
})

test('Free: Download shows the Pro prompt, links to /plans and saves no file', async ({ page }) => {
  watch(page, 'a free visitor choosing Download')
  const asked = []
  await page.route(isExport, (route) => { asked.push(route.request().postDataJSON()); return route.abort() })
  let downloaded = false
  page.on('download', () => { downloaded = true })
  await go(page, ROUTE)
  const cell = await findWave(page)
  await cell.click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Download' }).click()
  const wall = page.getByRole('dialog', { name: 'Take this emoji with you', exact: true })
  await expect(wall).toBeVisible()
  await expect(wall.getByRole('link', { name: 'See all plans' }).first()).toHaveAttribute('href', '/plans')
  await page.waitForTimeout(250)
  expect(downloaded, 'a Free Download saved a file').toBe(false)
  expect(asked, 'a Free Download asked the server for a file').toEqual([])
})

test('Pro: Download saves the PNG the server draws', async ({ page }) => {
  watch(page, 'a Pro member downloading an emoji from its menu')
  const asked = []
  await serveExportAsPro(page, asked)
  await signIn(page, { plan: 'pro' })
  await go(page, ROUTE)
  const cell = await findWave(page)
  await cell.click({ button: 'right' })
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: 'Download' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/waving-hand.*\.png$/)
  expect(asked[0]).toMatchObject({ kind: 'emoji', name: 'waving-hand', format: 'png' })
})

test('Shift+F10 opens it from a focused tile, and the Menu key does too', async ({ page }) => {
  watch(page, 'a keyboard user opening an emoji menu')
  await go(page, ROUTE)
  const cell = await findWave(page)
  await cell.focus()
  await page.keyboard.press('Shift+F10')
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitem')).toHaveText(['Copy', 'Copy code', 'Download'])
  await expect(menu.getByRole('menuitem', { name: 'Copy', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()

  await cell.focus()
  await page.keyboard.press('ContextMenu')
  await expect(menu).toBeVisible()
})

test('Escape closes the menu and returns focus to the tile', async ({ page }) => {
  watch(page, 'a visitor dismissing an emoji menu')
  await go(page, ROUTE)
  const cell = await findWave(page)
  await cell.click({ button: 'right' })
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(cell).toBeFocused()
})
