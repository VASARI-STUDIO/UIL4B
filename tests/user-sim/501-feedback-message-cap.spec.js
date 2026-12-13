// The Feedback message stops at 5,000 characters. Near that, a line under the
// field says how many are used; at the cap it says anything past it was cut.
// The line is quiet below 4,500 and is tied to the field with aria-describedby.
//
// MUTATION (restore after): remove the counter line (or its aria-describedby)
// in src/pages/Feedback.jsx -> red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test('the 5,000 character cap is announced near the limit and at it', async ({ page }) => {
  watch(page, 'a visitor pasting a long message into the feedback form')
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
  await go(page, '/feedback')
  const message = page.getByLabel('Message', { exact: true })
  const count = page.locator('#fb-count')

  await message.fill('a'.repeat(4499))
  await expect(count, 'quiet below 4,500').toHaveCount(0)

  await message.fill('a'.repeat(4500))
  await expect(count).toBeVisible()
  await expect(count).toHaveText('4,500 of 5,000 characters.')
  await expect(message).toHaveAttribute('aria-describedby', /(^|\s)fb-count(\s|$)/)

  // A paste past the cap is cut by the field, and the line says so.
  await message.fill('a'.repeat(6000))
  await expect(message).toHaveValue('a'.repeat(5000))
  await expect(count).toHaveText('5,000 of 5,000 characters. Anything past this was cut.')

  await message.fill('a'.repeat(100))
  await expect(count).toHaveCount(0)
  await expect(message).not.toHaveAttribute('aria-describedby', /fb-count/)
})
