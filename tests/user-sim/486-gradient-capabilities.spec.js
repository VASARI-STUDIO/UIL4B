// /create/gradient: a control shows only when it works for the gradient on screen.
// The controls are drawn from what the use and the type can do (capsFor): a "no" has
// no node at all, never a disabled one. Radial has no angle, Conic has no SVG in the
// export list, the App screen takes one type so it draws no Type row, and a Pro control
// on a Free account is there to press and does not leave the person stuck.
//
// A Free account tries grain: the press takes, and the copy that would carry it opens the
// Pro prompt instead.
//
// MUTATIONS (each turns the tests named red):
//   gradientCapabilities.js TYPE_CAPS.radial angle: false -> a label
//       -> "Radial draws no angle control, Linear and Conic do"
//   gradientCapabilities.js TYPE_CAPS.conic svg: false -> true
//       -> "Conic offers no SVG row in Export, Linear and Radial do"
//   gradientCapabilities.js USES.app types: ['linear'] -> ['linear', 'radial']
//       -> "the App screen takes one type, so there is no Type row"
//   Panel.jsx Pills: aria-pressed / disabled added to the Fine grain pill
//       -> "a Free account can press Grain Fine ..."
import { test, expect } from './base.js'
import { signIn, watch } from './helpers.js'
import { chooseUse, controls, openGradient, showTab } from './gradient-controls.js'

const SCREENS = [{ w: 390, h: 844, touch: true }, { w: 1440, h: 900, touch: false }]
const typeButton = (page, name) => controls(page).getByRole('group', { name: 'Type' }).getByRole('button', { name, exact: true })
const angle = (page) => controls(page).getByRole('slider', { name: /^(Start angle|Angle)$/ })

async function exportRows(page) {
  await showTab(page, 'Export')
  await controls(page).getByRole('button', { name: 'More formats' }).click()
  const dialog = page.getByRole('dialog', { name: 'Export' })
  await expect(dialog).toBeVisible()
  return dialog
}

for (const screen of SCREENS) {
  test.describe(`gradient capabilities at ${screen.w}px`, () => {
    test.use({ viewport: { width: screen.w, height: screen.h }, hasTouch: screen.touch, isMobile: screen.touch })

    test('Radial draws no angle control, Linear and Conic do', async ({ page }) => {
      watch(page, 'designer switching type')
      await openGradient(page, { use: 'css', type: 'linear' })
      await showTab(page, 'Shape')
      await expect(angle(page)).toHaveCount(1)
      await expect(angle(page)).toHaveAttribute('aria-label', 'Angle')
      await typeButton(page, 'Radial').click()
      await expect(typeButton(page, 'Radial')).toHaveAttribute('aria-pressed', 'true')
      await expect(angle(page), 'Radial has no angle').toHaveCount(0)
      await expect(controls(page).getByRole('spinbutton', { name: /in degrees$/ })).toHaveCount(0)
      await typeButton(page, 'Conic').click()
      await expect(angle(page)).toHaveAttribute('aria-label', 'Start angle')
    })

    test('Conic offers no SVG row in Export, Linear and Radial do', async ({ page }) => {
      watch(page, 'developer on a conic gradient')
      for (const [type, hasSvg] of [['linear', true], ['radial', true], ['conic', false]]) {
        await openGradient(page, { use: 'css', type })
        const dialog = await exportRows(page)
        await expect(dialog.getByRole('radio', { name: /^Copy CSS(?! variable)/ }), `${type} always has CSS`).toHaveCount(1)
        await expect(dialog.getByRole('radio', { name: /^SVG/ }), `SVG row for ${type}`).toHaveCount(hasSvg ? 1 : 0)
        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
        await page.evaluate(() => localStorage.clear())
      }
    })

    test('the App screen takes one type, so there is no Type row, and the CSS-only use has one', async ({ page }) => {
      watch(page, 'designer switching use')
      await openGradient(page, { use: 'hero' })
      await chooseUse(page, 'app')
      await showTab(page, 'Shape')
      await expect(controls(page).getByRole('group', { name: 'Wash strength' })).toBeVisible()
      await expect(controls(page).getByRole('group', { name: 'Type' }), 'one type, no row').toHaveCount(0)
      await chooseUse(page, 'css')
      await showTab(page, 'Shape')
      await expect(controls(page).getByRole('group', { name: 'Type' })).toBeVisible()
      await expect(controls(page).getByRole('group', { name: 'Wash strength' }), 'the wash belongs to the App screen').toHaveCount(0)
    })

    test('a Free account tries Grain Fine, and copying the CSS opens the grain prompt', async ({ page }) => {
      watch(page, 'free designer pressing a Pro grain level')
      await signIn(page, { plan: 'free' })
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Shape')
      const fine = controls(page).getByRole('group', { name: 'Grain' }).getByRole('button', { name: /^Fine/ })
      await expect(fine, 'the Pro grain level is drawn').toBeVisible()
      await expect(fine).toBeEnabled()
      await expect(fine).not.toHaveAttribute('aria-disabled', /.*/)
      await fine.click()
      await expect(fine, 'the try takes the press').toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByRole('dialog'), 'no prompt until an export').toHaveCount(0)
      await showTab(page, 'Export')
      await controls(page).getByRole('button', { name: /^Copy CSS(?! variable)/ }).click()
      const prompt = page.getByRole('dialog')
      await expect(prompt).toBeVisible()
      await expect(prompt).toContainText('You just tried grain. Keep it with Pro.')
    })
  })
}
