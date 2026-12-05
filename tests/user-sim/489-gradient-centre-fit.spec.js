// /create/gradient: the centre controls fit every screen. On a phone Conic's X and Y
// fields share the angle row and stay on screen; the centre dot shows a clear focus
// ring; from 768 to 1279 switching type never changes the geometry bar's height.
//
// MUTATIONS (each turns the tests named red):
//   gradient.css: delete the "Conic on a phone" block          -> "Conic's X and Y fields sit on screen ..."
//   gradient.css: focus-visible back to a 2px outline only      -> "the centre dot draws an ink ring ..."
//   gradient.css: delete the 768 to 1279 min-height blocks      -> "switching type keeps the geometry bar ..."
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openGeometry } from './gradient-controls.js'

const ROUTE = '/create/gradient'
const stops = 'gs=1F4B8E-0_3FA9A0-100'
const LINEAR = `${ROUTE}?${stops}&gt=linear&ga=135&gi=srgb&src=link`
const CONIC = `${ROUTE}?${stops}&gt=conic&ga=90&gi=srgb&src=link`
const RADIAL = `${ROUTE}?${stops}&gt=radial&ga=0&gi=srgb&src=link`

const fieldX = (page) => page.getByRole('spinbutton', { name: 'Gradient centre X, percent' })
const fieldY = (page) => page.getByRole('spinbutton', { name: 'Gradient centre Y, percent' })

for (const w of [320, 390]) {
  test.describe(`Conic centre on a ${w}px phone`, () => {
    test.use({ viewport: { width: w, height: 800 }, hasTouch: true, isMobile: true })

    test("Conic's X and Y fields sit on screen and take a typed value", async ({ page }) => {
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
      await expect(page.locator('.grd-centre-dot')).toHaveAttribute('aria-label', 'Gradient centre: 50% across, 30% down')
    })
  })
}

test.describe('centre dot focus', () => {
  test.use({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })

  test('the centre dot draws an ink ring between two surface rings on keyboard focus', async ({ page }) => {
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
    const s = await dot.evaluate((el) => ({ focused: el.matches(':focus-visible'), shadow: getComputedStyle(el).boxShadow }))
    expect(s.focused).toBe(true)
    const rings = (s.shadow.match(/0px 0px 0px [1-9]/g) || []).length
    expect(rings, `three spread rings in "${s.shadow}"`).toBeGreaterThanOrEqual(3)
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
  test.describe(`geometry bar at ${b.w}px${b.touch ? ' (touch)' : ''}`, () => {
    test.use({ viewport: { width: b.w, height: b.h }, hasTouch: b.touch, reducedMotion: 'reduce' })

    test('switching type keeps the geometry bar and the canvas still', async ({ page }) => {
      watch(page, 'designer switching gradient type on a tablet')
      await go(page, LINEAR)
      const geo = page.locator('.grd-geometry-bar .grd-geo')
      await expect(geo).toBeVisible()
      const measure = () => page.evaluate(() => ({
        geo: Math.round(document.querySelector('.grd-geometry-bar .grd-geo').getBoundingClientRect().height),
        page: document.documentElement.scrollHeight,
      }))
      const start = await measure()
      for (const type of ['Radial', 'Conic', 'Linear']) {
        await page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: type, exact: true }).click()
        await expect(page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: type, exact: true })).toHaveAttribute('aria-pressed', 'true')
        expect(await measure(), `after ${type}`).toEqual(start)
      }
    })
  })
}
