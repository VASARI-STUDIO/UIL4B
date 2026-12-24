// THE BRAND KIT WALKTHROUGH ON A PHONE: EVERY CONTROL IT NEEDS CAN BE SEEN AND TAPPED.
//
// MUTATIONS (each makes a test below go red):
//   - PaletteBuilder.jsx: the seed chip in Extra tools without `portal` -> "seed colour"
//   - semantic-color.css: let the toolbar or the phone action row run past the screen -> "toolbar"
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
  // The download sits in the "Save or share" menu; its button is in the action row on a phone and in the toolbar from 768.
  const save = page.getByRole('button', { name: 'Save or share', exact: true }).filter({ visible: true })
  await expect(save).toBeVisible()
  for (const width of [320, 360, 390, 399, 400, 402, 412, 430, 479, 480, 559, 560, 600, 767, 768, 820]) {
    await page.setViewportSize({ width, height: 664 })
    await expect.poll(() => save.evaluate(el => Math.ceil(el.getBoundingClientRect().right) <= innerWidth), `inside the screen at ${width}`).toBe(true)
    // Polled: crossing 768 swaps the row that holds the button, and a button that has just left measures 0 wide.
    await expect.poll(() => save.evaluate(el => el.getBoundingClientRect().width), `wide enough to tap at ${width}`).toBeGreaterThanOrEqual(44)
    await expect.poll(() => lands(save), `a tap lands at ${width}`).toBe(true)
    const cut = await page.locator('.tf-bar button, .sc-phone-actions button').evaluateAll((els) => els
      .filter((el) => el.checkVisibility({ visibilityProperty: true }))
      .filter((el) => { const r = el.getBoundingClientRect(); return r.left < -0.5 || r.right > innerWidth + 0.5 || el.scrollWidth > el.clientWidth + 1 })
      .map((el) => el.getAttribute('aria-label') || el.textContent.trim()))
    expect(cut, `buttons cut off at ${width}`).toEqual([])
  }
})

test('outside the walkthrough the download button keeps its words', async ({ page }) => {
  watch(page, PERSONA)
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/semantic-color')
  await page.getByRole('button', { name: 'Save or share', exact: true }).filter({ visible: true }).click()
  await expect(page.getByRole('menu').getByText('Download status colours page', { exact: true })).toBeVisible()
})
