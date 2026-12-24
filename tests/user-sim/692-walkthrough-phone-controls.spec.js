// THE BRAND KIT WALKTHROUGH ON A PHONE: EVERY CONTROL IT NEEDS CAN BE SEEN AND TAPPED.
//
// MUTATIONS (each makes a test below go red):
//   - PaletteBuilder.jsx: the seed chip in Extra tools without `portal` -> "seed colour"
//   - semantic-color.css: drop the html.bkit-on rules for the download button or the title -> "toolbar"
//   - usePopover.js: drop inPanelOpenedHere from onKey -> "seed colour", in the walkthrough
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'someone making a brand kit on a phone'
const SIZES = [[390, 664], [390, 600], [320, 568]]

const guided = (page) => page.addInitScript(() => {
  localStorage.setItem('vs-uikit-guide', '1')
  localStorage.setItem('vs-uikit-guide-seen', '1')
})

/** True when a tap at the middle of this control lands on it. */
const lands = (locator) => locator.evaluate((el) => {
  const r = el.getBoundingClientRect()
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
  return !!hit && (hit === el || el.contains(hit))
})

for (const [width, height] of SIZES) {
  for (const inKit of [true, false]) {
    test(`the seed colour can be typed at ${width}x${height}, ${inKit ? 'from Extra tools in the walkthrough' : 'from the toolbar'}`, async ({ page }) => {
      watch(page, PERSONA)
      if (inKit) await guided(page)
      await page.setViewportSize({ width, height })
      await go(page, '/create/palette')
      // The walkthrough's bar takes the chip's room in the toolbar, so it moves into Extra tools.
      if (inKit) await page.getByRole('button', { name: 'Extra tools' }).first().click()
      const chip = page.locator(inKit ? '.plb-menu-seed .plb-seedchip' : '.plb-seedchip')
      await chip.click()
      const picker = page.getByRole('dialog', { name: 'Pick seed colour' })
      const hex = picker.getByRole('textbox', { name: 'Colour value' })
      await expect.poll(() => lands(hex)).toBe(true)
      await expect.poll(() => lands(picker.getByRole('slider', { name: 'Hue', exact: true }))).toBe(true)
      await hex.click()
      await expect(picker).toBeVisible()
      await hex.fill('#1D3557')
      await page.keyboard.press('Enter')
      await expect(chip.locator('.plb-seedchip-hex')).toHaveText('#1D3557')
      await page.keyboard.press('Escape')
      await expect(picker).toBeHidden()
      if (!inKit) return
      await expect(chip, 'Escape closes the picker and leaves the menu open').toBeVisible()
      await expect(chip).toBeFocused()
    })
  }
}

test('no toolbar button is cut off on the status colours page in the walkthrough, from the smallest phone to a tablet', async ({ page }) => {
  watch(page, PERSONA)
  await guided(page)
  await page.setViewportSize({ width: 320, height: 664 })
  await go(page, '/create/semantic-color')
  const download = page.getByRole('button', { name: /^Download (page, )?status colours/ })
  await expect(download).toBeVisible()
  for (const width of [320, 360, 390, 399, 400, 402, 412, 430, 479, 480, 559, 560, 600, 767, 768, 820]) {
    await page.setViewportSize({ width, height: 664 })
    await expect.poll(() => download.evaluate(el => Math.ceil(el.getBoundingClientRect().right) <= innerWidth), `inside the screen at ${width}`).toBe(true)
    expect(await download.evaluate(el => el.getBoundingClientRect().width), `wide enough to tap at ${width}`).toBeGreaterThanOrEqual(44)
    await expect.poll(() => lands(download), `a tap lands at ${width}`).toBe(true)
  }
})

test('outside the walkthrough the download button keeps its words', async ({ page }) => {
  watch(page, PERSONA)
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/semantic-color')
  await expect(page.getByText('Download page', { exact: true })).toBeVisible()
})
