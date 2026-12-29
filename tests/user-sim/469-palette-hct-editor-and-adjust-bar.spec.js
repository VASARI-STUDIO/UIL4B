// PALETTE BUILDER: the colour editor edits what is on screen, and the Adjust bar
// is one row at every width.
//
//   H1  with a slider for every colour moved, the editor opens on the colour the
//       column shows, and the slider is back at zero (the shift is kept in the colours)
//   H2  Hue, Chroma and Tone edit one colour, free, with no dash and no
//       Requested/Achieved readout
//   H3  Adjust all has no CSS button; Save or share holds the CSS (Copy CSS and
//       Show CSS)
//
// MUTATIONS (each turns the tests named red):
//   keepAdjustments in PaletteBuilder.jsx does nothing            -> "H1"
//   the sliders of one colour open the Pro pop-up                 -> "H2"
//   Adjust all gets a Copy CSS button                             -> "H3"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

import { everyColour, openAdjustAll } from './palette-helpers.js'

const BOARD = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B'
const hexOf = (page) => page.locator('.pal-col').first().locator('.pal-hex').textContent().then((s) => s.trim().toLowerCase())
const dock = (page) => page.locator('.pal-dock.one')
const editFirst = (page) => page.locator('.pal-col').first().getByRole('button', { name: 'Edit Primary', exact: true }).click()

test.describe('The colour editor', () => {
  for (const plan of ['free', 'pro']) {
    test(`H1 ${plan}: it opens on the colour the column shows, with the shift kept`, async ({ page }) => {
      watch(page, `a ${plan} designer who shifted the hue and then edits a colour`)
      await signIn(page, { plan })
      await page.setViewportSize({ width: 1440, height: 900 })
      await go(page, BOARD)
      await everyColour(page, 'Hue').fill('20')
      const shown = await hexOf(page)
      expect(shown, 'the hue shift changed the colour').not.toBe('#14224a')

      await editFirst(page)
      await expect(dock(page)).toBeVisible()
      await expect(dock(page).getByLabel('Hex value of Primary')).toHaveValue(shown.toUpperCase())
      expect(await hexOf(page), 'the column is the same colour').toBe(shown)
      await dock(page).getByRole('button', { name: 'Done, back to all colours' }).click()
      await expect(everyColour(page, 'Hue'), 'the shift is in the colours now, so the slider is back at zero').toHaveValue('0')

      // One Undo brings the shifted board back.
      await page.getByRole('button', { name: 'Undo', exact: true }).click()
      await expect(everyColour(page, 'Hue')).toHaveValue('20')
    })
  }

  test('H1 a hex typed under another tab, with the hue shifted, is the colour on screen', async ({ page }) => {
    watch(page, 'a designer typing a brand colour after moving Hue')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, BOARD)
    await everyColour(page, 'Hue').fill('20')
    await page.locator('.pal-ramp').first().click()
    const field = dock(page).getByLabel('Hex value of Primary')
    await field.fill('#E0422B')
    await field.press('Enter')
    await expect.poll(() => hexOf(page)).toBe('#e0422b')
    await expect(field).toHaveValue('#E0422B')
  })

  test('H2 the hue and chroma asked for are kept while tone passes through black', async ({ page }) => {
    watch(page, 'a designer dragging tone to its end and back')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, BOARD)
    await editFirst(page)
    const slider = (name) => dock(page).getByRole('slider', { name: `${name} of Primary` })
    await slider('Hue').fill('312')
    await slider('Chroma').fill('120')
    await slider('Tone').fill('0')
    await expect(slider('Hue')).toHaveValue('312')
    await expect(slider('Chroma')).toHaveValue('120')
    await slider('Tone').fill('50')
    await expect(slider('Hue')).toHaveValue('312')
    await expect(slider('Chroma')).toHaveValue('120')
  })

  test('H2 the three sliders move one colour, for free, and nothing reads as a dash', async ({ page }) => {
    watch(page, 'a visitor tuning one colour by eye')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, BOARD)
    const others = () => page.locator('.pal-hex').allTextContents().then((all) => all.slice(1).join())
    const [own, rest] = [await hexOf(page), await others()]
    await editFirst(page)
    for (const name of ['Hue', 'Chroma', 'Tone']) await expect(dock(page).getByRole('slider', { name: `${name} of Primary` })).toBeVisible()
    await dock(page).getByRole('slider', { name: 'Tone of Primary' }).fill('70')
    await expect.poll(() => hexOf(page)).not.toBe(own)
    expect(await others(), 'the other colours stay as they were').toBe(rest)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const text = await dock(page).evaluate((el) => el.textContent)
    expect(text).not.toMatch(/[–—]/)
    expect(text).not.toMatch(/Requested|Achieved/)
    await expect(dock(page).getByRole('button', { name: 'What are hue, chroma and tone?' })).toBeVisible()
  })
})

test.describe('Adjust all', () => {
  test('H3 it has no CSS button, and Save or share holds the CSS', async ({ page }) => {
    watch(page, 'a designer looking for the CSS')
    for (const [width, phone] of [[1440, false], [390, true]]) {
      await page.setViewportSize({ width, height: 844 })
      await go(page, BOARD)
      const panel = await openAdjustAll(page)
      await expect(panel.getByText('CSS'), `${width}px`).toHaveCount(0)
      if (phone) await panel.getByRole('button', { name: 'Done, close Adjust all' }).click()
      await page.getByRole('button', { name: 'Save or share' }).click()
      await expect(page.locator('.sav').getByRole('button', { name: 'Copy CSS', exact: true }), `${width}px`).toBeVisible()
      const show = page.getByRole('button', { name: 'Show CSS', exact: true })
      await expect(show, `${width}px`).toHaveCount(1)
      if (phone) {
        await show.click()
        await expect(page.getByRole('dialog', { name: 'CSS', exact: true })).toBeVisible()
      }
    }
  })
})
