// /create/gradient: the centre of a radial or conic gradient. A draggable dot on the
// scene and two numeric fields in the Shape controls set it (default 50% 50%); it
// reaches the CSS and the Tailwind class, and a link without one opens centred.
// Linear has no centre control at all.
//
// The old page also wrote the centre into an SVG tab; on this page SVG is a download in
// the Export list, so that pin is not carried over.
//
// MUTATIONS (each turns the tests named red):
//   gradientCapabilities.js TYPE_CAPS.linear centre: false -> true  -> "Linear draws no centre control ..."
//   StageOverlay.jsx onCentreKey: `e.shiftKey ? 10 : 1` -> `e.shiftKey ? 1 : 1`
//                                                          -> "arrow keys move the centre 1%, Shift 10% ..."
//   StageOverlay.jsx moveDrag: drop the `actions.setCentre(x, y, d.key)` line -> "dragging the dot moves the centre"
//   gradientExport.js gradientImage: write `at 50% 50%` for every radial -> "typing a centre changes the CSS ..."
//   gradientGallery.js decodeGradientParams: ignore gc      -> "a link carries the centre ..."
import { test, expect } from './base.js'
import { watch } from './helpers.js'
import { controls, openGradient, showTab } from './gradient-controls.js'

const SCREENS = [{ w: 390, h: 844, touch: true }, { w: 1440, h: 900, touch: false }]
const dot = (page) => page.getByRole('slider', { name: /^Centre of the gradient/ })
const fieldX = (page) => controls(page).getByRole('spinbutton', { name: 'Centre across, percent' })
const fieldY = (page) => controls(page).getByRole('spinbutton', { name: 'Centre down, percent' })
const code = (page) => controls(page).locator('pre.gu-code')
const at = (x, y) => `${x} percent across, ${y} percent down`

for (const screen of SCREENS) {
  test.describe(`gradient centre at ${screen.w}px`, () => {
    test.use({ viewport: { width: screen.w, height: screen.h }, hasTouch: screen.touch, isMobile: screen.touch })

    test('Linear draws no centre control, Radial and Conic draw the dot and both fields', async ({ page }) => {
      watch(page, 'designer switching type')
      await openGradient(page, { use: 'css', type: 'linear' })
      await showTab(page, 'Shape')
      await expect(dot(page)).toHaveCount(0)
      await expect(fieldX(page)).toHaveCount(0)
      for (const type of ['Radial', 'Conic']) {
        await controls(page).getByRole('group', { name: 'Type' }).getByRole('button', { name: type, exact: true }).click()
        await expect(dot(page), `${type} dot`).toBeVisible()
        await expect(fieldX(page), `${type} X`).toBeVisible()
        await expect(fieldY(page), `${type} Y`).toBeVisible()
        await expect(dot(page)).toHaveAttribute('aria-valuetext', at(50, 50))
      }
    })

    test('arrow keys move the centre 1%, Shift 10%, and the value follows', async ({ page }) => {
      watch(page, 'keyboard designer on a radial gradient')
      await openGradient(page, { use: 'css', type: 'radial', angle: 0 })
      await dot(page).focus()
      await page.keyboard.press('ArrowRight')
      await expect(dot(page)).toHaveAttribute('aria-valuetext', at(51, 50))
      await page.keyboard.press('Shift+ArrowDown')
      await expect(dot(page)).toHaveAttribute('aria-valuetext', at(51, 60))
      await page.keyboard.press('ArrowLeft')
      await page.keyboard.press('ArrowUp')
      await expect(dot(page)).toHaveAttribute('aria-valuetext', at(50, 59))
    })

    test('dragging the dot moves the centre', async ({ page }) => {
      watch(page, 'designer dragging the centre')
      await openGradient(page, { use: 'css', type: 'radial', angle: 0 })
      const frame = await dot(page).locator('..').boundingBox()
      const from = await dot(page).boundingBox()
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
      await page.mouse.down()
      await page.mouse.move(frame.x + frame.width * 0.2, frame.y + frame.height * 0.8, { steps: 6 })
      await page.mouse.up()
      await expect(dot(page)).toHaveAttribute('aria-valuetext', /^(19|20|21) percent across, (79|80|81) percent down$/)
    })

    test('typing a centre changes the CSS and the Tailwind class', async ({ page }) => {
      watch(page, 'developer setting a centre')
      await openGradient(page, { use: 'css', type: 'radial', angle: 0 })
      await showTab(page, 'Shape')
      await fieldX(page).fill('30')
      await fieldY(page).fill('40')
      await expect(dot(page)).toHaveAttribute('aria-valuetext', at(30, 40))
      await showTab(page, 'Export')
      await expect(code(page)).toContainText('at 30% 40%, #1F4B8E 0%, #3FA9A0 100%)')
      await controls(page).getByRole('tab', { name: 'Tailwind', exact: true }).click()
      await expect(code(page)).toContainText('at_30%_40%')
    })

    test('a conic gradient writes its centre next to its start angle', async ({ page }) => {
      watch(page, 'designer on a conic gradient')
      await openGradient(page, { use: 'css', type: 'conic', angle: 90 })
      await showTab(page, 'Export')
      await expect(code(page)).toContainText('conic-gradient(from 90deg at 50% 50%')
      await dot(page).focus()
      await page.keyboard.press('Shift+ArrowLeft')
      await expect(code(page)).toContainText('conic-gradient(from 90deg at 40% 50%')
    })

    test('a link carries the centre, and a link without one opens centred', async ({ page }) => {
      watch(page, 'person opening a shared link')
      await openGradient(page, { use: 'css', type: 'radial', angle: 0, centre: '20-70' })
      await expect(dot(page)).toHaveAttribute('aria-valuetext', at(20, 70))
      await showTab(page, 'Export')
      await expect(code(page)).toContainText('at 20% 70%')
      await page.evaluate(() => localStorage.clear())
      await openGradient(page, { use: 'css', type: 'radial', angle: 0 })
      await expect(dot(page)).toHaveAttribute('aria-valuetext', at(50, 50))
    })
  })
}
