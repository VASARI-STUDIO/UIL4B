// The Discover preview dialog on a phone turned sideways. The bar and the actions
// sit beside the frame, so the preview keeps a usable height and every action is
// still on screen.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ hasTouch: true, isMobile: true })

for (const [width, height] of [[640, 360], [740, 390], [844, 390]]) {
  for (const kind of ['palettes', 'gradients']) {
    test(`${kind} preview is usable at ${width}x${height}`, async ({ page }) => {
      watch(page, 'a phone held sideways')
      await page.setViewportSize({ width, height })
      await go(page, `/discover/${kind}`)
      await page.locator('[aria-haspopup="dialog"][aria-label*="review" i]').first().tap()
      const dialog = page.getByRole('dialog', { name: /preview$/ })
      const pane = dialog.locator('.ps-panes')
      await expect.poll(async () => (await pane.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(180)
      for (const control of await dialog.locator('.gpg-bar button, .gpg-foot button, .gpg-foot a').all()) {
        await expect(control).toBeInViewport({ ratio: 1 })
        await control.click({ trial: true })
      }
    })
  }
}
