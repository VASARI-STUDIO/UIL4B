// ICON LIBRARY NOTES (Q219): Editable toggles off.
//
//   Pressing the pressed "Editable only" switch (Style chip, wide toolbar) turns it off, back to every icon.
//
// The pencil that used to mark an editable tile on hover and keyboard focus is gone from the tiles: they carry
// no mark at all now (546 pins that), so the old hover, rest and touch assertions are retired.
// Item 1 of the notes (a free row for a signed-out search) is covered by 446-icon-signed-out-row.spec.js.
//
// HOW TO SEE IT FAIL (src/):
//   the Editable switch's onChange stops toggling back off          -> "pressing Editable only again"
//   the switch stops reflecting the category                       -> its aria-checked assertions
//
// Artwork is served from the Iconify fixture (tests/user-sim/iconify-stub.js).
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const REAL_CELL = '.ig .ic:not(.ig-skel)'

test('pressing Editable only again turns it off, back to every icon', async ({ page }) => {
  watch(page, 'someone toggling the Editable only switch at 1440px')
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ig-skel')).toHaveCount(0, { timeout: 20_000 })

  const bar = page.locator('.ibub')
  const toggle = async () => {
    await bar.getByRole('button', { name: /^Style\b/ }).click()
    const sw = page.getByRole('switch', { name: 'Editable only' })
    const was = await sw.getAttribute('aria-checked')
    await sw.click()
    await page.keyboard.press('Escape')
    return was
  }
  const isOn = async () => {
    await bar.getByRole('button', { name: /^Style\b/ }).click()
    const on = (await page.getByRole('switch', { name: 'Editable only' }).getAttribute('aria-checked')) === 'true'
    await page.keyboard.press('Escape')
    return on
  }

  expect(await isOn(), 'POSITIVE CONTROL: the switch starts off').toBe(false)
  expect(await toggle()).toBe('false')
  await expect.poll(isOn, { timeout: 15_000, message: 'pressing the switch turns Editable on' }).toBe(true)
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20_000 })
  expect(await toggle()).toBe('true')
  await expect.poll(isOn, { timeout: 15_000, message: 'pressing it again turns Editable off' }).toBe(false)
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20_000 })
})
