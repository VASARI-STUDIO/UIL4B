// The flair picker in Settings works from the keyboard: focus goes into it, stays through a save,
// and returns to the button that opened it on Escape or Done.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'

const opener = (page) => page.getByRole('button', { name: /^(Add|Change) flair$/ })
const chips = (page) => page.locator('.flairpick-chip[aria-pressed]')
const picker = (page) => page.locator('.flairpick-preview')

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test(`choose a flair, then Escape, at ${width}`, async ({ page }) => {
    watch(page, 'setting a flair without a mouse')
    await page.setViewportSize({ width, height })
    await signIn(page, { plan: 'free' })
    await go(page, '/settings?section=account')
    await opener(page).focus()
    await page.keyboard.press('Enter')
    await expect(chips(page).first()).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(chips(page).first()).toHaveAttribute('aria-pressed', 'true')
    await expect(chips(page).first(), 'the choice keeps the keyboard’s place').toBeFocused()
    await page.keyboard.press('Escape')
    await expect(picker(page)).toHaveCount(0)
    await expect(opener(page)).toBeFocused()
    await expect(opener(page)).toHaveText('Change flair')
  })

  test(`Done and Clear flair keep the keyboard’s place at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await signIn(page, { plan: 'free' })
    await go(page, '/settings?section=account')
    await opener(page).click()
    await chips(page).nth(1).click()
    await expect(chips(page).nth(1)).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Clear flair' }).click()
    await expect(page.locator('.flairpick-chip[aria-pressed="true"]')).toHaveCount(0)
    const done = page.getByRole('button', { name: 'Done' })
    await expect(done).toBeFocused()
    await done.click()
    await expect(opener(page)).toBeFocused()
  })
}
