// /create/gradient: the centre of a radial or conic gradient. A draggable dot on the
// canvas and two numeric fields set it (default 50% 50%); it reaches the CSS, the
// Tailwind class, the SVG and the share link, and a link without one opens centred.
// Linear has no centre control.
//
// MUTATIONS (each turns the tests named red):
//   gradientCapabilities.js: Linear centre true      -> "Linear draws no centre control"
//   GradientCentre.jsx: Shift step 10 -> 1           -> "arrow keys move the centre 1%, Shift 10%"
//   gradientGallery.js gradientCss: drop the centre  -> "typing a centre changes the CSS ..." and the SVG/link tests
//   gradientGallery.js decodeGradientParams: ignore gc -> "a link carries the centre ..."
//   GradientCentre.jsx: pointer move ignored         -> "dragging the dot moves the centre"
import { test, expect } from './base.js'
import { go, watch, openGradientControls, closeGradientControls } from './helpers.js'
import { openGeometry } from './gradient-controls.js'

const ROUTE = '/create/gradient'
const stops = 'gs=1F4B8E-0_3FA9A0-100'
const LINEAR = `${ROUTE}?${stops}&gt=linear&ga=135&gi=srgb&src=link`
const RADIAL = `${ROUTE}?${stops}&gt=radial&ga=0&gi=srgb&src=link`
const RADIAL_AT = `${ROUTE}?${stops}&gt=radial&ga=0&gi=srgb&gc=20-70&src=link`
const CONIC = `${ROUTE}?${stops}&gt=conic&ga=90&gi=srgb&src=link`

const SCREENS = [{ w: 390, h: 844, touch: true }, { w: 1440, h: 900, touch: false }]
const dot = (page) => page.locator('.grd-centre-dot')
const fieldX = (page) => page.getByRole('spinbutton', { name: 'Gradient centre X, percent' })
const fieldY = (page) => page.getByRole('spinbutton', { name: 'Gradient centre Y, percent' })
const code = (page) => page.locator('.grd-code-text')

for (const screen of SCREENS) {
  test.describe(`gradient centre at ${screen.w}px`, () => {
    test.use({ viewport: { width: screen.w, height: screen.h }, hasTouch: screen.touch, isMobile: screen.touch })

    test('Linear draws no centre control, Radial and Conic draw the dot and both fields', async ({ page }) => {
      watch(page, 'designer switching type')
      await go(page, LINEAR)
      await openGeometry(page)
      await expect(dot(page)).toHaveCount(0)
      await expect(fieldX(page)).toHaveCount(0)
      for (const type of ['Radial', 'Conic']) {
        await page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name: type, exact: true }).click()
        await expect(dot(page), `${type} dot`).toBeVisible()
        await expect(fieldX(page), `${type} X`).toBeVisible()
        await expect(fieldY(page), `${type} Y`).toBeVisible()
        await expect(dot(page)).toHaveAttribute('aria-label', 'Gradient centre: 50% across, 50% down')
      }
    })

    test('arrow keys move the centre 1%, Shift 10%, and the label follows', async ({ page }) => {
      watch(page, 'keyboard designer on a radial gradient')
      await go(page, RADIAL)
      await dot(page).focus()
      await page.keyboard.press('ArrowRight')
      await expect(dot(page)).toHaveAttribute('aria-label', 'Gradient centre: 51% across, 50% down')
      await page.keyboard.press('Shift+ArrowDown')
      await expect(dot(page)).toHaveAttribute('aria-label', 'Gradient centre: 51% across, 60% down')
      await page.keyboard.press('ArrowLeft')
      await page.keyboard.press('ArrowUp')
      await expect(dot(page)).toHaveAttribute('aria-label', 'Gradient centre: 50% across, 59% down')
    })

    test('dragging the dot moves the centre', async ({ page }) => {
      watch(page, 'designer dragging the centre')
      await go(page, RADIAL)
      const stage = await page.locator('.grd-stage').boundingBox()
      const from = await dot(page).boundingBox()
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
      await page.mouse.down()
      await page.mouse.move(stage.x + stage.width * 0.2, stage.y + stage.height * 0.8, { steps: 6 })
      await page.mouse.up()
      await expect(dot(page)).toHaveAttribute('aria-label', /^Gradient centre: (19|20|21)% across, (79|80|81)% down$/)
    })

    // The code well is in the Controls sheet on a phone; the centre fields, the dot and the angle bar are inert behind
    // it. So the code is read with the sheet open and the centre is set with it closed (a no-op from 768 up).
    const inSheet = async (page, fn) => {
      await openGradientControls(page)
      await fn()
      await closeGradientControls(page)
    }

    test('typing a centre changes the CSS, Tailwind class and SVG', async ({ page }) => {
      watch(page, 'developer setting a centre')
      await go(page, RADIAL)
      await openGeometry(page)
      await fieldX(page).fill('30')
      await fieldY(page).fill('40')
      await inSheet(page, async () => {
        await expect(code(page)).toContainText('radial-gradient(at 30% 40%,')
        await page.getByRole('tab', { name: 'Tailwind', exact: true }).click()
        await expect(code(page)).toContainText('at_30%_40%')
        await page.getByRole('tab', { name: 'SVG', exact: true }).click()
        await expect(code(page)).toContainText('cx="180" cy="160"')
        await page.getByRole('tab', { name: 'CSS', exact: true }).click()
      })
      await fieldX(page).fill('50')
      await fieldY(page).fill('50')
      await inSheet(page, () => expect(code(page), 'the middle is written as before').toContainText('radial-gradient(#1F4B8E'))
    })

    test('a conic gradient writes its centre where it wrote 50% 50%', async ({ page }) => {
      watch(page, 'designer on a conic gradient')
      await go(page, CONIC)
      await inSheet(page, () => expect(code(page)).toContainText('from 90deg at 50% 50%'))
      await dot(page).focus()
      await page.keyboard.press('Shift+ArrowLeft')
      await inSheet(page, () => expect(code(page)).toContainText('from 90deg at 40% 50%'))
    })

    test('a link carries the centre, and a link without one opens centred', async ({ page }) => {
      watch(page, 'person opening a shared link')
      await go(page, RADIAL_AT)
      await expect(dot(page)).toHaveAttribute('aria-label', 'Gradient centre: 20% across, 70% down')
      await inSheet(page, () => expect(code(page)).toContainText('at 20% 70%'))
      await go(page, RADIAL)
      await expect(dot(page)).toHaveAttribute('aria-label', 'Gradient centre: 50% across, 50% down')
      await inSheet(page, () => expect(code(page)).not.toContainText(' at '))
    })
  })
}
