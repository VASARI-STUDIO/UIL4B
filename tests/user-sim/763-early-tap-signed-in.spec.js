// A signed-in person's first tap can land before the page has read the account. It must wait for that, not ask them to sign in.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'

const popup = (page) => page.locator('.ui-login')

for (const [width, height] of [[390, 664], [1440, 900]]) {
  for (const library of ['gradients', 'palettes']) {
    test(`${library} ${width}: likes made before the account is read are kept, with no sign-in popup`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await signIn(page, { plan: 'free', authDelay: 2500 })
      await go(page, `/discover/${library}`)
      const hearts = page.locator('.vpt .vpt-like')
      await hearts.nth(0).click()
      await hearts.nth(1).click()
      // Still waiting: nothing is asked and nothing is claimed.
      await expect(popup(page)).toHaveCount(0)
      await expect(page.locator('.vpt .vpt-like.is-liked')).toHaveCount(2)
      await expect(popup(page)).toHaveCount(0)
    })
  }
}

// Nothing shows while the tap waits, so people press again. The second press must not undo the first.
// MUTATION: let every press wait its own turn.
test('the same heart pressed twice while waiting is one like, by touch and by keyboard', async ({ page }) => {
  await signIn(page, { plan: 'free', authDelay: 4000 })
  await go(page, '/discover/gradients')
  const hearts = page.locator('.vpt .vpt-like')
  await hearts.nth(0).click()
  await hearts.nth(0).click()
  await hearts.nth(1).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.locator('.vpt .vpt-like.is-liked'), 'the account was read before the presses, so nothing waited').toHaveCount(0)
  await expect(page.locator('.vpt .vpt-like.is-liked')).toHaveCount(2)
  await page.waitForTimeout(500)
  await expect(page.locator('.vpt .vpt-like.is-liked')).toHaveCount(2)
  // Once the account is in, the same heart answers again.
  await hearts.nth(0).click()
  await expect(page.locator('.vpt .vpt-like.is-liked')).toHaveCount(1)
})

test('an account that never answers still gets the sign-in popup', async ({ page }) => {
  await signIn(page, { plan: 'free', authDelay: 60_000 })
  await go(page, '/discover/gradients')
  await page.locator('.vpt .vpt-like').first().click()
  await expect(popup(page)).toBeVisible({ timeout: 12000 })
})

test('signed out, the popup opens on the tap', async ({ page }) => {
  await go(page, '/discover/gradients')
  const heart = page.locator('.vpt .vpt-like').first()
  await heart.click()
  await expect(popup(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(popup(page)).toHaveCount(0)
  await expect(heart).toBeFocused()
  await expect(page.locator('.vpt .vpt-like.is-liked')).toHaveCount(0)
})
