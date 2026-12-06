// /create/gradient: the palette strip under the stop rail (the top of the sheet's Colours
// tab on a phone). The strip is a group named for its colours ("Your palette", or "Starter
// colours" when the project has no palette), each colour a button named "Name #HEX". A press
// paints the stop that is selected, and the line beside it ("Paints stop 2") names that stop
// and follows the selection.
//
// Retired with the old page: the chip cap and the "+N more" link, the Colour source menu, the
// shade rows and their arrow keys, the target that moved to the next unlocked stop after a
// press, the "every colour is locked" line, and the role names on each stop row. This strip
// shows the palette (or the starters) and paints the stop you chose; nothing more.
//
// MUTATIONS (each turns the tests named red):
//   useGradientState.js gradientReducer `paint`: setColour with `hex: '#000000'`
//       -> "pressing a colour paints the selected stop"
//   GradientUseFirst.jsx `paints`: heading.replace(...) -> a fixed 'Paints stop 1'
//       -> "the line says which stop a press paints, and follows the selection"
//   GradientUseFirst.jsx paletteColours: `if (!palette)` -> `if (true)` (always starters)
//       -> "a saved palette's colours are the strip"
//   GradientUseFirst.jsx `own`: drop `!sameColours(colours, DEFAULT_DESIGN...)`
//       -> "with no saved palette the strip is the starter colours, with no blue"
import { test, expect } from './base.js'
import { watch } from './helpers.js'
import { handles, hexField, openGradient, rail, showTab } from './gradient-controls.js'

const SCREENS = [{ w: 1440, h: 900, touch: false }, { w: 390, h: 844, touch: true }]
// The default project's blue: it is what a project nobody has built a palette for holds.
const DEFAULT_BLUE = '#0051FF'

/** Seed the project the page reads, with a palette of these colours. */
const seedPalette = (page, colors) => page.addInitScript((c) => {
  localStorage.setItem('vs-current-design', JSON.stringify({ palette: { base: c[0], harmony: 'auto', extraColors: [], activeIdx: 0, colors: c } }))
}, colors)

const strip = (page, name) => page.getByRole('group', { name, exact: true })
const chip = (page, name, label) => strip(page, name).getByRole('button', { name: new RegExp(`^${label} #`) })
const paintsLine = (page) => page.getByText(/^Paints (stop|point) \d+$/)
// A press, as a person selects a stop (focus alone does nothing on a handle that already has it).
const selectStop = (page, n) => rail(page).locator(`[aria-label^="Stop ${n} of "]`).click()

for (const screen of SCREENS) {
  test.describe(`palette strip at ${screen.w}px`, () => {
    test.use({ viewport: { width: screen.w, height: screen.h }, hasTouch: screen.touch, isMobile: screen.touch })

    test('with no saved palette the strip is the starter colours, with no blue', async ({ page }) => {
      watch(page, 'someone opening the gradient tool before making a palette')
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      const starters = strip(page, 'Starter colours').getByRole('button')
      await expect(starters).toHaveCount(9)
      await expect(strip(page, 'Your palette')).toHaveCount(0)
      const names = await starters.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
      expect(names[0]).toBe('Ink #1C1E22')
      expect(names.some((n) => n.toUpperCase().includes(DEFAULT_BLUE)), `a blue chip in ${names}`).toBe(false)
    })

    test("a saved palette's colours are the strip", async ({ page }) => {
      watch(page, 'someone with a two-colour palette')
      await seedPalette(page, ['#C0392B', '#2E7D32'])
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      await expect(strip(page, 'Starter colours')).toHaveCount(0)
      await expect(chip(page, 'Your palette', 'Primary 500')).toHaveAccessibleName('Primary 500 #C0392B')
      await expect(chip(page, 'Your palette', 'Secondary 500')).toHaveAccessibleName('Secondary 500 #2E7D32')
    })

    test('pressing a colour paints the selected stop', async ({ page }) => {
      watch(page, 'someone painting the stops from the strip')
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      await selectStop(page, 2)
      await chip(page, 'Starter colours', 'Ink').click()
      await expect(handles(page).nth(1)).toHaveAttribute('aria-label', /^Stop 2 of 2, #1C1E22, 100 percent$/)
      await expect(hexField(page)).toHaveValue('#1C1E22')
      // Stop 1 is untouched until it is the selected one.
      await expect(handles(page).first()).toHaveAttribute('aria-label', /^Stop 1 of 2, #1F4B8E, 0 percent$/)
      await selectStop(page, 1)
      await chip(page, 'Starter colours', 'Wattle').click()
      await expect(handles(page).first()).toHaveAttribute('aria-label', /^Stop 1 of 2, #F4C430, 0 percent$/)
      await expect(handles(page).nth(1)).toHaveAttribute('aria-label', /^Stop 2 of 2, #1C1E22, 100 percent$/)
    })

    test('a saved palette colour paints the selected stop too', async ({ page }) => {
      watch(page, 'someone painting from their own palette')
      await seedPalette(page, ['#C0392B', '#2E7D32'])
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      await selectStop(page, 1)
      await chip(page, 'Your palette', 'Secondary 500').click()
      await expect(handles(page).first()).toHaveAttribute('aria-label', /^Stop 1 of 2, #2E7D32, 0 percent$/)
      await expect(hexField(page)).toHaveValue('#2E7D32')
    })

    test('the line says which stop a press paints, and follows the selection', async ({ page }) => {
      watch(page, 'someone watching which stop the strip paints')
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      await selectStop(page, 1)
      await expect(paintsLine(page)).toHaveText('Paints stop 1')
      await selectStop(page, 2)
      await expect(paintsLine(page)).toHaveText('Paints stop 2')
      // A stop added by pressing the middle of the rail is the one selected, and is second by position.
      const box = await rail(page).boundingBox()
      await rail(page).click({ position: { x: box.width / 2, y: box.height / 2 } })
      await expect(handles(page)).toHaveCount(3)
      await expect(paintsLine(page)).toHaveText('Paints stop 2')
      await selectStop(page, 3)
      await expect(paintsLine(page)).toHaveText('Paints stop 3')
      // Painting goes to that third stop, nothing else.
      await chip(page, 'Starter colours', 'Rust').click()
      await expect(rail(page).locator('[aria-label^="Stop 3 of 3"]')).toHaveAttribute('aria-label', /^Stop 3 of 3, #A0522D, 100 percent$/)
      await expect(hexField(page)).toHaveValue('#A0522D')
    })
  })
}
