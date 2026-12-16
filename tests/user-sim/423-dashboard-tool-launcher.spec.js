// The /projects tool launcher ("Your tools"): pins, keyboard, the colour search, the first-visit list.
//
// Pins live in localStorage under `vs-pinned-tools`. Nothing writes a pin for someone: a key nobody wrote reads as
// empty, and an id this board does not own (the older board shared the key) is kept when a pin is made or removed.
//
// MUTATION (make the change, the named test goes red, put it back):
//   ToolsLauncher.jsx togglePin: drop the `pins.length >= PIN_MAX` check         -> "a ninth pin is refused"
//   ToolsLauncher.jsx Row: aria-pressed={pinned} -> aria-pressed={false}         -> "pinning a tool ..."
//   tools.js writePins: drop `...others`                                          -> "ids the board does not own survive an unpin"
//   tools.js readPins/FIRST_TOOLS or the `!pins.length` term on the heading       -> "Three to try first appears ..."
//   ToolsLauncher.jsx onListKey: remove the ArrowDown branch                      -> "arrow keys move through the tool rows"
//   ToolsLauncher.jsx hexRows: drop one row                                       -> "a hex search shows three rows"
//   ToolsLauncher.jsx band: remove the `.dc-strip` element                        -> "the stage band names the pointed-at tool ..."
//   ToolsLauncher.jsx onSlash: remove the listener                                -> "/ focuses the find field"
import { test, expect } from './base.js'
import { go, watch, signIn, expectRendered } from './helpers.js'
import { complete, half, ago, MINUTE } from './fixtures/dashboard-projects.js'

const KEY = 'vs-pinned-tools'
// Eight ids this board owns, in a fixed order, and a ninth to try to add.
const EIGHT = ['icons', 'file-converter', 'palette', 'contrast', 'font-pair', 'type-scale', 'tint', 'semantic']
const NINTH = 'gradient'

const seedPins = (page, ids) => page.addInitScript(({ key, value }) => {
  try {
    if (sessionStorage.getItem('__t423_seeded') === '1') return
    sessionStorage.setItem('__t423_seeded', '1')
    if (value) localStorage.setItem(key, JSON.stringify(value))
  } catch { /* a blocked store is the app's problem */ }
}, { key: KEY, value: ids })

const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)
const rawKey = (page) => page.evaluate((key) => localStorage.getItem(key), KEY)
const rowOf = (page, id) => page.locator(`.dc-launch li.dc-it[data-id="${id}"]`)

async function open(page, { pins } = {}) {
  await page.setViewportSize({ width: 1440, height: 900 })
  if (pins !== undefined) await seedPins(page, pins)
  await signIn(page, { plan: 'free', projects: [complete('p-done', 'Violet Lime', ago(10 * MINUTE)), half()] })
  await go(page, '/projects')
  await expectRendered(page, '/projects')
  await expect(page.getByRole('heading', { name: 'Your tools', level: 1 })).toBeVisible()
}

test.describe('the tool launcher on /projects', () => {
  test('Three to try first appears with no stored key, and nothing is written by looking', async ({ page }) => {
    watch(page, 'a designer who has never pinned a tool')
    await open(page)
    const group = page.locator('.dc-grp').filter({ has: page.getByRole('heading', { name: 'Three to try first' }) })
    await expect(group).toBeVisible()
    await expect(group.locator('li.dc-it')).toHaveCount(3)
    await expect(group.locator('li.dc-it').evaluateAll((els) => els.map((e) => e.dataset.id))).resolves.toEqual(['palette', 'contrast', 'font-pair'])
    await expect(page.getByRole('heading', { name: 'Pinned', level: 2 })).toHaveCount(0)
    expect(await rawKey(page), 'no pin is written for them').toBeNull()
  })

  test('pinning a tool toggles aria-pressed, writes only that id, and unpinning clears it', async ({ page }) => {
    watch(page, 'a designer pinning the palette builder')
    await open(page)
    const pin = rowOf(page, 'palette').first().locator('.dc-pin')
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    await pin.click()
    await expect(pin).toHaveAttribute('aria-pressed', 'true')
    expect(await stored(page)).toEqual(['palette'])
    await expect(page.getByRole('heading', { name: 'Pinned', level: 2 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Three to try first' })).toHaveCount(0)
    await pin.click()
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    expect(await stored(page)).toEqual([])
  })

  test('a ninth pin is refused, said in words, and the stored list is unchanged', async ({ page }) => {
    watch(page, 'a designer with eight pinned tools')
    await open(page, { pins: EIGHT })
    await page.locator('#dc-q').fill('gradient')
    const pin = rowOf(page, NINTH).first().locator('.dc-pin')
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    await pin.click()
    await expect(pin, 'still not pinned').toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('status').filter({ hasText: 'You can pin 8 tools. Unpin one to make room.' })).toBeVisible()
    expect(await stored(page), 'the eight stay as they were').toEqual(EIGHT)
  })

  test('ids the board does not own survive an unpin', async ({ page }) => {
    watch(page, 'a designer whose older board stored pins for tools this board does not have')
    const OLD = ['color-studio', 'made-up-tool']
    await open(page, { pins: ['palette', ...OLD] })
    const pinned = page.locator('.dc-grp').filter({ has: page.getByRole('heading', { name: 'Pinned', level: 2 }) })
    await expect(pinned.locator('li.dc-it'), 'only the owned id is shown').toHaveCount(1)
    expect(await stored(page), 'reading rewrote nothing').toEqual(['palette', ...OLD])
    await pinned.locator('li.dc-it[data-id="palette"] .dc-pin').click()
    expect(await stored(page), 'the unpin removed palette and kept the other ids').toEqual(OLD)
  })

  test('arrow keys move through the tool rows one at a time, and Up from the first row returns to the find field', async ({ page }) => {
    watch(page, 'a keyboard user going down the tools')
    await open(page)
    const links = page.locator('.dc-launch [data-nav]')
    await links.first().focus()
    await page.keyboard.press('ArrowDown')
    await expect(links.nth(1), 'Down moves to the next row').toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(links.nth(2)).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(links.nth(1)).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(links.first()).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(page.locator('#dc-q'), 'Up from the first row goes back to the field').toBeFocused()
  })

  // SOURCE FAULT (open): the field's onKey ArrowDown focuses the first row (ToolsLauncher.jsx, onKey) and the same keydown then
  // bubbles to the list's onListKey on the <nav>, which sees that row focused and moves on to the second. Down from the field lands
  // on row 2. test.fail() keeps this red-by-design until onKey stops the event; delete the marker then.
  test('Down from the find field lands on the first row', async ({ page }) => {
    watch(page, 'a keyboard user leaving the find field')
    await open(page)
    await page.locator('#dc-q').focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('.dc-launch [data-nav]').first()).toBeFocused()
  })

  test('a hex search shows three rows, each naming the colour, and no tool matches', async ({ page }) => {
    watch(page, 'a designer pasting a colour')
    await open(page)
    await page.locator('#dc-q').fill('#e8b23a')
    const rows = page.locator('.dc-launch li.hexrow')
    await expect(rows).toHaveCount(3)
    await expect(rows.locator('a.nm')).toHaveText([
      'Check #E8B23A for contrast',
      'Make tints of #E8B23A',
      'Start a palette from #E8B23A',
    ])
    await expect(page.getByRole('heading', { name: 'Use #E8B23A in', level: 2 })).toBeVisible()
  })

  test('the stage band names the pointed-at tool with a four-colour strip and no tool picture', async ({ page }) => {
    watch(page, 'a designer looking at the contrast checker on the stage band')
    await open(page)
    await rowOf(page, 'contrast').first().hover()
    const stage = page.locator('.dc-stage')
    const name = (await rowOf(page, 'contrast').first().locator('a.nm').textContent()).trim()
    await expect(stage.getByRole('heading', { level: 2 })).toHaveText(name)
    await expect(stage.locator('.dc-strip > i'), 'the strip is the brand it will open with: four segments').toHaveCount(4)
    await expect(stage.locator('.dc-con, .dc-stagepv, .dc-sample, .dc-scene'), 'no drawn tool picture or sample line').toHaveCount(0)
    await expect(stage.locator('a.dc-btn')).toHaveText(`Open ${name}`)
  })

  test('/ focuses the find field on /projects, with no dialog and no header search', async ({ page }) => {
    watch(page, 'a designer pressing slash')
    await open(page)
    await page.locator('body').click({ position: { x: 5, y: 300 } })
    await page.keyboard.press('/')
    await expect(page.locator('#dc-q')).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.pnav-search-field'), 'the header search is hidden here').toHaveCount(0)
    await page.keyboard.type('colour')
    await expect(page.locator('#dc-q')).toHaveValue('colour')
  })
})
