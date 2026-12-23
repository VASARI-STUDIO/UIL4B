// TYPE SCALE: A RELOAD KEEPS THE SETTINGS A PROJECT DOES NOT STORE, SO THE COPIED CSS STAYS THE SAME.
//
// MUTATIONS (each makes a test below go red):
//   - TypeScale.jsx: any one of the kept values opened from its default again -> "a reload keeps"
//   - typeWorking.js, readTypeWorking: drop the project check -> "another project"
//   - TypeScale.jsx: no onDraftsDropped listener -> "signing out"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const KEY = 'vs-draft-type-scale'
const PERSONA = 'a designer setting phone sizes'
const code = (page) => page.locator('#tsc-export').first().evaluate(el => el.textContent)
const kept = (page) => page.evaluate(k => sessionStorage.getItem(k), KEY)
const press = async (page, selector, key, times) => {
  await page.locator(selector).focus()
  for (let i = 0; i < times; i++) await page.keyboard.press(key)
}

test('a reload keeps the phone sizes chosen on a phone, and Reset puts them back', async ({ page }) => {
  watch(page, PERSONA)
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/type-scale')
  const step = page.getByRole('button', { name: /^Copy the base step\./ })
  await expect(step).toHaveAccessibleName(/ 15 pixels on mobile/)
  await page.locator('[aria-controls="tsc-sheet"]').first().click()
  // A phone has no track here: the value is tapped and typed. 13, as a phone size never goes over the desktop one.
  await page.locator('.tsc-scale-term--base').getByRole('button').click()
  await page.locator('.tsc-scale-term--base .snapv-input').fill('13')
  await page.keyboard.press('Enter')
  await expect.poll(async () => JSON.parse(await kept(page))?.mobileBase).toBe(13)
  await page.reload()
  await expect(step).toHaveAccessibleName(/ 13 pixels on mobile/)
  await page.getByRole('button', { name: 'More', exact: true }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reset scale' }).click()
  await expect(step).toHaveAccessibleName(/ 15 pixels on mobile/)
  await expect.poll(() => kept(page)).toBeNull()
})

test('a reload keeps steps, rounding and Fluid, so the CSS is the same', async ({ page }) => {
  watch(page, PERSONA)
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/type-scale')
  const first = await code(page)
  await page.getByRole('button', { name: 'Fine tuning' }).click()
  await press(page, '#tsc-up', 'ArrowRight', 2)
  await press(page, '#tsc-down', 'ArrowRight', 1)
  await page.locator('.tsc-bp-mode button').last().click()
  await page.locator('.tsc-tight').click()
  await page.locator('#tsc-round').click()
  await page.getByRole('option').last().click()
  await expect.poll(async () => JSON.parse(await kept(page))).toMatchObject({ up: 6, down: 1, fluid: false, tight: false })
  const before = await code(page)
  expect(before).not.toBe(first)
  await page.reload()
  await expect.poll(() => code(page)).toBe(before)
})

const project = { id: 'p1', name: 'Kept', design: { name: 'Kept' }, createdAt: '2026-09-01T09:00:00.000Z', updatedAt: '2026-09-01T09:00:00.000Z' }

test('another project opens with its own phone sizes, not the last one\'s', async ({ page }) => {
  watch(page, PERSONA)
  await page.addInitScript(([k, v]) => sessionStorage.setItem(k, v), [KEY, JSON.stringify({ project: 'other', mobileBase: 20 })])
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/type-scale')
  await expect(page.getByRole('button', { name: /^Copy the base step\./ })).toHaveAccessibleName(/ 15 pixels on mobile/)
})

test('signing out leaves none of the settings in the tab', async ({ page }) => {
  watch(page, 'a designer signing out on a shared computer')
  await signIn(page, { projects: [project] })
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/type-scale')
  await expect(page.getByRole('button', { name: 'Account and settings' })).toBeVisible()
  await page.getByRole('button', { name: 'Fine tuning' }).click()
  await press(page, '#tsc-up', 'ArrowRight', 2)
  await expect.poll(() => kept(page)).not.toBeNull()
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
  await expect.poll(() => kept(page)).toBeNull()
  await page.waitForTimeout(1000)
  expect(await kept(page)).toBeNull()
})
