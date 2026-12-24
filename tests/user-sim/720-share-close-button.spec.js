// The Share your work pop-up closes with the same round button as every other pop-up: a full circle in the top
// corner, clear of the title and of anything that scrolls under it.
// Seen to fail: remove the `.ov-dialog-x` size rule in v3-overlays.css, or put the button back above the body.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const SIZES = [
  [390, 664, true], [390, 600, true], [320, 568, true], [768, 1024, true], [1440, 900, false],
]

for (const [width, height, touch] of SIZES) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch })

    test('the close button is a whole circle, clear of the title, and closes the pop-up', async ({ page }) => {
      watch(page, 'a member who opens Share your work and changes their mind')
      await signIn(page, { plan: 'free', projects: 1 })
      await go(page, '/community')
      await page.locator('.cm-head').getByRole('button', { name: 'Share your work' }).click()
      const dialog = page.getByRole('dialog', { name: 'Share your work' })
      const close = dialog.getByRole('button', { name: 'Close' })
      await expect(close).toBeVisible()
      await page.waitForTimeout(400)

      const box = await dialog.boundingBox()
      const x = await close.boundingBox()
      const title = await dialog.getByRole('heading', { level: 2 }).boundingBox()
      expect(Math.abs(x.width - x.height), 'not a circle').toBeLessThanOrEqual(0.5)
      expect(x.width).toBeGreaterThanOrEqual(touch ? 44 : 32)
      expect(x.width, 'stretched').toBeLessThanOrEqual(48)
      const right = box.x + box.width - (x.x + x.width)
      const top = x.y - box.y
      expect(right, 'jammed into the side').toBeGreaterThanOrEqual(8)
      expect(top, 'jammed into the top').toBeGreaterThanOrEqual(8)
      expect(right, 'not in the corner').toBeLessThanOrEqual(24)
      expect(top, 'not in the corner').toBeLessThanOrEqual(24)
      expect(title.x + title.width, 'the title runs under the button').toBeLessThanOrEqual(x.x)

      // Scrolling the steps never slides them under the button.
      await dialog.locator('.ov-dialog-body').evaluate((el) => { el.scrollTop = el.scrollHeight })
      expect((await close.boundingBox()).y).toBeCloseTo(x.y, 0)
      const body = await dialog.locator('.ov-dialog-body').boundingBox()
      expect(body.y, 'the steps scroll under the button').toBeGreaterThanOrEqual(x.y + x.height - 1)

      await close.click()
      await expect(dialog).toHaveCount(0)
    })
  })
}
