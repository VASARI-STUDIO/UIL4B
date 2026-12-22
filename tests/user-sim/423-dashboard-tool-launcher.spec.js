// The /projects tools: pins, the colour search and the "/" key.
//
// Pins live in localStorage under `vs-pinned-tools`. Nothing writes a pin for someone: a key nobody wrote reads as
// empty, and an id this page does not own (an older board shared the key) is kept when a pin is made or removed.
//
// MUTATION (make the change, the named test goes red, put it back):
//   Finder.jsx togglePin: drop the `pins.length >= PIN_MAX` check       -> "a ninth pin is refused"
//   Finder.jsx pinButton: aria-pressed={false}                          -> "pinning a tool ..."
//   tools.js writePins: drop `...others`                                -> "ids this page does not own survive an unpin"
//   Finder.jsx: drop `if (colour) return ...` in mode()                 -> "a typed colour ..."
//   Finder.jsx: remove the "/" keydown listener                         -> "/ focuses the field"
import { test, expect } from './base.js'
import { go, watch, signIn, expectRendered } from './helpers.js'
import { complete, half, ago, MINUTE } from './fixtures/dashboard-projects.js'

const KEY = 'vs-pinned-tools'
// Eight ids this page owns, in a fixed order, and a ninth to try to add.
const EIGHT = ['icons', 'file-converter', 'palette', 'contrast', 'font-pair', 'type-scale', 'tint', 'semantic']
const NINTH = 'gradient'

const seedPins = (page, ids) => page.addInitScript(({ key, value }) => {
  try {
    if (sessionStorage.getItem('__t423_seeded') === '1') return
    sessionStorage.setItem('__t423_seeded', '1')
    localStorage.setItem(key, JSON.stringify(value))
  } catch { /* a blocked store is the app's problem */ }
}, { key: KEY, value: ids })

const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)
const tool = (page, id) => page.locator(`.ws-tools li[data-tool="${id}"]`)
const pinOf = (page, id) => tool(page, id).getByRole('button', { name: /^Pin / })
const field = (page) => page.getByRole('textbox', { name: 'Find a tool or project, or paste a colour' })

async function open(page, { pins } = {}) {
  await page.setViewportSize({ width: 1440, height: 900 })
  if (pins) await seedPins(page, pins)
  await signIn(page, { plan: 'free', projects: [complete('p-done', 'Violet Lime', ago(10 * MINUTE)), half()] })
  await go(page, '/projects')
  await expectRendered(page, '/projects')
  await expect(page.getByRole('heading', { name: 'Your workspace', level: 1 })).toBeVisible()
}

test.describe('the tools on /projects', () => {
  test('with no stored pins nothing is pinned, and looking writes nothing', async ({ page }) => {
    watch(page, 'a designer who has never pinned a tool')
    await open(page)
    await expect(page.locator('.ws-tools li[data-tool]').first()).toBeVisible()
    await expect(page.locator('.ws-pin[aria-pressed="true"]')).toHaveCount(0)
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY), 'no pin is written for them').toBeNull()
  })

  test('pinning a tool toggles aria-pressed, writes only that id, and unpinning clears it', async ({ page }) => {
    watch(page, 'a designer pinning the palette builder')
    await open(page)
    await page.getByRole('button', { name: 'Choose pinned tools' }).click()
    const pin = pinOf(page, 'palette')
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    await pin.click()
    await expect(pin).toHaveAttribute('aria-pressed', 'true')
    expect(await stored(page)).toEqual(['palette'])
    await pin.click()
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    expect(await stored(page)).toEqual([])
  })

  test('a ninth pin is refused, said in words, and the stored list is unchanged', async ({ page }) => {
    watch(page, 'a designer with eight pinned tools')
    await open(page, { pins: EIGHT })
    await page.getByRole('button', { name: 'Choose pinned tools' }).click()
    const pin = pinOf(page, NINTH)
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    await pin.click()
    await expect(pin, 'still not pinned').toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('.toast.show').filter({ hasText: 'You can pin up to 8 tools. Unpin one first.' })).toBeVisible()
    expect(await stored(page), 'the eight stay as they were').toEqual(EIGHT)
  })

  test('ids this page does not own survive an unpin', async ({ page }) => {
    watch(page, 'a designer whose older board stored pins for tools this page does not have')
    const OLD = ['color-studio', 'made-up-tool']
    await open(page, { pins: ['palette', ...OLD] })
    await expect(page.locator('.ws-pin[aria-pressed="true"]'), 'only the owned id is shown').toHaveCount(1)
    expect(await stored(page), 'reading rewrote nothing').toEqual(['palette', ...OLD])
    await page.getByRole('button', { name: 'Choose pinned tools' }).click()
    await pinOf(page, 'palette').click()
    expect(await stored(page), 'the unpin removed palette and kept the other ids').toEqual(OLD)
  })

  test('a typed colour puts the four tools that take it first and dims the rest', async ({ page }) => {
    watch(page, 'a designer pasting a colour')
    await open(page)
    await field(page).fill('#e8b23a')
    await expect(page.locator('.ws-count')).toHaveText('4 tools take this colour')
    const order = await page.locator('.ws-tools li[data-tool]').evaluateAll((els) => els.slice(0, 4).map((e) => e.dataset.tool))
    expect(order.sort()).toEqual(['contrast', 'gradient', 'palette', 'tint'])
    await expect(page.locator('.ws-tools li[data-tool]:not(.ws-dim)')).toHaveCount(4)
    await expect(tool(page, 'palette').locator('a')).toHaveAttribute('aria-label', /opens with #E8B23A$/)
    await expect(tool(page, 'emoji')).toHaveClass(/ws-dim/)
  })

  test('/ focuses the field, with no dialog', async ({ page }) => {
    watch(page, 'a designer pressing slash')
    await open(page)
    await page.locator('body').click({ position: { x: 5, y: 300 } })
    await page.keyboard.press('/')
    await expect(field(page)).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.keyboard.type('colour')
    await expect(field(page)).toHaveValue('colour')
  })
})
