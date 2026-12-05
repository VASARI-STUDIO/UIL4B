// At 390px the confirmation's buttons land where "Send for review" was, so the second click of
// a double-click would close the dialog before it is read. Done and See your profile arm a
// moment after the step opens, fading in as they do:
//
//   1. A click at the Send spot just after the confirmation appears leaves it open.
//   2. Once armed, Done is no longer aria-disabled and is drawn at full strength.
//   3. A click on the armed Done closes it.
//
// MUTATION (restore after): drop the `armed` guard in SentStep's `done`
// (src/components/community/ShareDialogs.jsx) -> 1 goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

test.use({ viewport: { width: 390, height: 844 } })
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
})

test('a quick second click at the Send spot leaves the confirmation open until Done arms', async ({ page }) => {
  watch(page, 'a phone member double-clicking Send for review')
  await signIn(page, { plan: 'free' })
  await go(page, '/community')
  await page.locator('.cm-head').getByRole('button', { name: 'Share your work' }).click()
  const pick = page.getByRole('dialog', { name: 'Share your work' })
  await pick.getByRole('radio', { name: /A link/ }).check({ force: true })
  await pick.getByRole('button', { name: 'Next' }).click()
  const form = page.getByRole('dialog', { name: 'Send a design for review' })
  await form.getByRole('textbox', { name: 'Name', exact: true }).fill('Kerbside type study')

  const at = await form.getByRole('button', { name: 'Send for review' }).boundingBox()
  const x = at.x + at.width / 2
  const y = at.y + at.height / 2
  await page.mouse.click(x, y)

  const sent = page.getByRole('dialog', { name: 'Sent for review' })
  const done = sent.getByRole('button', { name: 'Done' })
  await expect(sent).toBeVisible()
  const box = await done.boundingBox()
  expect(x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height,
    'Done sits under the spot Send for review was pressed').toBe(true)

  // The second click of the double-click, at the same point.
  await page.mouse.click(x, y, { clickCount: 2 })
  await expect(sent, 'the confirmation is still open').toBeVisible()

  // Armed: no longer aria-disabled, and drawn at full strength.
  await expect(done).not.toHaveAttribute('aria-disabled', 'true')
  await expect.poll(() => done.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')

  await done.click()
  await expect(sent).toBeHidden()
})
