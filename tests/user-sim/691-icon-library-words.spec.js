// ICON LIBRARY: THE SEARCH HINT IS NEVER CUT, AND A FAILED LOAD IS NOT SOLD AS A LOG-IN.
//
// MUTATIONS (each makes a test below go red):
//   - IconLibrary.jsx: placeholder always 'Search icons…' -> "hint fits" at 320
//   - IconLibrary.jsx: drop `!loadError` from the signed-out band -> "icon service down"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { refuseIconify } from './iconify-stub.js'

const PERSONA = 'someone looking for an icon on a phone'

for (const route of ['/create/icons', '/create/emoji']) {
  for (const [width, height] of [[320, 568], [350, 640], [360, 640], [390, 664]]) {
    test(`the search hint fits on ${route} at ${width}`, async ({ page }) => {
      watch(page, PERSONA)
      await page.setViewportSize({ width, height })
      await go(page, route)
      const field = page.locator('input[type="search"]').first()
      await expect(field).toBeVisible()
      const spare = () => field.evaluate((el) => {
        const s = getComputedStyle(el)
        const pen = document.createElement('canvas').getContext('2d')
        pen.font = s.font
        return el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - pen.measureText(el.placeholder).width
      })
      await expect.poll(spare).toBeGreaterThanOrEqual(0)
    })
  }
}

test('with the icon service down, the page says so and does not offer a log-in as the way to get icons', async ({ page }) => {
  watch(page, PERSONA)
  await refuseIconify(page)
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/icons')
  await expect(page.getByText('Couldn’t reach the icon service. Showing built-in icons.')).toBeVisible()
  await expect(page.locator('.ic[data-ic]').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: /^Open ([\d,]+ more, free|every free icon set)$/ })).toHaveCount(0)
  await expect(page.locator('.geg[data-gate="anon"]')).toHaveCount(0)
})
