// A RIGHT-CLICK OR THE CONTEXT-MENU KEY ON A LIBRARY TILE OPENS A REAL MENU.
//
//   - Right-click opens role=menu with Copy SVG, Copy name, Open in editor, Add to group.
//   - Shift+F10 and the ContextMenu key open it on a focused tile; Up and Down move, Escape closes
//     and returns focus to the tile, a press outside closes it.
//   - The menu stays inside the viewport, even for a tile at the right edge.
//   - Copy SVG obeys the Free daily allowance: a capped copy opens the limit prompt and writes nothing.
//   - Copy SVG writes the artwork; Open in editor opens the editor; Add to group asks a signed-out viewer to sign in.
//
// HOW TO SEE EACH FAIL (src/pages/IconLibrary.jsx, src/styles/deferred/library.css):
//   remove the onContextMenu handler from IconCell                        -> "right-click opens a menu"
//   drop the F10 / ContextMenu branch in IconCell's onKeyDown             -> "Shift+F10 and the ContextMenu key"
//   remove the ArrowDown branch in TileMenu onKeyDown                      -> "Up and Down move"
//   make Escape call onClose(false)                                        -> "Escape closes and returns focus"
//   remove the pointerdown listener in TileMenu                            -> "a press outside closes it"
//   remove the Math.min clamp in TileMenu's layout effect                  -> "the menu stays inside the viewport"
//   remove the copyLimitReached check in copyTileSvg                       -> "a capped Copy SVG opens the limit prompt"
//   make "Open in editor" call nothing                                     -> "Open in editor opens the editor"
//   skip requireLogin in addTileToGroup                                    -> "Add to group asks a signed-out viewer to sign in"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'someone using the right-click menu on an icon tile'
const COPY_DAY_KEY = 'vs-icon-copy-day'

async function open(browser, { width = 1440, height = 900, seed } = {}) {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width, height }, permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  if (seed) await page.addInitScript(seed.fn, seed.arg)
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic[data-ic]').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  return { ctx, page, cell }
}

const menu = (page) => page.getByRole('menu', { name: 'Icon actions' })
const ITEMS = ['Copy SVG', 'Copy name', 'Open in editor', 'Add to group']

test('right-click opens a menu with the four actions', async ({ browser }) => {
  const { ctx, page, cell } = await open(browser)
  await cell.click({ button: 'right' })
  await expect(menu(page)).toBeVisible()
  await expect(menu(page).getByRole('menuitem')).toHaveText(ITEMS)
  await expect(page.locator('.ied-ground')).toHaveCount(0)
  await ctx.close()
})

test('Shift+F10 and the ContextMenu key open it on a focused tile; Up and Down move; Escape closes and returns focus', async ({ browser }) => {
  const { ctx, page, cell } = await open(browser)
  await cell.focus()
  await page.keyboard.press('Shift+F10')
  await expect(menu(page)).toBeVisible()
  await expect(menu(page).getByRole('menuitem', { name: 'Copy SVG' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(menu(page).getByRole('menuitem', { name: 'Copy name' })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(menu(page).getByRole('menuitem', { name: 'Add to group' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(cell).toBeFocused()
  await page.keyboard.press('ContextMenu')
  await expect(menu(page)).toBeVisible()
  await ctx.close()
})

test('a press outside closes it', async ({ browser }) => {
  const { ctx, page, cell } = await open(browser)
  await cell.click({ button: 'right' })
  await expect(menu(page)).toBeVisible()
  await page.mouse.click(2, 2)
  await expect(menu(page)).toHaveCount(0)
  await ctx.close()
})

test('the menu stays inside the viewport', async ({ browser }) => {
  const { ctx, page, cell } = await open(browser, { width: 390, height: 600 })
  const box = await cell.boundingBox()
  // A press at the very corner of the screen would put a 192px menu half outside it.
  await cell.click({ button: 'right', position: { x: box.width - 2, y: box.height - 2 } })
  await expect(menu(page)).toBeVisible()
  const m = await menu(page).boundingBox()
  expect(m.x).toBeGreaterThanOrEqual(0)
  expect(m.y).toBeGreaterThanOrEqual(0)
  expect(m.x + m.width).toBeLessThanOrEqual(390)
  expect(m.y + m.height).toBeLessThanOrEqual(600)
  await ctx.close()
})

test('Copy SVG puts the artwork on the clipboard', async ({ browser }) => {
  const { ctx, page, cell } = await open(browser)
  await cell.click({ button: 'right' })
  await menu(page).getByRole('menuitem', { name: 'Copy SVG' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText()), { timeout: 20_000 }).toContain('<svg')
  await ctx.close()
})

test('a capped Copy SVG opens the limit prompt and writes nothing', async ({ browser }) => {
  const day = new Date()
  const today = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
  const { ctx, page, cell } = await open(browser, {
    seed: { fn: ([key, d]) => { localStorage.setItem(key, JSON.stringify({ date: d, count: 999 })) }, arg: [COPY_DAY_KEY, today] },
  })
  await page.evaluate(() => navigator.clipboard.writeText('untouched'))
  await cell.click({ button: 'right' })
  await menu(page).getByRole('menuitem', { name: 'Copy SVG' }).click()
  await expect(page.getByRole('dialog', { name: /free copy limit/ })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('untouched')
  await ctx.close()
})

test('Copy name puts the icon name on the clipboard', async ({ browser }) => {
  const { ctx, page, cell } = await open(browser)
  const name = (await cell.locator('.ic-name').innerText()).trim()
  await cell.click({ button: 'right' })
  await menu(page).getByRole('menuitem', { name: 'Copy name' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(name)
  await ctx.close()
})

test('Open in editor opens the editor', async ({ browser }) => {
  const { ctx, page, cell } = await open(browser)
  await cell.click({ button: 'right' })
  await menu(page).getByRole('menuitem', { name: 'Open in editor' }).click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  await ctx.close()
})

test('Add to group asks a signed-out viewer to sign in', async ({ browser }) => {
  const { ctx, page, cell } = await open(browser)
  await cell.click({ button: 'right' })
  await menu(page).getByRole('menuitem', { name: 'Add to group' }).click()
  await expect(page.getByRole('dialog').filter({ hasText: /log in|sign in|continue with/i }).first()).toBeVisible({ timeout: 10_000 })
  await ctx.close()
})
