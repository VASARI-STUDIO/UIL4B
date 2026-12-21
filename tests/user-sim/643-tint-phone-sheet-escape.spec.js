// Escape in the Tint phone sheet: with a text field focused, the first Escape is the field's and the
// sheet stays open; the second closes it and focus goes back to the button that opened it. With no
// field focused, one Escape closes the sheet, as before. On a desktop there is no sheet, and Escape in
// the field changes nothing.
//
// Seam: /create/tint in a real browser, the Controls sheet opened from its pill, the first colour's hex
// field (aria-label "Base colour 1 hex"), and the real Escape key.
//
// Seen to fail: in TintTool.jsx take `&& !(inField && !escArmed)` off the `useEscapeLayer` call; the
// first-Escape test then finds the sheet closed after one key.
import { test, expect } from './base.js'
import { go, watch, openTintControls } from './helpers.js'

const sheet = (page) => page.locator('.tt-sheet')
const pill = (page) => page.locator('.tt-sheet-pill')
const hex = (page) => page.getByLabel('Base colour 1 hex')

test.describe('390 · the Tint controls sheet and Escape', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the first Escape in the hex field keeps the sheet open, the second closes it and focus goes back to the pill', async ({ page }) => {
    watch(page, 'designer pressing Escape in the Tint hex field on a phone')
    await go(page, '/create/tint')
    await openTintControls(page)
    await hex(page).focus()
    await expect(hex(page)).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(sheet(page), 'one Escape in a field leaves the sheet open').toBeVisible()
    await expect(hex(page), 'the field is still there').toBeVisible()
    await expect(hex(page), 'with focus still in it').toBeFocused()
    expect(await hex(page).evaluate((el) => !!el.closest('.tt-sheet')), 'and it is inside the sheet').toBe(true)

    await page.keyboard.press('Escape')
    await expect(sheet(page), 'the second Escape closes the sheet').toHaveCount(0)
    await expect(pill(page), 'focus returns to the button that opened it').toBeFocused()
  })

  test('typing after the first Escape asks for a fresh Escape before the sheet closes', async ({ page }) => {
    watch(page, 'designer pressing Escape, then typing, in the Tint hex field')
    await go(page, '/create/tint')
    await openTintControls(page)
    await hex(page).focus()
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toBeVisible()
    await page.keyboard.press('Control+A')
    await page.keyboard.type('123456')
    await expect(hex(page), 'typing keeps focus in the field').toBeFocused()
    await page.keyboard.press('Escape')
    await expect(sheet(page), 'an edit re-arms the field: this Escape is the field again').toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
  })

  test('Escape with no field focused closes the sheet at once', async ({ page }) => {
    watch(page, 'designer pressing Escape on the Tint sheet with nothing being edited')
    await go(page, '/create/tint')
    await openTintControls(page)
    await expect(sheet(page)).toBeVisible()
    expect(await page.evaluate(() => document.activeElement?.tagName), 'the sheet opens on a button, not a field').toBe('BUTTON')
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await expect(pill(page)).toBeFocused()
  })
})

test.describe('1440 · Escape in a Tint field', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Escape in the hex field opens and closes nothing and leaves the field in place', async ({ page }) => {
    watch(page, 'designer pressing Escape in the Tint hex field on a desktop')
    await go(page, '/create/tint')
    await expect(page.locator('.tt').first()).toBeVisible()
    await expect(sheet(page), 'a desktop has no controls sheet').toHaveCount(0)
    await hex(page).focus()
    const before = await hex(page).inputValue()
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(hex(page)).toBeVisible()
    expect(await hex(page).inputValue(), 'the value is untouched').toBe(before)
  })
})
