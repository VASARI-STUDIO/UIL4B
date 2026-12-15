import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

// A base colour typed as something that is not a hex colour says what to type,
// and the field takes no more than seven characters ("#" plus six).
test('Tint: a bad hex names the fix, the field stops at seven characters, a good one clears the message', async ({ page }) => {
  watch(page, 'designer typing a base colour')
  await go(page, '/create/tint')
  const field = page.locator('.tt-hex-input').first()
  const msg = page.getByRole('alert').filter({ hasText: 'Enter a hex colour, such as #3366FF or 36F.' })

  await expect(msg, 'a valid starting colour shows no message').toHaveCount(0)
  await field.fill('#12')
  await expect(msg).toBeVisible()
  await field.fill('')
  await field.pressSequentially('#12345678')
  await expect(field, 'seven characters at most').toHaveValue('#123456')
  await field.fill('36F')
  await expect(msg).toHaveCount(0)
})
