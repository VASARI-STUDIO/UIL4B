// Semantic Colour says up front that a typed code gives only its hue, and the sample shop keeps showing the message
// that uses the colour being changed.
import { test, expect } from './base.js'
import { go } from './helpers.js'

for (const [width, height] of [[390, 664], [320, 568], [768, 1024], [1440, 900], [844, 390]]) {
  test(`${width}: before typing, the editor says only the hue is kept; after, which colour it used`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await go(page, '/create/semantic-color')
    await page.locator('#sc-edit-error').first().click()
    const note = page.locator('.sc-editor-note')
    await expect(note).toHaveText('Only the hue is kept. We set the shade.')
    await expect(note).toBeInViewport({ ratio: 1 })
    const code = page.locator('#sc-code-error')
    await expect(code).toHaveAccessibleDescription('Only the hue is kept. We set the shade.')
    await code.fill('#991B1B')
    await expect(note).toHaveText(/^Only the hue is kept\. We used #[0-9A-F]{6}\.$/i)
    await expect(note).toBeInViewport({ ratio: 1 })
  })
}

const MESSAGE = { Error: '.sc-order-error', Warning: '.sc-stock', Success: '.sc-shipment', Information: '.sc-deliveries' }
// How much of the message, or of the view where the message is the larger, is on show.
const shown = (page, place) => page.locator('.sc-orders').evaluate((view, at) => {
  const v = view.getBoundingClientRect()
  const m = view.querySelector(at).getBoundingClientRect()
  const wide = Math.max(0, Math.min(v.right, m.right) - Math.max(v.left, m.left)) / Math.min(m.width, v.width)
  const tall = Math.max(0, Math.min(v.bottom, m.bottom) - Math.max(v.top, m.top)) / Math.min(m.height, v.height)
  return wide * tall
}, place)

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })

  for (const reducedMotion of ['no-preference', 'reduce']) for (const large of [false, true]) {
    test(`motion ${reducedMotion}${large ? ', text at 200%' : ''}: the shop shows the message for whichever colour is opened`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      for (const [name, place] of Object.entries(MESSAGE)) {
        await go(page, '/create/semantic-color')
        if (large) {
          await page.evaluate(() => document.documentElement.style.setProperty('-webkit-text-size-adjust', '200%'))
          await page.setViewportSize({ width: 843, height: 390 })
          await page.setViewportSize({ width: 844, height: 390 })
          await expect(page.locator('html[data-large-text]')).toHaveCount(1)
        }
        await page.locator('.sc-colour', { hasText: name }).locator('button').first().click()
        await expect(page.locator('.sc-colour[data-selected]')).toContainText(name)
        await expect.poll(() => shown(page, place), name).toBeGreaterThan(0.9)
      }
    })
  }

  for (const reducedMotion of ['no-preference', 'reduce']) {
    test(`motion ${reducedMotion}: the message stays in view when the height changes while a colour is open`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      for (const [name, place] of Object.entries(MESSAGE)) {
        await page.setViewportSize({ width: 844, height: 390 })
        await go(page, '/create/semantic-color')
        await page.locator('.sc-colour', { hasText: name }).locator('button').first().click()
        await expect.poll(() => shown(page, place), name).toBeGreaterThan(0.9)
        for (const height of [380, 412, 370]) {
          const was = await page.locator('.sc-orders').evaluate((el) => el.clientHeight)
          await page.setViewportSize({ width: 844, height })
          await expect.poll(() => page.locator('.sc-orders').evaluate((el) => el.clientHeight)).not.toBe(was)
          // The view is placed again a frame after its size changes.
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
          await expect.poll(() => shown(page, place), `${name} at ${height}`).toBeGreaterThan(0.9)
        }
      }
    })
  }
})
