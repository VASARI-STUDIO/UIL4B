// The feedback dialog (a tool's More -> Send feedback) says how close the message is to its
// 5,000-character cap, as the /feedback page does: nothing below 4,500, a count from there,
// and at the cap a plain note that anything past it was cut.
//
// MUTATION (restore after): drop the count line in FeedbackModal.jsx -> red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openPaletteTools } from './palette-helpers.js'

test.use({ viewport: { width: 1440, height: 900 } })
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
})

test('the dialog counts near the cap and says when a paste was cut', async ({ page }) => {
  watch(page, 'a person pasting a long report into the feedback dialog')
  await go(page, '/create/palette')
  await (await openPaletteTools(page)).getByRole('menuitem', { name: 'Send feedback', exact: true }).click()
  const message = page.locator('#fb-message')
  await expect(message).toBeVisible()
  const count = page.locator('#fb-modal-count')

  await message.fill('a'.repeat(4499))
  await expect(count).toHaveCount(0)

  await message.fill('a'.repeat(4500))
  await expect(count).toHaveText('4,500 of 5,000 characters.')
  await expect(message).toHaveAttribute('aria-describedby', /fb-modal-count/)

  await message.fill('a'.repeat(6000))
  await expect(message).toHaveValue('a'.repeat(5000))
  await expect(count).toHaveText('5,000 of 5,000 characters. Anything past this was cut.')

  await message.fill('short')
  await expect(count).toHaveCount(0)
})
