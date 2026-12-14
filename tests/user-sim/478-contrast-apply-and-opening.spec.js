// CONTRAST CHECKER: "Apply to palette" wherever a palette exists, the opening
// pair, the order of the pair list, the pair in the address; and the HCT Pro
// prompt's picture.
//
//   A1  with a saved palette and no hand-off (the tools list, a shared pair), a
//       palette colour's fix can be applied, and Undo on the toast puts it back
//   A2  a colour that is not a palette column (typed, or no palette at all) is
//       offered "Use" only, never "Apply to palette"
//   O1  with a palette and no pair in the address the checker opens on the
//       palette's worst failing pair
//   O2  failing pairs lead the list, worst first, under their own heading
//   O3  the opening pair is in the address and survives a reload; choosing a
//       pair card writes that pair and it survives a reload too
//   H1  the HCT Pro prompt has its picture on the right, drawn from the
//       column's own colour
//
// MUTATIONS (each turns the tests named red):
//   the fix's column is found from the hand-off only (columnOfRole
//   behind handoff.from === 'palette')                        -> "A1"
//   "Apply to palette" is shown whatever the column is        -> "A2"
//   the seed ignores the palette (always #6B7280 on white)    -> "O1", "O3"
//   worstFailingPair returns the best failing pair, or the
//   first pair in the list                                    -> "O1"
//   failuresFirstGroups returns groupPairs unchanged          -> "O2"
//   the address is not written (recordPair does nothing)      -> "O3"
//   the pair card's click leaves recordPair out               -> "O3"
//   the HCT call to openProModal drops `proof`/`visualRight`  -> "H1"
//   the ramp is drawn from a fixed colour, not the column's   -> "H1"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openContrastPairs } from './tool-views.js'
import { hexToHct } from '../../src/utils/colors.js'

const NINE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220', '#9F1239', '#65A30D', '#7C2D12', '#6D28D9']

const seed = (page, colours) => page.addInitScript((c) => {
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: c[0], harmony: 'auto', extraColors: c.slice(5), locked: [], activeIdx: 0, colors: c },
  }))
}, colours)

const stored = (page) => page.evaluate(() => (
  JSON.parse(localStorage.getItem('vs-current-design') || '{}').palette?.colors || []
).map((c) => String(c).toUpperCase()))

const upper = (list) => list.map((c) => c.toUpperCase())
const query = (page) => Object.fromEntries(new URL(page.url()).searchParams)
const ratioOfCard = async (card) => parseFloat(await card.locator('.cc-pair-ratio').textContent())

test.describe('Contrast Checker: applying a fix to the palette', () => {
  test('A1 a saved palette colour can be applied without a hand-off, and Undo puts it back', async ({ page }) => {
    watch(page, 'a designer who opened the checker from the tools list')
    await seed(page, NINE)
    // No `from=palette`, no roles: only the colour says it is the palette's Secondary.
    await go(page, '/create/contrast?fg=F59E0B&bg=F7F7F4')
    const first = page.locator('.cc-fixes-live .cc-fix').first()
    const hex = (await first.locator('.cc-fix-line strong').textContent()).toUpperCase()
    await first.getByRole('button', { name: 'Apply to palette' }).click()
    await expect.poll(() => stored(page)).not.toEqual(upper(NINE))
    expect((await stored(page))[1]).toBe(hex)

    await page.locator('.toast.show .toast-action').click()
    await expect.poll(() => stored(page)).toEqual(upper(NINE))
  })

  test('A2 a colour that is not a palette column is offered Use only', async ({ page }) => {
    watch(page, 'someone checking two colours they typed')
    // With a palette saved, but the text colour typed in by hand.
    await seed(page, NINE)
    await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF')
    await expect(page.locator('.cc-fixes-live .cc-fix').first()).toBeVisible()
    await expect(page.getByRole('button', { name: /Apply to palette/ })).toHaveCount(0)
    await expect(page.locator('.cc-fixes-live .cc-fix-use').first()).toBeVisible()
  })
})

test.describe('Contrast Checker: the pair it opens on', () => {
  test('O1 it opens on the palette\'s worst failing pair', async ({ page }) => {
    watch(page, 'a designer opening the checker on a palette with weak pairs')
    await seed(page, NINE)
    await go(page, '/create/contrast')
    await openContrastPairs(page)
    const cards = page.locator('.cc-pair')
    const ratios = []
    for (let i = 0; i < await cards.count(); i += 1) ratios.push(await ratioOfCard(cards.nth(i)))
    const worst = Math.min(...ratios)
    expect(worst, 'the seeded palette has a failing pair').toBeLessThan(4.5)
    const opening = (await page.locator('.cc-ratio-num').first().textContent()).replace(':1', '')
    expect(parseFloat(opening)).toBe(worst)
    await expect(page.locator('.cc-fixes-live .cc-fix').first()).toBeVisible()
  })

  test('O2 failing pairs lead the list, worst first', async ({ page }) => {
    watch(page, 'a designer scanning the pair list')
    await seed(page, NINE)
    await go(page, '/create/contrast')
    await openContrastPairs(page)
    await expect(page.locator('.cc-pair-group-title').first()).toContainText('Fails AA for body text')
    const cards = page.locator('.cc-pair')
    const rows = []
    for (let i = 0; i < await cards.count(); i += 1) rows.push(await ratioOfCard(cards.nth(i)))
    const firstPassing = rows.findIndex((r) => r >= 4.5)
    expect(firstPassing, 'some pairs pass').toBeGreaterThan(0)
    expect(rows.slice(firstPassing).every((r) => r >= 4.5), 'no failing pair after a passing one').toBe(true)
    const failing = rows.slice(0, firstPassing)
    expect(failing, 'worst first').toEqual([...failing].sort((a, b) => a - b))
  })

  test('O3 the pair is in the address and survives a reload, including a chosen card', async ({ page }) => {
    watch(page, 'a designer reloading, then picking another pair and reloading')
    await seed(page, NINE)
    await go(page, '/create/contrast')
    await openContrastPairs(page)
    await expect.poll(() => query(page).fg, 'the opening pair is written').toBeTruthy()
    const fgField = page.locator('#cc-fg')
    const bgField = page.locator('#cc-bg')
    const opened = [await fgField.inputValue(), await bgField.inputValue()]
    expect(query(page)).toMatchObject({ fg: opened[0].slice(1), bg: opened[1].slice(1) })

    await page.reload()
    await expect(fgField).toHaveValue(opened[0])
    await expect(bgField).toHaveValue(opened[1])

    // A different card is chosen: its pair replaces the address and also survives.
    await openContrastPairs(page)
    const other = page.locator('.cc-pair').nth(1)
    await other.click()
    const chosen = [await fgField.inputValue(), await bgField.inputValue()]
    expect(chosen).not.toEqual(opened)
    await expect.poll(() => query(page).fg).toBe(chosen[0].slice(1))
    expect(query(page).bg).toBe(chosen[1].slice(1))
    await page.reload()
    await expect(fgField).toHaveValue(chosen[0])
    await expect(bgField).toHaveValue(chosen[1])
  })
})

test.describe('The HCT Pro prompt', () => {
  const FIVE = ['14224A', '249EAF', 'F2C14E', '2563EB', 'C0392B']

  test.use({ viewport: { width: 1440, height: 900 } })

  test('H1 it has a picture on the right, drawn from the column\'s own colour', async ({ page }) => {
    watch(page, 'a free designer reading what HCT editing would add')
    await go(page, `/create/palette?c=${FIVE.join(',')}`)
    await page.locator('.plb-col').first().hover()
    await page.getByRole('button', { name: 'Edit PRIMARY in HCT' }).click()
    const dialog = page.getByRole('dialog', { name: 'Fine-tune any colour in HCT' })
    await expect(dialog).toBeVisible()

    const ramp = dialog.locator('.pg-hct')
    await expect(ramp).toBeVisible()
    await expect(ramp.locator('.pg-hct-ramp li')).toHaveCount(10)
    await expect(ramp.locator('.pg-hct-ramp li.is-current')).toHaveCount(1)

    // Info on the left, picture on the right.
    const words = await dialog.locator('.pg-main').boundingBox()
    const picture = await ramp.boundingBox()
    expect(picture.x, 'the picture is right of the words').toBeGreaterThan(words.x + words.width - 1)

    // The values are this colour's own, not a stock one.
    const [hue, chroma, tone] = hexToHct(`#${FIVE[0]}`)
    const vals = await ramp.locator('.pg-hct-vals li').allTextContents()
    expect(vals.join(' ')).toContain(`Hue${Math.round(hue)}°`)
    expect(vals.join(' ')).toContain(`Chroma${Math.round(chroma)}`)
    expect(vals.join(' ')).toContain(`Tone${Math.round(tone)}`)
  })
})
