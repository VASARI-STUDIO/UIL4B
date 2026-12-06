// /create/gradient: the centre controls fit every screen. On a phone Conic's X and Y
// fields sit on screen in the Shape tab and take a typed value, and the centre dot shows
// a clear focus ring when it is reached with the keyboard.
//
// The old page's "geometry bar keeps its height from 768 to 1279 when the type changes"
// pinned a bar this page does not have; the page-level version (the stage and rail stay
// put when the type changes) is in 165-gradient-stable-height.spec.js.
//
// MUTATIONS (each turns the tests named red):
//   gradient-use.css: `.gu-field--num` given a fixed 200px width on a phone -> "Conic's X and Y fields sit on screen ..."
//   gradient-use.css: delete `.gu-cdot:focus-visible{outline:2px solid ...}` (line 351) -> "the centre dot draws a 2px ring ..."
import { test, expect } from './base.js'
import { watch } from './helpers.js'
import { controls, openGradient, showTab } from './gradient-controls.js'

const fieldX = (page) => controls(page).getByRole('spinbutton', { name: 'Centre across, percent' })
const fieldY = (page) => controls(page).getByRole('spinbutton', { name: 'Centre down, percent' })
const dot = (page) => page.getByRole('slider', { name: /^Centre of the gradient/ })

for (const w of [320, 390]) {
  test.describe(`Conic centre on a ${w}px phone`, () => {
    test.use({ viewport: { width: w, height: 800 }, hasTouch: true, isMobile: true })

    test("Conic's X and Y fields sit on screen and take a typed value", async ({ page }) => {
      watch(page, 'designer setting a conic centre on a phone')
      await openGradient(page, { use: 'css', type: 'conic', angle: 90 })
      await showTab(page, 'Shape')
      for (const f of [fieldX(page), fieldY(page)]) {
        await expect(f).toBeVisible()
        const box = await f.boundingBox()
        expect(box.x, 'field starts on screen').toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, 'field ends on screen').toBeLessThanOrEqual(w)
      }
      await fieldY(page).fill('30')
      await expect(dot(page)).toHaveAttribute('aria-valuetext', '50 percent across, 30 percent down')
    })
  })
}

test.describe('centre dot focus', () => {
  test.use({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })

  test('the centre dot draws a 2px ring on keyboard focus', async ({ page }) => {
    watch(page, 'keyboard designer finding the centre dot')
    await openGradient(page, { use: 'css', type: 'radial', angle: 0 })
    await expect(dot(page)).toBeVisible()
    // Reach it from the previous focusable element with Tab, so :focus-visible applies.
    await dot(page).evaluate((el) => {
      const all = [...document.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')]
      all[all.indexOf(el) - 1]?.focus()
    })
    await page.keyboard.press('Tab')
    const s = await dot(page).evaluate((el) => {
      const cs = getComputedStyle(el)
      return { focused: el.matches(':focus-visible'), width: cs.outlineWidth, style: cs.outlineStyle }
    })
    expect(s.focused).toBe(true)
    expect(s.style).toBe('solid')
    expect(s.width).toBe('2px')
  })
})
