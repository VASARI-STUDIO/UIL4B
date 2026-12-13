// CONTRAST CHECKER: "Apply to palette" raises a toast with an Undo that puts the
// palette colour back.
//
//   U1  apply a fix, press Undo on its toast: the palette colour and the
//       checker's own colour are as they were
//   U2  apply and undo twice in a row: the palette is back to the seeded board
//       each time, so an undo never leaves a half-restored colour behind
//   U3  two fixes applied in a row, then one Undo: only the newest change goes
//       back; the earlier one stays applied
//
// MUTATIONS (each turns the tests named red):
//   the toast is raised without its Undo action        -> "U1", "U2", "U3"
//   Undo restores a fixed colour instead of the saved
//   one (e.g. the applied hex back into the column)     -> "U1", "U2"
//   Undo rewrites the whole palette from the first
//   apply, not the one the toast belongs to             -> "U3"
//   Undo leaves the checker's own colour on the fix     -> "U1"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const NINE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220', '#9F1239', '#65A30D', '#7C2D12', '#6D28D9']
const FAILING = '/create/contrast?fg=F59E0B&bg=F7F7F4&from=palette&fgRole=secondary&bgRole=subtle'

const seed = (page, colours) => page.addInitScript((c) => {
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: c[0], harmony: 'auto', extraColors: c.slice(5), locked: [], activeIdx: 0, colors: c },
  }))
}, colours)

const stored = (page) => page.evaluate(() => (
  JSON.parse(localStorage.getItem('vs-current-design') || '{}').palette?.colors || []
).map((c) => String(c).toUpperCase()))

const upper = (list) => list.map((c) => c.toUpperCase())
const undoOnToast = (page) => page.locator('.toast.show .toast-action')

test.describe('Contrast Checker: undoing an applied fix', () => {
  test('U1 Undo on the toast puts the palette colour and the checker colour back', async ({ page }) => {
    watch(page, 'a designer who applied a fix and changed their mind')
    await seed(page, NINE)
    await go(page, FAILING)
    const first = page.locator('.cc-fixes-live .cc-fix').first()
    const hex = (await first.locator('.cc-fix-line strong').textContent()).toUpperCase()
    await first.getByRole('button', { name: 'Apply to palette' }).click()
    await expect.poll(() => stored(page)).not.toEqual(upper(NINE))
    expect((await stored(page))[1]).toBe(hex)

    await expect(undoOnToast(page)).toHaveText('Undo')
    await undoOnToast(page).click()
    await expect.poll(() => stored(page)).toEqual(upper(NINE))
    // The checker is back on the colour it was checking, so the same fix is offered again.
    await expect(page.locator('.cc-fixes-live .cc-fix').first().locator('.cc-fix-line strong')).toHaveText(hex)
  })

  test('U2 two applies and two undos each return the seeded board', async ({ page }) => {
    watch(page, 'a designer trying a fix twice')
    await seed(page, NINE)
    await go(page, FAILING)
    for (let round = 0; round < 2; round += 1) {
      await page.locator('.cc-fixes-live .cc-fix').first().getByRole('button', { name: 'Apply to palette' }).click()
      await expect.poll(() => stored(page), `round ${round + 1} applied`).not.toEqual(upper(NINE))
      await undoOnToast(page).click()
      await expect.poll(() => stored(page), `round ${round + 1} undone`).toEqual(upper(NINE))
    }
  })

  test('U3 an Undo goes back one fix only, not the one before it', async ({ page }) => {
    watch(page, 'a designer applying two fixes in a row')
    await seed(page, NINE)
    await go(page, FAILING)
    // The background row goes first: it keeps its palette role, and the text colour is
    // still the hand-off one, so the text row still offers Apply once the ground has moved.
    await page.locator('.cc-fixes-live .cc-fix').nth(1).getByRole('button', { name: 'Apply to palette' }).click()
    await expect.poll(() => stored(page)).not.toEqual(upper(NINE))
    const afterFirst = await stored(page)

    // The ground has moved, so the pair is checked again; the text row is applied next.
    const apply = page.locator('.cc-fixes-live .cc-fix').nth(0).getByRole('button', { name: 'Apply to palette' })
    await expect(apply).toHaveCount(1)
    await apply.click()
    await expect.poll(() => stored(page)).not.toEqual(afterFirst)

    await undoOnToast(page).click()
    await expect.poll(() => stored(page)).toEqual(afterFirst)
  })
})
