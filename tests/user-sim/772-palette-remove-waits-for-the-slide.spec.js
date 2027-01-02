// After a colour moves, the columns slide to their new places, and a press aimed at one button can
// land on the next colour's Remove as it goes past. Remove answers a pointer once they are still.
//
// MUTATION: take `boardSliding` out of the Remove button in BoardColumns.jsx, and the first press removes a colour.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { column, columns } from './palette-helpers.js'

test('a press on Remove while the columns slide is ignored, then it works, and Undo brings the colour back', async ({ page }) => {
  watch(page, 'someone pressing quickly after moving a colour')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B')
  const hexes = () => columns(page).locator('.pal-hex').allTextContents().then((all) => all.map((h) => h.trim()))
  const [a, b, c, d, e] = await hexes()
  await column(page, 0).hover()
  // Stops the slide part way, as a quick hand would meet it.
  await page.evaluate(() => {
    const run = Element.prototype.animate
    Element.prototype.animate = function animate(...args) {
      const motion = run.apply(this, args)
      if (this.matches('.pal-col')) { motion.pause(); motion.currentTime = 40 }
      return motion
    }
  })
  await column(page, 0).getByRole('button', { name: /^Move right/ }).click()
  await expect.poll(hexes).toEqual([b, a, c, d, e])

  const press = async () => {
    const remove = column(page, 1).getByRole('button', { name: /^Remove / })
    const r = await remove.boundingBox()
    const [x, y] = [r.x + r.width / 2, r.y + r.height / 2]
    await page.mouse.move(x, y, { steps: 3 })
    await expect.poll(() => remove.evaluate((el, at) => el.contains(document.elementFromPoint(...at)), [x, y]), 'Remove is under the pointer').toBe(true)
    await page.mouse.down()
    await page.mouse.up()
  }
  await press()
  // Longer than the 300ms a removed colour takes to close.
  await page.waitForTimeout(700)
  expect(await hexes(), 'nothing is removed while the columns slide').toEqual([b, a, c, d, e])

  await page.evaluate(() => document.querySelectorAll('.pal-col').forEach((el) => el.getAnimations().forEach((m) => m.finish())))
  await press()
  await expect.poll(hexes, 'the same press works once they are still').toEqual([b, c, d, e])
  await page.getByRole('button', { name: 'Undo', exact: true }).last().click()
  await expect.poll(hexes, 'Undo brings the colour back').toEqual([b, a, c, d, e])
})
