// PALETTE BUILDER: the rebuilt Adjust bar and the undo keys.
//
//   typed readout   click the value, type, Enter commits, Esc cancels, out-of-range clamps
//   Shift+Arrow     moves 10 (plain Arrow still 1)
//   reset           Backspace, Delete and 0 on the slider; the per-row reset button
//   undo / redo     Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y on the page; left alone inside a text field
//   phone (390)     the bar is on screen, the last swatch is clear of it, a toast clears it
//
// MUTATIONS (each turns the test named red):
//   ToolSlider ignores `rich` (plain readout)           -> "typed readout"
//   stepFromKey ignores bigStep                          -> "Shift+Arrow"
//   stepFromKey ignores resetTo / reset button removed   -> "reset keys", "per-row reset"
//   the keydown effect in PaletteBuilder.jsx removed     -> "undo and redo"
//   `.plb-adjust` back to position: static at <=600px    -> "phone"
//   the .toast lift rule removed                          -> "toast"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const BOARD = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B'
const hue = (page) => page.locator('#plb-h')
const readout = (page) => page.getByRole('button', { name: /^Hue: .*Type a value/ })
const typedField = (page) => page.getByRole('spinbutton', { name: /^Hue, type a value/ })
// The board is written to palette history 900 ms after it settles; Undo needs two entries.
const historyLength = (page) => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('vs-palette-history') || '[]').length } catch { return 0 } })
const hexes = (page) => page.locator('.plb-hex').allTextContents()

test.describe('The Adjust bar readout and keys at 1440', () => {
  test.beforeEach(async ({ page }) => {
    watch(page, 'designer adjusting a palette with the keyboard')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, BOARD)
    await expect(hue(page)).toHaveValue('0')
  })

  test('typed readout: Enter commits, Esc cancels, out-of-range clamps', async ({ page }) => {
    await readout(page).click()
    await typedField(page).fill('40')
    await typedField(page).press('Enter')
    await expect(hue(page)).toHaveValue('40')
    await expect(typedField(page)).toHaveCount(0)

    await page.getByRole('button', { name: /^Hue: .*Type a value/ }).click()
    await typedField(page).fill('90')
    await typedField(page).press('Escape')
    await expect(hue(page), 'Esc leaves the old value').toHaveValue('40')
    await expect(typedField(page)).toHaveCount(0)

    await readout(page).click()
    await typedField(page).fill('999')
    await typedField(page).press('Enter')
    await expect(hue(page), 'clamped to the top of the track').toHaveValue('50')

    await readout(page).click()
    await typedField(page).fill('-999')
    await typedField(page).press('Enter')
    await expect(hue(page), 'clamped to the bottom of the track').toHaveValue('-50')
  })

  test('Shift+Arrow moves 10 and plain Arrow moves 1', async ({ page }) => {
    await hue(page).focus()
    await page.keyboard.press('ArrowRight')
    await expect(hue(page)).toHaveValue('1')
    await page.keyboard.press('Shift+ArrowRight')
    await expect(hue(page)).toHaveValue('11')
    await page.keyboard.press('Shift+ArrowLeft')
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(hue(page)).toHaveValue('-9')
  })

  test('reset keys: Backspace, Delete and 0 put the slider back on 0', async ({ page }) => {
    await hue(page).focus()
    for (const key of ['Backspace', 'Delete', '0']) {
      await page.keyboard.press('Shift+ArrowRight')
      await expect(hue(page), `before ${key}`).toHaveValue('10')
      await page.keyboard.press(key)
      await expect(hue(page), key).toHaveValue('0')
    }
  })

  test('per-row reset puts only that slider back, and Reset all puts back every one', async ({ page }) => {
    const sat = page.locator('#plb-s')
    await hue(page).focus()
    await page.keyboard.press('Shift+ArrowRight')
    await sat.focus()
    await page.keyboard.press('Shift+ArrowRight')
    await expect(hue(page)).toHaveValue('10')
    await expect(sat).toHaveValue('10')

    await page.getByRole('button', { name: 'Reset hue' }).click()
    await expect(hue(page)).toHaveValue('0')
    await expect(sat, 'the other row is untouched').toHaveValue('10')

    await page.getByRole('button', { name: 'Reset all' }).click()
    await expect(sat).toHaveValue('0')
  })

  test('undo and redo: Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y on the page; a text field keeps its own', async ({ page }) => {
    const before = await hexes(page)
    expect(before).toHaveLength(5)
    await expect.poll(() => historyLength(page), 'the first board is recorded').toBe(1)
    await page.locator('body').click({ position: { x: 5, y: 5 } })
    await page.keyboard.press('Space')
    await expect.poll(() => hexes(page)).not.toEqual(before)
    const after = await hexes(page)

    // History is recorded once the new palette settles; the Undo button is the visible sign.
    await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
    await page.keyboard.press('Control+z')
    await expect.poll(() => hexes(page), 'Ctrl+Z undoes').toEqual(before)
    await page.keyboard.press('Control+Shift+z')
    await expect.poll(() => hexes(page), 'Ctrl+Shift+Z redoes').toEqual(after)
    await page.keyboard.press('Control+z')
    await expect.poll(() => hexes(page)).toEqual(before)
    await page.keyboard.press('Control+y')
    await expect.poll(() => hexes(page), 'Ctrl+Y redoes').toEqual(after)

    // Inside a typed-readout field the page must not undo the palette.
    await readout(page).click()
    await typedField(page).focus()
    await page.keyboard.press('Control+z')
    await expect.poll(() => hexes(page), 'a text field keeps its own undo').toEqual(after)
  })
})

test.describe('The Adjust bar on a phone', () => {
  test('phone: the bar is on screen, clear of the last swatch, and a toast clears it', async ({ page }) => {
    watch(page, 'designer on a phone')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, BOARD)
    const bar = page.locator('.plb-adjust')
    await expect(bar).toBeVisible()
    await expect(page.locator('.plb-col')).toHaveCount(5)

    const inViewport = async () => {
      const b = await bar.boundingBox()
      expect(b.y, 'bar top inside the viewport').toBeGreaterThanOrEqual(0)
      expect(b.y + b.height, 'bar bottom inside the viewport').toBeLessThanOrEqual(844 + 1)
      return b
    }
    await inViewport()
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.plb-adjust')).position)).toBe('fixed')

    const last = page.locator('.plb-col').last()
    await last.scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect.poll(async () => {
      const l = await last.boundingBox(); const b = await bar.boundingBox()
      return Math.round(l.y + l.height) <= Math.round(b.y) + 1
    }, 'the last swatch ends above the bar once scrolled to the end').toBe(true)
    await inViewport()

    // A toast: copying a hex raises one, and it must sit above the bar.
    await page.locator('.plb-hex').last().click()
    const toast = page.locator('.toast.show')
    await expect(toast).toBeVisible()
    await expect.poll(async () => {
      const t = await toast.boundingBox(); const b = await bar.boundingBox()
      return Math.round(t.y + t.height) <= Math.round(b.y) + 1
    }, 'the toast sits above the bar').toBe(true)
  })
})
