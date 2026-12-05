// At 390px the second click of a double-click on "Send for review" must not
// carry on to "Done" in the confirmation that replaces it, which would close
// the dialog before it is read. The second click is sent after the
// confirmation has appeared (as a real double-click is, because sending takes
// a moment), at the same point, with a click count of 2.
//
// MUTATION (restore after): drop the `e.detail` checks in SentStep in
// src/components/community/ShareDialogs.jsx -> red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

test.use({ viewport: { width: 390, height: 844 } })

test('the second click of a double-click on Send for review leaves the confirmation open', async ({ page }) => {
  watch(page, 'a phone member double-clicking Send for review')
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
  await signIn(page, { plan: 'free' })
  await go(page, '/community')
  await page.locator('.cm-head').getByRole('button', { name: 'Share your work' }).click()
  const pick = page.getByRole('dialog', { name: 'Share your work' })
  await pick.getByRole('radio', { name: /A link/ }).check()
  await pick.getByRole('button', { name: 'Next' }).click()
  const form = page.getByRole('dialog', { name: 'Send a design for review' })
  await form.getByRole('textbox', { name: 'Name' }).fill('Kerbside type study')

  const send = form.getByRole('button', { name: 'Send for review' })
  const at = await send.boundingBox()
  const x = at.x + at.width / 2
  const y = at.y + at.height / 2
  await page.mouse.click(x, y)

  const sent = page.getByRole('dialog', { name: 'Sent for review' })
  await expect(sent).toBeVisible()
  const done = await sent.getByRole('button', { name: 'Done' }).boundingBox()
  expect(x >= done.x && x <= done.x + done.width && y >= done.y && y <= done.y + done.height,
    'Done sits under the spot Send for review was pressed').toBe(true)

  await page.mouse.click(x, y, { clickCount: 2 })
  await expect(sent, 'the confirmation is still open').toBeVisible()
  await page.screenshot({ path: '.claude/scratch/71/share-sent-390.png' })

  // A single click on Done still closes it.
  await sent.getByRole('button', { name: 'Done' }).click()
  await expect(sent).toBeHidden()
})
