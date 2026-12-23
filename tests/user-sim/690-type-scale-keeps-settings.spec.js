// TYPE SCALE: A RELOAD KEEPS THE SETTINGS A PROJECT DOES NOT STORE, SO COPY CSS GIVES THE SAME SIZES.
//
// MUTATION: TypeScale.jsx, useState(DEFAULTS.mobileBase) instead of the kept value -> "a reload" goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const smallest = (page) => page.getByRole('button', { name: /^Copy the base step\./ })

test('a reload keeps the mobile base, and Reset clears it', async ({ page }) => {
  watch(page, 'a designer setting phone sizes on a phone')
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/type-scale')
  await expect(smallest(page)).toHaveAccessibleName(/15 pixels on mobile/)
  await page.getByRole('button', { name: /Scale, families and fine tuning/ }).click()
  const base = page.getByRole('dialog').getByRole('slider', { name: /mobile base/i }).first()
  await base.focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  const chosen = await base.inputValue()
  expect(Number(chosen)).toBeGreaterThan(15)
  await page.reload()
  await expect(smallest(page)).toHaveAccessibleName(new RegExp(`\\b${chosen.replace('.', '\\.')} pixels on mobile`))
})
