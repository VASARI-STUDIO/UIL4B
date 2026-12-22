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
      // The editor link's words keep clear of the pill's ends and are not clipped.
      const label = await dialog.locator('.gpg-primary').evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        const box = el.getBoundingClientRect()
        const lines = [...range.getClientRects()]
        return {
          left: Math.min(...lines.map((l) => l.left)) - box.left,
          right: box.right - Math.max(...lines.map((l) => l.right)),
          clipped: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
        }
      })
      expect(label.left).toBeGreaterThanOrEqual(12)
      expect(label.right).toBeGreaterThanOrEqual(12)
      expect(label.clipped).toBe(false)
    })
  }
}
