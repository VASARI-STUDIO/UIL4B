// A palette opened from a link (/create/palette?c=…) belongs to the person from their first change:
// a reload keeps their colours, and the address stops naming the link's. Until then it is still the link.
//
// MUTATION: delete the effect in PaletteBuilder.jsx that takes `c` out of the address, and every "kept" test goes red.
// MUTATION: drop `trimmed` from its condition, and "a link with too many colours" goes red.
// MUTATION: drop `catching`, and "a Pro trial" goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { withAvailability } from './price-payload.js'
import { chooseColourSystem, editPanel, openColourMenu, paletteToolbar } from './palette-helpers.js'

const LINK = ['1E3A5F', '2A9D8F', 'E9C46A', 'F4A261', 'E76F51']
const BOARD = `/create/palette?c=${LINK.join(',')}`
const codes = async (page) => (await page.locator('.pal-col .pal-hex').allInnerTexts()).map((s) => s.trim().replace('#', '').toUpperCase())
const search = (page) => new URL(page.url()).search
const savedCount = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}').palette?.colors?.length)
const quiet = (page) => page.addInitScript(() => { try { localStorage.setItem('vs-palette-coach', '1') } catch { /* private mode */ } })

const visit = async (browser, [width, height], url = BOARD, setUp) => {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 1024, hasTouch: width < 1024 })
  const page = await ctx.newPage()
  await quiet(page)
  await setUp?.(page)
  watch(page, `someone changing a palette they opened from a link at ${width}`)
  await go(page, url)
  return { ctx, page }
}
const undo = (page) => paletteToolbar(page).getByRole('button', { name: /^Undo/ }).click()
const menuPick = async (page, i, name) => (await openColourMenu(page, i)).getByRole('menuitem', { name }).click()

const CHANGES = {
  'editing one colour': async (page) => {
    await menuPick(page, 1, 'Edit colour')
    const hue = editPanel(page).getByRole('slider', { name: /^Hue/ })
    await hue.focus()
    for (let k = 0; k < 8; k++) await page.keyboard.press('ArrowRight')
  },
  Randomise: (page) => page.getByRole('button', { name: /^Randomise/ }).locator('visible=true').first().click(),
  'adding a colour': (page) => menuPick(page, 1, /^Add a colour (above|to the left|before)/),
  'removing a colour': (page) => menuPick(page, 1, 'Remove'),
  'moving a colour': (page) => menuPick(page, 0, /^Move (right|down)$/),
}

for (const size of [[1440, 900], [390, 664]]) {
  for (const [name, change] of Object.entries(CHANGES)) {
    test(`kept: ${name}, then a reload (${size[0]})`, async ({ browser }) => {
      const { ctx, page } = await visit(browser, size, '/discover/palettes')
      // In-app, as a gallery card opens it, so Back has somewhere to go.
      await go(page, BOARD)
      await expect.poll(() => codes(page)).toEqual(LINK)
      expect(search(page), 'the link is still in the address on arrival').toContain(LINK[0])
      const entries = await page.evaluate(() => window.history.length)

      await change(page)
      await expect.poll(() => codes(page)).not.toEqual(LINK)
      await expect.poll(() => search(page), 'the address still names the old colours').toBe('')
      await page.keyboard.press('Escape')
      await expect(page.locator('.pal-menu--colour')).toHaveCount(0)
      await expect.poll(() => search(page), 'closing a panel brought the old colours back').toBe('')
      const mine = await codes(page)
      await expect.poll(() => savedCount(page)).toBe(mine.length)
      await page.waitForTimeout(400) // the board is written a moment after the last change
      if (size[0] > 1024) expect(await page.evaluate(() => window.history.length), 'a change added a Back step').toBe(entries)

      await page.reload()
      await expect.poll(() => codes(page), 'the reload lost the change').toEqual(mine)
      await page.goBack()
      await expect(page).toHaveURL(/\/discover\/palettes$/)
      await ctx.close()
    })
  }
}

test('kept: Undo back to the link\'s colours, and on from there', async ({ browser }) => {
  const { ctx, page } = await visit(browser, [1440, 900])
  await expect.poll(() => codes(page)).toEqual(LINK)
  await CHANGES.Randomise(page)
  await expect.poll(() => search(page)).toBe('')
  const drawn = await codes(page)
  await page.waitForTimeout(1200) // History takes the board a moment after it settles
  await undo(page)
  await expect.poll(() => codes(page)).toEqual(LINK)
  await page.waitForTimeout(400)
  await page.reload()
  await expect.poll(() => codes(page), 'Undo was lost on reload').toEqual(LINK)
  expect(drawn).not.toEqual(LINK)
  await ctx.close()
})

test('kept: a phone reloaded with the edit sheet open, then Back', async ({ browser }) => {
  const { ctx, page } = await visit(browser, [390, 664], '/discover/palettes')
  await go(page, BOARD)
  await expect.poll(() => codes(page)).toEqual(LINK)
  await CHANGES['editing one colour'](page)
  await expect(editPanel(page)).toBeVisible()
  await expect.poll(() => search(page)).toBe('')
  await page.waitForTimeout(400)
  const mine = await codes(page)
  await page.reload()
  await expect.poll(() => codes(page)).toEqual(mine)
  // The entry under the sheet was made by the link. Back lands on it.
  await page.goBack()
  await expect(page).toHaveURL(/\/create\/palette/)
  await expect.poll(() => search(page), 'Back brought the old colours into the address').toBe('')
  await page.reload()
  await expect.poll(() => codes(page), 'the change was lost').toEqual(mine)
  await page.goBack()
  await expect(page).toHaveURL(/\/discover\/palettes$/)
  await ctx.close()
})

test('a link nobody has changed stays a link, and opening it again shows its colours', async ({ browser }) => {
  const { ctx, page } = await visit(browser, [1440, 900])
  await expect.poll(() => codes(page)).toEqual(LINK)
  await page.waitForTimeout(1200)
  expect(search(page)).toContain(LINK.join(','))
  await page.reload()
  await expect.poll(() => codes(page)).toEqual(LINK)
  await CHANGES.Randomise(page)
  await expect.poll(() => search(page)).toBe('')
  await go(page, BOARD)
  await expect.poll(() => codes(page), 'the link opened something else').toEqual(LINK)
  await ctx.close()
})

test('a link with too many colours keeps all of them in the address until a change', async ({ browser }) => {
  const ten = [...LINK, '264653', '8AB17D', 'B56576', '355070', '6D597A']
  const { ctx, page } = await visit(browser, [1440, 900], `/create/palette?c=${ten.join(',')}`)
  await expect(page.locator('.pal-col')).toHaveCount(8)
  await page.waitForTimeout(1000)
  expect(search(page), 'the plan\'s own trim counted as a change').toContain(ten.join(','))
  await menuPick(page, 1, 'Remove')
  await expect.poll(() => search(page)).toBe('')
  await ctx.close()
})

test('a Pro trial put back leaves the link alone', async ({ browser }) => {
  const { ctx, page } = await visit(browser, [1440, 900])
  await expect.poll(() => codes(page)).toEqual(LINK)
  await chooseColourSystem(page, 'Analogous')
  await expect.poll(() => codes(page)).not.toEqual(LINK)
  await page.waitForTimeout(500)
  expect(search(page)).toContain(LINK.join(','))
  await page.getByRole('button', { name: 'Undo', exact: true }).last().click()
  await expect.poll(() => codes(page)).toEqual(LINK)
  expect(search(page)).toContain(LINK.join(','))
  await ctx.close()
})

test('a Pro window opened after a change does not put the old colours back in the address', async ({ browser }) => {
  const prices = withAvailability({ source: { monthly: 'live', yearly: 'live' }, monthly: { usd: 7 }, yearly: { usd: 48 } })
  const { ctx, page } = await visit(browser, [1440, 900], BOARD, (p) => p.route('**/api/get-prices*', (r) => r.fulfill({ json: prices })))
  await expect.poll(() => codes(page)).toEqual(LINK)
  await CHANGES.Randomise(page)
  await expect.poll(() => search(page)).toBe('')
  await chooseColourSystem(page, 'Analogous')
  await page.getByRole('dialog', { name: /Analogous/ }).getByRole('button', { name: /free trial/ }).click()
  await expect.poll(() => search(page), 'the Pro window did not open').toContain('up=')
  expect(search(page)).not.toContain(LINK[0])
  await ctx.close()
})

test('a saved project is not written over by a link that was changed and reloaded', async ({ browser }) => {
  const { ctx, page } = await visit(browser, [1440, 900], BOARD, (p) => signIn(p, { plan: 'free', projects: 1 }))
  await expect.poll(() => codes(page)).toEqual(LINK)
  const projects = () => page.evaluate(() => localStorage.getItem('vs-projects'))
  await expect.poll(projects).not.toBeNull()
  const before = await projects()
  await CHANGES.Randomise(page)
  await expect.poll(() => search(page)).toBe('')
  const mine = await codes(page)
  await page.waitForTimeout(500)
  await page.reload()
  await expect.poll(() => codes(page)).toEqual(mine)
  await page.waitForTimeout(500)
  expect(await projects()).toBe(before)
  await ctx.close()
})
