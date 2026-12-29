// A PHONE MENU WITH MORE ROWS THAN ROOM.
//
// Palette's Colour actions menu has fourteen rows and Remove is the last. It used to end exactly
// between two rows on common phones, so it read as finished and nobody met Swap, Insert or Remove.
// Now a sheet that cannot show everything ends part way through a row and fades there, and a key
// that moves to a row out of sight brings it into sight.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ hasTouch: true, isMobile: true })

const menu = (page) => page.getByRole('menu', { name: 'Colour actions' })

/** What the sheet shows: how much of the row at its bottom edge, and whether it says there is more. */
const edge = (sheet) => sheet.evaluate((el) => {
  const { top, bottom } = el.getBoundingClientRect()
  const rows = [...el.querySelectorAll('[data-menu-row]')].map((row) => {
    const r = row.getBoundingClientRect()
    return { name: row.textContent.trim(), shown: (Math.min(bottom, r.bottom) - Math.max(top, r.top)) / r.height }
  })
  return {
    more: el.hasAttribute('data-more'),
    hidden: rows.filter((r) => r.shown <= 0).length,
    cut: rows.filter((r) => r.shown > 0.02 && r.shown < 0.98).map((r) => r.shown),
    last: rows.at(-1),
  }
})

async function openActions(page, width, height) {
  await page.setViewportSize({ width, height })
  watch(page, `someone changing one colour on a ${width}x${height} phone`)
  await go(page, '/create/palette')
  await expect(page.locator('.plb-col')).toHaveCount(5)
  await page.getByRole('button', { name: /^More actions for SECONDARY/ }).tap()
  await expect(menu(page)).toBeVisible()
}

// BREAK: in Menu.jsx make cutSheet return at its first line.
for (const [width, height] of [[320, 568], [390, 600], [390, 664], [390, 844], [664, 390]]) {
  test(`${width}x${height}: a menu with more below ends part way through a row, and Remove is there to scroll to`, async ({ page }) => {
    await openActions(page, width, height)
    const start = await edge(menu(page))
    expect(start.hidden, 'this menu does not fit here').toBeGreaterThan(0)
    expect(start.more, 'the sheet says there is more').toBe(true)
    expect(start.cut, 'one row is cut by the bottom edge').toHaveLength(1)
    expect(start.cut[0]).toBeGreaterThan(0.4)
    expect(start.cut[0]).toBeLessThan(0.7)

    await menu(page).evaluate((el) => { el.scrollTop = el.scrollHeight })
    await expect.poll(async () => (await edge(menu(page))).more, 'nothing is faded at the end').toBe(false)
    expect((await edge(menu(page))).last.shown).toBeGreaterThan(0.98)
    await menu(page).getByRole('menuitem', { name: 'Remove' }).tap()
    await expect(page.locator('.plb-col')).toHaveCount(4)
  })
}

// BREAK: in Menu.jsx drop the resize listener that calls cutSheet.
test('turning the phone with the menu open cuts a row again', async ({ page }) => {
  await openActions(page, 390, 664)
  for (const [width, height] of [[664, 390], [390, 600], [320, 568]]) {
    await page.setViewportSize({ width, height })
    await expect.poll(async () => {
      const { more, cut } = await edge(menu(page))
      return more && cut.length === 1 && cut[0] > 0.4 && cut[0] < 0.7
    }, `${width}x${height}`).toBe(true)
  }
})

// BREAK: in Menu.jsx make focusRow only focus.
test('keys never move to a row that is out of sight', async ({ page }) => {
  await openActions(page, 390, 600)
  const focused = () => page.evaluate(() => {
    const row = document.activeElement
    const list = row.closest('[role="menu"]')
    if (!list || !row.matches('[data-menu-row]')) return null
    const a = row.getBoundingClientRect()
    const b = list.getBoundingClientRect()
    return { name: row.textContent.trim(), inView: a.top >= b.top - 1 && a.bottom <= b.bottom + 1 }
  })
  await page.keyboard.press('End')
  expect(await focused()).toEqual({ name: 'Remove', inView: true })
  await page.keyboard.press('Home')
  expect(await focused()).toEqual({ name: 'Copy hex', inView: true })
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('ArrowDown')
    expect((await focused())?.inView, `after ${i + 1} presses`).toBe(true)
  }
})

test('a menu that fits is left whole, with no fade', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  watch(page, 'someone copying their tints on a phone')
  await go(page, '/create/tint')
  await page.getByRole('button', { name: /^Copy or save/ }).tap()
  const sheet = page.locator('.v3m--sheet')
  await expect(sheet).toBeVisible()
  const { more, hidden, cut } = await edge(sheet)
  expect({ more, hidden, cut }).toEqual({ more: false, hidden: 0, cut: [] })
})
