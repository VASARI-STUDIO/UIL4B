// PALETTE BUILDER: four review fixes, each driven through the page as a person uses it.
//
//   R1  From image, a free board already at 8 colours: Add stays pressable, says why in
//       its footer note, and pressing it opens the "Go beyond 8 colours" Pro wall
//       instead of being a dead disabled button. The board is left as it was.
//   R2  The colour system regenerates from the generator seed, and the seed is the
//       first colour. After a drag-reorder across place one, or removing the first
//       colour, switching to Monochromatic (which starts from the seed) must start
//       from the NEW first colour, not the one that used to lead.
//   R3  A save pressed inside the 200ms the page waits before it writes an edit to the
//       working design still saves the edited board. The 200ms wait is stretched in
//       the page so the save lands inside it every run, then the saved project is read
//       back from the same place the Projects page reads it (vs-projects).
//   R4  A free viewer who picks, or swipes to, a Pro preview scene keeps the scene on
//       screen and gets the Pro wall, instead of landing on the locked screen.
//       A Pro account still opens it.
//
// R1 needs From image on the toolbar. It is off for launch (FROM_IMAGE_LIVE in
// src/pages/PaletteBuilder.jsx), so R1 skips itself while the flag is false and runs
// again, unchanged, the day the flag is true. To see R1 fail, set the flag to true
// first, then make the mutation below.
//
// MUTATIONS (each turns the tests named red):
//   FromImageDialog.jsx: `disabled={tooFew || (full && !proRoom)}` back to
//     `disabled={tooFew || full}`                                        -> "R1" (Add is disabled)
//   PaletteBuilder.jsx applyImagePalette: delete the `if (!isPro && imgAddRoom <= 0 &&
//     colors.length < HARD_MAX) { openProModal(...); return }` block      -> "R1" (no wall; Add does nothing)
//   PaletteBuilder.jsx moveCol: delete the `if (from === 0 || to === 0) { ... setSeed ... }`
//     block                                                               -> "R2" (the two drag cases)
//   PaletteBuilder.jsx removeCol: delete the `if (i === 0 && colors[1]) { setSeed ... }`
//     line                                                                -> "R2" (the remove case)
//   PaletteBuilder.jsx save effect: `saveProject(pendingSave, liveBoardRef.current ? { patch: ... } : {})`
//     back to `saveProject(pendingSave)`                                  -> "R3"
//   PalettePreviewDialog.jsx pick: delete the `if (planKnown && !isPro && wanted && !wanted.free)
//     { onUnlock(wanted); return }` block                                 -> "R4 pick", "R4 swipe"
//   the same guard with `!isPro` dropped (blocks Pro too)                  -> "R4 Pro"
import { readFileSync } from 'node:fs'
import { test, expect } from './base.js'
import { go, signIn, watch, chooseMenuOption } from './helpers.js'
import { clickPaletteAction, paletteToolbar } from './palette-helpers.js'
import { generateHarmony } from '../../src/utils/colors.js'

const FIVE = ['14224A', '249EAF', 'F2C14E', '2563EB', 'C0392B']
const FIVE_URL = `/create/palette?c=${FIVE.join(',')}`
const EIGHT = ['14224A', '249EAF', 'F2C14E', '2563EB', 'C0392B', '6B7280', '10B981', 'F97316']
const EIGHT_URL = `/create/palette?c=${EIGHT.join(',')}`

const lower = (list) => list.map((h) => h.trim().toLowerCase())
const asHex = (list) => list.map((h) => `#${h}`.toLowerCase())

/** The hexes the board's columns show, left to right. */
const boardHexes = async (page) => lower(await page.locator('.plb-hex').allTextContents())

/** The toolbar has measured itself, so a control is where it will stay. */
const settled = (page) => expect(paletteToolbar(page)).not.toHaveClass(/is-measuring/)

// ── R1 · From image at the free colour cap ─────────────────────────────────────

const FROM_IMAGE_LIVE = /const FROM_IMAGE_LIVE = true\b/.test(
  readFileSync(new URL('../../src/pages/PaletteBuilder.jsx', import.meta.url), 'utf8'),
)

test.describe('From image on a free board that is full', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('R1 Add stays pressable at 8 colours and opens the Pro wall, leaving the board alone', async ({ page }) => {
    test.skip(!FROM_IMAGE_LIVE, 'From image is off the toolbar for launch (FROM_IMAGE_LIVE is false)')
    watch(page, 'a free designer with eight colours pulling a palette from a photo')
    await go(page, EIGHT_URL)
    await settled(page)
    expect(await boardHexes(page), 'the board starts with eight colours').toEqual(asHex(EIGHT))

    await clickPaletteAction(page, 'Pull colours from an image', 'From image')
    const dialog = page.getByRole('dialog', { name: 'From image' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Market stall', exact: true }).click()
    await expect(page.locator('.plb-imgcard')).toHaveAttribute('data-state', 'loaded')

    const add = dialog.locator('.plb-imgadd')
    await expect(add, 'Add is pressable even though a free board is full').toBeEnabled()
    await expect(dialog.locator('.plb-imgfoot-note')).toHaveText('Free palettes hold 8 colours. Add shows what Pro holds.')

    await add.click()
    const wall = page.getByRole('dialog', { name: /Go beyond 8 colours/ })
    await expect(wall, 'pressing Add shows what Pro holds').toBeVisible()
    expect(await boardHexes(page), 'nothing was added to the board').toEqual(asHex(EIGHT))
  })
})

// ── R2 · The seed follows the first colour ─────────────────────────────────────

/** A real drag-reorder: the page's own dragstart, dragover and drop handlers, with a DataTransfer. */
async function dragColumn(page, from, to) {
  const cols = page.locator('.plb-col')
  const transfer = await page.evaluateHandle(() => new DataTransfer())
  await cols.nth(from).dispatchEvent('dragstart', { dataTransfer: transfer })
  await cols.nth(to).dispatchEvent('dragover', { dataTransfer: transfer })
  await cols.nth(to).dispatchEvent('drop', { dataTransfer: transfer })
  await cols.nth(from).dispatchEvent('dragend', { dataTransfer: transfer })
}

async function removeColumn(page, at) {
  const col = page.locator('.plb-col').nth(at)
  await col.hover()
  await col.getByRole('button', { name: /^Remove / }).click()
}

test.describe('The colour system starts from the first colour', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  const cases = [
    {
      what: 'dragging a colour onto the first place',
      act: (page) => dragColumn(page, 2, 0),
      order: [FIVE[2], FIVE[0], FIVE[1], FIVE[3], FIVE[4]],
    },
    {
      what: 'dragging the first colour away',
      act: (page) => dragColumn(page, 0, 2),
      order: [FIVE[1], FIVE[2], FIVE[0], FIVE[3], FIVE[4]],
    },
    {
      what: 'removing the first colour',
      act: (page) => removeColumn(page, 0),
      order: FIVE.slice(1),
    },
  ]

  // One test per case, not a loop in one test: the page keeps the working design (including
  // the colour system) between loads in the same browser context, so a later case could open
  // already on Monochromatic, choosing it was then a no-op, and nothing regenerated. A fresh
  // context per case starts each one on the default system.
  for (const { what, act, order } of cases) {
    test(`R2 ${what}, Monochromatic starts from the new first colour`, async ({ page }) => {
      watch(page, 'a designer reordering the board, then changing the colour system')
      await go(page, FIVE_URL)
      await settled(page)
      expect(await boardHexes(page), `${what}: the board starts as the link says`).toEqual(asHex(FIVE))

      await act(page)
      await expect.poll(() => boardHexes(page), `${what}: the board took the new order`).toEqual(asHex(order))

      // Monochromatic is free and its first colour IS the generator seed, so the first
      // column after the switch names the seed the page held.
      await chooseMenuOption(page, page.getByRole('button', { name: 'Colour system' }), 'monochromatic')
      const regenerated = generateHarmony(`#${order[0]}`, 'monochromatic').map((h) => h.toLowerCase()).slice(0, order.length)
      await expect.poll(() => boardHexes(page), `${what}: the system regenerated from the new first colour`).toEqual(regenerated)
      expect((await boardHexes(page))[0], `${what}: not from the colour that used to lead`).not.toBe(`#${FIVE[0]}`.toLowerCase())
    })
  }
})

// ── R3 · A save pressed straight after an edit saves the edit ──────────────────

test.describe('Saving straight after an edit', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('R3 the saved project holds the board as edited, not the board before the edit', async ({ page }) => {
    watch(page, 'a designer who nudges the hue and saves at once')
    const account = await signIn(page, { plan: 'free', projects: 0 })
    await go(page, FIVE_URL)
    await settled(page)
    const workingColours = () => page.evaluate(() => (JSON.parse(localStorage.getItem('vs-current-design') || '{}').palette?.colors || []))
    await expect.poll(async () => lower(await workingColours()), 'the page has written the opened board').toEqual(asHex(FIVE))

    // The page waits 200ms before it writes an edit to the working design. Stretch exactly
    // that wait, so the save below always lands inside it. Everything else runs as shipped.
    await page.evaluate(() => {
      const realSetTimeout = window.setTimeout.bind(window)
      window.setTimeout = (fn, ms, ...rest) => realSetTimeout(fn, ms === 200 ? 6000 : ms, ...rest)
    })

    await page.locator('#plb-h').fill('20')
    const edited = await boardHexes(page)
    expect(edited, 'the hue shift changed the colours on screen').not.toEqual(asHex(FIVE))
    expect(lower(await workingColours()), 'the working design is still waiting to take the edit').toEqual(asHex(FIVE))

    await page.getByRole('button', { name: 'Save or share' }).click()
    const menu = page.locator('.plb-savemenu')
    await expect(menu).toBeVisible()
    await menu.getByLabel('Project name').fill('Hue shifted board')
    await menu.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('.toast.show')).toContainText('Project saved')

    // Read back the way the Projects page does: the account's list in vs-projects.
    const saved = await page.evaluate((email) => (
      (JSON.parse(localStorage.getItem('vs-projects') || '{}')[email] || []).find((p) => p.name === 'Hue shifted board')
    ), account.email)
    expect(saved, 'the project was saved').toBeTruthy()
    expect(lower(saved.design.palette.colors), 'the saved palette is the edited board').toEqual(edited)
    expect(Object.values(saved.design.palette.globalAdjust || {}).some((v) => v !== 0), 'the saved palette keeps the hue shift').toBe(true)
  })
})

// ── R4 · A Pro preview scene, asked for by a free viewer ───────────────────────

const previewDialog = (page) => page.getByRole('dialog', { name: 'Palette preview' })
const unlockPrompt = (page, scene) => page.getByRole('dialog', { name: new RegExp(`Preview ${scene}`, 'i') })

test.describe('A free viewer asking for a Pro preview', () => {
  test('R4 pick: choosing a Pro preview in the list keeps the one on screen and shows the Pro wall', async ({ page }) => {
    watch(page, 'a free designer choosing a Pro preview')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    await settled(page)
    await paletteToolbar(page).locator('.plb-preview-btn').click()
    const dialog = previewDialog(page)
    const options = dialog.getByRole('listbox', { name: 'Previews' }).getByRole('option')
    await options.filter({ hasText: /^Trail run app/ }).click()
    await expect(options.filter({ hasText: /^Trail run app/ })).toHaveAttribute('aria-selected', 'true')

    await options.filter({ hasText: /^Spending card/ }).click()
    const wall = unlockPrompt(page, 'spending card')
    await expect(wall, 'the Pro wall appeared').toBeVisible()
    await wall.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(wall).toHaveCount(0)

    await expect(dialog, 'the preview is still open').toBeVisible()
    await expect(options.filter({ hasText: /^Trail run app/ }), 'the working scene is still the one shown').toHaveAttribute('aria-selected', 'true')
    await expect(options.filter({ hasText: /^Spending card/ })).toHaveAttribute('aria-selected', 'false')
    await expect(page.getByRole('button', { name: 'Unlock preview' }), 'no locked screen was shown').toHaveCount(0)
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

    test('R4 swipe: swiping to a Pro preview keeps the one on screen and shows the Pro wall', async ({ page }) => {
      watch(page, 'a free designer swiping through previews on a phone')
      await go(page, '/create/palette')
      await settled(page)
      await paletteToolbar(page).getByRole('button', { name: 'Extra tools' }).click()
      await page.getByRole('dialog', { name: 'Extra tools' }).getByRole('button', { name: 'Preview', exact: true }).click()
      const dialog = previewDialog(page)
      await expect(dialog).toBeVisible()
      const shown = dialog.locator('.pvd-scenes-name')
      await expect(shown, 'it opens on the free default').toHaveText('Editorial hero')

      // A swipe to the right steps back one preview: Sales report, which is Pro.
      await dialog.locator('.pvd-stage').evaluate((stage) => {
        const touch = (x) => new Touch({ identifier: 1, target: stage, clientX: x, clientY: 300 })
        const start = touch(150)
        const end = touch(290)
        stage.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [start], targetTouches: [start], changedTouches: [start] }))
        stage.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [end] }))
      })

      await expect(unlockPrompt(page, 'sales report'), 'the Pro wall appeared').toBeVisible()
      await expect(shown, 'the working scene is still the one shown').toHaveText('Editorial hero')
      await expect(page.getByRole('button', { name: 'Unlock preview' }), 'no locked screen was shown').toHaveCount(0)
    })
  })

  test('R4 Pro: a Pro account still opens the Pro preview', async ({ page }) => {
    watch(page, 'a Pro designer choosing the Spending card preview')
    await signIn(page, { plan: 'pro' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    await settled(page)
    await paletteToolbar(page).locator('.plb-preview-btn').click()
    const options = previewDialog(page).getByRole('listbox', { name: 'Previews' }).getByRole('option')
    await options.filter({ hasText: /^Spending card/ }).click()
    await expect(options.filter({ hasText: /^Spending card/ })).toHaveAttribute('aria-selected', 'true')
    await expect(unlockPrompt(page, 'spending card')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Unlock preview' })).toHaveCount(0)
  })
})
