// /create/tint, Escape. The hex field sits on the scale, so a first Escape there puts back
// a half-typed value and nothing else; the phone's Adjust sheet closes on Escape and
// hands focus back to its button.
//
// Seen to fail: without the stopPropagation on the field's Escape, one press with the
// Adjust sheet open would do both at once.
import { test, expect } from './base.js'
import { go, watch, openTintControls, tintHexField } from './helpers.js'

for (const [width, height] of [[390, 844], [1440, 900]]) {
  test.describe(`${width} · Escape in the Tint hex field`, () => {
    test.use({ viewport: { width, height } })

    test('puts back a half-typed hex, keeps focus, and opens or closes nothing', async ({ page }) => {
      watch(page, `designer pressing Escape in the Tint hex field at ${width}px`)
      await go(page, '/create/tint')
      const hex = tintHexField(page)
      const before = await hex.inputValue()
      await hex.fill('#12')
      await hex.press('Escape')
      await expect(hex).toHaveValue(before)
      await expect(hex).toBeFocused()
      await expect(page.getByRole('alert')).toHaveCount(0)
      await hex.press('Escape')
      await expect(hex, 'a second press changes nothing').toHaveValue(before)
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.locator('.tn .tf-panel')).toHaveCount(0)
    })
  })
}

test.describe('390 · Escape on the Adjust sheet', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('closes the sheet at once and returns focus to Adjust', async ({ page }) => {
    watch(page, 'designer pressing Escape on the Tint sheet')
    await go(page, '/create/tint')
    await openTintControls(page)
    await page.keyboard.press('Escape')
    await expect(page.locator('.tn .tf-panel')).toHaveCount(0)
    await expect(page.locator('#tn-adjust')).toBeFocused()
  })
})
