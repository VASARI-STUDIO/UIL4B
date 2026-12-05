// At 390px a failed send leaves the reason on screen with the buttons: the
// error line is scrolled into view, not left above the fold.
//
// MUTATION (restore after): drop the scrollIntoView of the failure line in the
// delivery-status effect in src/pages/Feedback.jsx -> red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA })

test('after a failed send on a phone the error line and the Try again button are both in view', async ({ page }) => {
  watch(page, 'a phone visitor whose feedback does not send')
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
  await page.route('**/api/support', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
  await go(page, '/feedback')
  const message = page.getByLabel('Message', { exact: true })
  await message.fill('The colour picker jumps when I rotate my phone. '.repeat(8))
  await page.locator('.fb-submit').tap()

  const error = page.locator('.fb-fail-line')
  await expect(error).toBeVisible()
  await expect(error).toHaveAttribute('role', 'alert')
  await expect(error, 'the reason is on screen').toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Try again' }), 'the button is on screen with it').toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: '../../.claude/scratch/71/feedback-failed-390.png' })
})
