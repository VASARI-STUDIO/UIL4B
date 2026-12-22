// /create/gradient: a control shows only when it works for the gradient on screen.
// Radial has no angle row, Conic has no SVG option (in the code well and in the Save
// menu), and a Pro control on a Free account takes a press and opens its prompt
// instead of being drawn disabled.
//
// MUTATIONS (each turns the tests named red):
//   GradientGenerator.jsx: draw the angle row whatever caps.angle says
//       -> "Radial draws no angle row, Linear and Conic do"
//   gradientCapabilities.js: Conic exports gain 'svg'
//       -> "Conic offers no SVG tab and no Download SVG row"
//   GradientGenerator.jsx: RadioRow aria-disabled={locked || ...} restored
//       -> "a Free press on a Pro chip opens the Pro prompt and the chip is not disabled"
//   GradientGenerator.jsx: the Base colour lock button given aria-disabled="true"
//       -> "a Free press on Base colour ..."
import { test, expect } from './base.js'
import { go, signIn, watch, openGradientControls, closeGradientControls } from './helpers.js'
import { openGeometry } from './gradient-controls.js'

const ROUTE = '/create/gradient'
const LINEAR = `${ROUTE}?gs=1F4B8E-0_3FA9A0-100&gt=linear&ga=135&gi=srgb&src=link`
const RADIAL = `${ROUTE}?gs=1F4B8E-0_3FA9A0-100&gt=radial&ga=0&gi=srgb&src=link`
const CONIC = `${ROUTE}?gs=1F4B8E-0_3FA9A0-100&gt=conic&ga=90&gi=srgb&src=link`

const SCREENS = [{ w: 390, h: 844, touch: true }, { w: 1440, h: 900, touch: false }]
const angleSlider = (page) => page.getByRole('slider', { name: 'Gradient angle' })
const typeButton = (page, name) => page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name, exact: true })

for (const screen of SCREENS) {
  test.describe(`gradient capabilities at ${screen.w}px`, () => {
    test.use({ viewport: { width: screen.w, height: screen.h }, hasTouch: screen.touch, isMobile: screen.touch })

    test('Radial draws no angle row, Linear and Conic do', async ({ page }) => {
      watch(page, 'designer switching type')
      await go(page, LINEAR)
      await openGeometry(page)
      await expect(angleSlider(page)).toBeVisible()
      await typeButton(page, 'Radial').click()
      await expect(page.locator('.grd-row--angle .grd-angle'), 'Radial has no angle row').toHaveCount(0)
      await expect(angleSlider(page)).toHaveCount(0)
      await expect(page.getByText('have no angle')).toHaveCount(0)
      await typeButton(page, 'Conic').click()
      await expect(angleSlider(page)).toBeVisible()
      await expect(page.locator('.grd-row--angle .grd-angle-k').first()).toHaveText('Start angle')
    })

    test('Conic offers no SVG tab and no Download SVG row, Linear and Radial do', async ({ page }) => {
      watch(page, 'developer on a conic gradient')
      const tab = (name) => page.getByRole('tab', { name, exact: true })
      for (const [url, hasSvg] of [[LINEAR, true], [RADIAL, true], [CONIC, false]]) {
        await go(page, url)
        // The code tabs are in the Controls sheet on a phone, and the open sheet makes the toolbar's Save inert: open it to
        // read the tabs and close it before Save (both no-ops from 768 up).
        await openGradientControls(page)
        await expect(tab('CSS')).toBeVisible()
        await expect(tab('Tailwind')).toBeVisible()
        await expect(tab('SVG'), `SVG tab for ${url}`).toHaveCount(hasSvg ? 1 : 0)
        await closeGradientControls(page)
        await page.getByRole('button', { name: 'Save or share' }).click()
        const menu = page.getByRole('dialog', { name: 'Save, share and export this gradient' })
        await expect(menu.getByRole('button', { name: /Download SVG/ })).toHaveCount(hasSvg ? 1 : 0)
        await page.keyboard.press('Escape')
      }
    })

    test('a Free press on a Pro chip opens the Pro prompt and the chip is not disabled', async ({ page }) => {
      watch(page, 'free designer pressing Use')
      await signIn(page, { plan: 'free' })
      await go(page, LINEAR)
      const gen = page.locator('.grd-gen')
      const toggle = gen.getByRole('button', { name: /^(More|Fewer) options$/ })
      if (!(await gen.isVisible().catch(() => false))) await page.getByRole('button', { name: 'Random settings', exact: true }).click()
      if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
      const hero = gen.getByRole('radiogroup', { name: /^Use( Pro)?$/ }).getByRole('radio', { name: 'Hero', exact: true })
      await expect(hero).not.toHaveAttribute('aria-disabled', /.*/)
      await hero.click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expect(hero, 'the press chose nothing').toHaveAttribute('aria-checked', 'false')
    })

    test('a Free press on Base colour opens the Pro prompt and the control is not disabled', async ({ page }) => {
      watch(page, 'free designer pressing Base colour')
      await signIn(page, { plan: 'free' })
      await go(page, LINEAR)
      const gen = page.locator('.grd-gen')
      const toggle = gen.getByRole('button', { name: /^(More|Fewer) options$/ })
      if (!(await gen.isVisible().catch(() => false))) await page.getByRole('button', { name: 'Random settings', exact: true }).click()
      if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
      const base = gen.getByRole('button', { name: 'Base colour (Pro)' })
      await expect(base).not.toHaveAttribute('aria-disabled', /.*/)
      await base.click()
      await expect(page.getByRole('dialog')).toBeVisible()
    })
  })
}
