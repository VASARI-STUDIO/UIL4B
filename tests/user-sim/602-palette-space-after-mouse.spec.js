// SPACE RANDOMISES THE PALETTE AFTER A MOUSE OR TAP, AND STAYS OUT OF THE WAY OF KEYBOARD USE.
//
// A click or tap leaves focus on the control it hit, and closing a menu hands focus back
// to its trigger. Space must still randomise from there, because nobody is "using" that
// button from the keyboard. At 1440x900 (mouse) and 390x844 (touch; then Space from a
// keyboard attached to the tablet or phone):
//   1. open a menu with the pointer, close it by choosing an item, press Space: palette changes
//      (Colour system and Colour vision check);
//   2. same, closing by pressing outside on a neutral area: palette changes;
//   3. click a plain button (a swatch's copy-hex button), press Space: palette changes and
//      that button is not clicked a second time by the key's keyup;
//   4. Tab to a button, press Space: the button activates, the palette stays;
//   5. type a space into a text field: the space goes in, the palette stays;
//   6. Space while a menu is open: the palette stays.
//
// The palette is read from the swatches' hex labels and compared before and after.
//
// MUTATIONS (each turns the test named red):
//   the keydown guard goes back to ignoring any focused button/link/role     -> cases 1, 2, 3
//   the `:focus-visible` check removed (always blur and randomise)           -> case 4
//   `[role="listbox"]` removed from the guard (and nothing else stops it)    -> case 6
//   `input` removed from the guard (and no popover/dialog stops it)          -> case 5
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const VIEWPORTS = [
  { name: '1440x900 mouse', viewport: { width: 1440, height: 900 }, touch: false },
  { name: '390x844 touch', viewport: { width: 390, height: 844 }, touch: true },
]
const MENUS = ['Colour system', 'Colour vision check']

for (const vp of VIEWPORTS) {
  test.describe(vp.name, () => {
    test.use({ viewport: vp.viewport, hasTouch: vp.touch, isMobile: vp.touch })

    const press = (loc) => (vp.touch ? loc.tap() : loc.click())
    const hexes = (page) => page.locator('.pal-hex').allTextContents()

    async function start(page, who) {
      watch(page, who)
      await go(page, '/create/palette')
      await expect(page.locator('.pal-hex').first()).toBeVisible()
    }

    // The trigger sits in the toolbar on a wide screen, in the More tools menu on a phone.
    async function openMenu(page, label) {
      const trigger = page.getByRole('button', { name: new RegExp(`^${label}:`) })
      if (await trigger.count()) await press(trigger)
      else {
        await press(page.getByRole('button', { name: 'More tools', exact: true }))
        await press(page.getByRole('menuitem', { name: label === 'Colour system' ? /^System/ : /^Vision/ }))
      }
      const list = page.getByRole('menu', { name: label })
      await expect(list).toBeVisible()
      return list
    }

    // Picks the value already chosen, so the item click itself cannot change the palette.
    async function chooseCurrent(page, list) {
      await press(list.getByRole('menuitemradio', { checked: true }))
      await expect(list).toBeHidden()
    }

    // The page behind the menu. A phone's menu has a scrim over it; a wide screen's does not.
    async function pressOutside(page) {
      if (vp.touch) await page.touchscreen.tap(195, 120)
      else { const { x, y } = await neutralPoint(page); await page.mouse.click(x, y) }
    }

    // A point on the page that does nothing when pressed, found from the live layout.
    async function neutralPoint(page) {
      const pt = await page.evaluate(() => {
        const bad = 'button,a,input,select,textarea,summary,label,[role],[tabindex],[onclick],.pal-board,.plb-sw-row,.plb-pop,.pal-menu'
        for (let y = 24; y < innerHeight - 24; y += 12) {
          for (let x = 8; x < innerWidth - 8; x += 12) {
            const el = document.elementFromPoint(x, y)
            if (el && !el.closest(bad) && el !== document.documentElement) return { x, y }
          }
        }
        return null
      })
      expect(pt, 'a neutral spot to press').toBeTruthy()
      return pt
    }

    for (const label of MENUS) {
      test(`${label}: choosing an item, then Space, randomises`, async ({ page }) => {
        await start(page, 'a mouse user closing a menu by choosing an item')
        await chooseCurrent(page, await openMenu(page, label))
        const before = await hexes(page)
        await page.keyboard.press('Space')
        await expect.poll(() => hexes(page), { message: 'Space after closing the menu by item' }).not.toEqual(before)
      })

      test(`${label}: pressing outside, then Space, randomises`, async ({ page }) => {
        await start(page, 'a mouse user dismissing a menu by pressing outside it')
        const list = await openMenu(page, label)
        await pressOutside(page)
        await expect(list).toBeHidden()
        const before = await hexes(page)
        await page.keyboard.press('Space')
        await expect.poll(() => hexes(page), { message: 'Space after closing the menu by pressing outside' }).not.toEqual(before)
      })
    }

    test('a plain button pressed with the pointer: Space randomises and does not press it again', async ({ page }) => {
      await start(page, 'a mouse user who clicked a swatch hex button')
      await page.evaluate(() => {
        window.__hexClicks = 0
        document.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('.pal-hex')) window.__hexClicks++ }, true)
      })
      await press(page.locator('.pal-hex').first())
      await expect.poll(() => page.evaluate(() => window.__hexClicks)).toBe(1)
      const before = await hexes(page)
      await page.keyboard.press('Space')
      await expect.poll(() => hexes(page), { message: 'Space after clicking a plain button' }).not.toEqual(before)
      expect(await page.evaluate(() => window.__hexClicks), 'the button must not be activated by that Space').toBe(1)
    })

    test('Tab to a button, then Space: the button acts and the palette stays', async ({ page }) => {
      await start(page, 'a keyboard user pressing Space on a focused button')
      const extra = page.getByRole('button', { name: 'More tools', exact: true })
      await page.evaluate(() => document.body.focus())
      let reached = false
      for (let i = 0; i < 60 && !reached; i++) {
        await page.keyboard.press('Tab')
        reached = await extra.evaluate((el) => el === document.activeElement)
      }
      expect(reached, 'Tab reaches the More tools button').toBe(true)
      const before = await hexes(page)
      await page.keyboard.press('Space')
      await expect(extra).toHaveAttribute('aria-expanded', 'true')
      expect(await hexes(page)).toEqual(before)
    })

    test('a space typed into a text field goes in and the palette stays', async ({ page }) => {
      await start(page, 'a user typing into a colour value field')
      // The seed colour picker's hex field: a text input that is not behind a dialog or the popover guard.
      await press(page.locator('.plb-seedchip'))
      const field = page.getByRole('textbox', { name: 'Colour value' })
      await expect(field).toBeVisible()
      await field.focus()
      const before = await hexes(page)
      await page.keyboard.type('a b')
      await expect(field).toHaveValue(/a b/)
      expect(await hexes(page)).toEqual(before)
    })

    test('Space while the Save menu is open leaves the palette alone; closing it with the pointer brings Space back', async ({ page }) => {
      await start(page, 'a user pressing Space with a toolbar menu open')
      const save = page.getByRole('button', { name: 'Save or share' })
      await press(save)
      await expect(save).toHaveAttribute('aria-expanded', 'true')
      const before = await hexes(page)
      await page.keyboard.press('Space')
      // Space belongs to the open menu: the palette is untouched and the menu is still open.
      expect(await hexes(page)).toEqual(before)
      await expect(save).toHaveAttribute('aria-expanded', 'true')
      // Close it with the pointer, on the trigger or off it; the next Space randomises.
      if (vp.touch) { const { x, y } = await neutralPoint(page); await page.touchscreen.tap(x, y) } else await press(save)
      await expect(save).not.toHaveAttribute('aria-expanded', 'true')
      await page.keyboard.press('Space')
      await expect.poll(() => hexes(page), { message: 'Space after closing the Save menu with the pointer' }).not.toEqual(before)
    })

    test('Escape closes a pointer-opened menu, and Space then still randomises', async ({ page }) => {
      await start(page, 'a user who opened a menu by pointer and closed it with Escape')
      const list = await openMenu(page, 'Colour system')
      await page.keyboard.press('Escape')
      await expect(list).toBeHidden()
      const before = await hexes(page)
      await page.keyboard.press('Space')
      await expect.poll(() => hexes(page), { message: 'Space after Escape closed a pointer-opened menu' }).not.toEqual(before)
    })

    test('Space while a menu is open does not randomise', async ({ page }) => {
      await start(page, 'a user pressing Space inside an open menu')
      const list = await openMenu(page, 'Colour system')
      const before = await hexes(page)
      await page.keyboard.press('Space')
      // Close it with Escape: the key was handled in order, so the palette is settled by now.
      await page.keyboard.press('Escape')
      await expect(list).toBeHidden()
      expect(await hexes(page)).toEqual(before)
    })
  })
}
