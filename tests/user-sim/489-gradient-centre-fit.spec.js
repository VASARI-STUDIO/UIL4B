// /create/gradient: the centre controls fit every screen. On a phone Conic's X and Y
// fields (Across and Down, in the Shape sheet) stay on screen; the centre dot shows a clear focus
// ring; switching type never moves the picture on a computer, and on a tablet the panel under it takes its two set heights.
//
// MUTATIONS (each turns the tests named red):
//   gradient*.css: widen the Shape sheet's number fields past the screen  -> "Conic's Across and Down fields ..."
//   gradient-stage.css: delete the knob's focus-visible ::after ring      -> "the centre dot draws ..."
//   the panel's height set by its content                                 -> "switching type keeps ..."
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openGeometry } from './gradient-controls.js'

const ROUTE = '/create/gradient'
// The first stop sits off the middle: a radial stop at 0 to 3% is the centre handle itself.
const stops = 'gs=1F4B8E-20_3FA9A0-100'
const LINEAR = `${ROUTE}?${stops}&gt=linear&ga=135&gi=srgb&src=link`
const CONIC = `${ROUTE}?${stops}&gt=conic&ga=90&gi=srgb&src=link`
const RADIAL = `${ROUTE}?${stops}&gt=radial&ga=0&gi=srgb&src=link`

const fieldX = (page) => page.getByRole('textbox', { name: 'Centre, across' })
const fieldY = (page) => page.getByRole('textbox', { name: 'Centre, down' })

for (const w of [320, 390]) {
  test.describe(`Conic centre on a ${w}px phone`, () => {
    test.use({ viewport: { width: w, height: 800 }, hasTouch: true, isMobile: true })

    test("Conic's Across and Down fields sit on screen and take a typed value", async ({ page }) => {
      watch(page, 'designer setting a conic centre on a phone')
      await go(page, CONIC)
      await openGeometry(page)
      for (const f of [fieldX(page), fieldY(page)]) {
        await expect(f).toBeVisible()
        const box = await f.boundingBox()
        expect(box.x, 'field starts on screen').toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, 'field ends on screen').toBeLessThanOrEqual(w)
      }
      await fieldY(page).fill('30')
      await fieldY(page).press('Enter')
      await expect(page.locator('.grd-centre-dot')).toHaveAttribute('aria-label', 'Centre, 50% across, 30% down')
    })
  })
}

test.describe('centre dot focus', () => {
  test.use({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })

  test('the centre dot draws a white ring with ink either side on keyboard focus', async ({ page }) => {
    watch(page, 'keyboard designer finding the centre dot')
    await go(page, RADIAL)
    const dot = page.locator('.grd-centre-dot')
    await expect(dot).toBeVisible()
    // Reach it from the previous focusable element with Tab, so :focus-visible applies.
    await dot.evaluate((el) => {
      const all = [...document.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')]
      all[all.indexOf(el) - 1]?.focus()
    })
    await page.keyboard.press('Tab')
    const s = await dot.evaluate((el) => {
      const ring = getComputedStyle(el, '::after')
      return { focused: el.matches(':focus-visible'), border: `${ring.borderTopStyle} ${parseFloat(ring.borderTopWidth) >= 2}`, shadow: ring.boxShadow }
    })
    expect(s.focused).toBe(true)
    expect(s.border, 'the white ring is drawn').toBe('solid true')
    expect((s.shadow.match(/0px 0px 0px [1-9]/g) || []).length, `ink outside and inside it, in "${s.shadow}"`).toBe(2)
    expect(s.shadow).toContain('inset')
  })
})

const BANDS = [
  { w: 900, h: 900, touch: false },
  { w: 1024, h: 768, touch: false },
  { w: 1100, h: 900, touch: false },
  { w: 1200, h: 900, touch: false },
  { w: 1024, h: 1366, touch: true },
]

for (const b of BANDS) {
  test.describe(`switching type at ${b.w}px${b.touch ? ' (touch)' : ''}`, () => {
    test.use({ viewport: { width: b.w, height: b.h }, hasTouch: b.touch, reducedMotion: 'reduce' })

    // From 1100, and under 900 high, the panel is beside the picture, so nothing moves. Under it, the panel below the picture is
    // 392 high, and 444 for Radial and Conic, whose centre takes a second row.
    const beside = b.w >= 1100 || b.h < 900
    test(beside ? 'switching type keeps the picture still' : 'switching type keeps the panel to its two heights, with no page scroll', async ({ page }) => {
      watch(page, 'designer switching gradient type')
      await go(page, LINEAR)
      await expect(page.locator('.grd-side')).toBeVisible()
      const measure = () => page.evaluate(() => ({
        picture: Math.round(document.querySelector('.grd-stage').getBoundingClientRect().height),
        panel: Math.round(document.querySelector('.grd-side').getBoundingClientRect().height),
        page: document.documentElement.scrollHeight,
      }))
      const start = await measure()
      for (const type of ['Radial', 'Conic', 'Linear']) {
        await page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: type, exact: true }).click()
        await expect(page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: type, exact: true })).toHaveAttribute('aria-pressed', 'true')
        // The new height lands a frame or two after the click, so wait for the exact number.
        if (!beside) await expect.poll(async () => (await measure()).panel, `panel after ${type}`).toBe(type === 'Linear' ? 392 : 444)
        const now = await measure()
        if (beside) expect(now, `after ${type}`).toEqual(start)
        else {
          expect(now.page, `page height after ${type}`).toBe(start.page)
        }
      }
    })
  })
}
