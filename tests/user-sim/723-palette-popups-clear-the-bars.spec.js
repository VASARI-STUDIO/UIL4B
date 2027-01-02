// A colour's panel stays whole on a phone, and the move buttons move it.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { column, columns, columnsStill, editPanel, openColourMenu } from './palette-helpers.js'

const box = async (locator) => { const b = await locator.boundingBox(); return { ...b, bottom: b.y + b.height, right: b.x + b.width } }
const fromMenu = async (page, index, item) => (await openColourMenu(page, index)).getByRole('menuitem', { name: item }).click()

test.describe('a colour\'s panel on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })
  for (const [item, last] of [['Tints', '950'], ['Values', 'OKLCH']]) {
    // Seen to fail: give `.pal-dock.one` a fixed height with hidden overflow.
    test(`${item}: the last row is in view above the foot of the screen`, async ({ page }) => {
      watch(page, 'someone reading a colour on a phone')
      await go(page, '/create/palette')
      await fromMenu(page, 0, item)
      const row = editPanel(page).getByText(last, { exact: true }).first()
      await expect(row).toBeVisible()
      await expect.poll(async () => (await box(editPanel(page))).bottom).toBeLessThanOrEqual(664)
      await expect.poll(async () => (await box(row)).bottom).toBeLessThanOrEqual((await box(editPanel(page))).bottom)
      const { x, width, y, height } = await box(row)
      expect(await page.evaluate(([px, py]) => Boolean(document.elementFromPoint(px, py)?.closest('.pal-dock')), [x + width / 2, y + height / 2]), 'nothing covers it').toBe(true)
    })
  }
})

// Seen to fail: swap the two directions in BoardColumns.jsx.
test('on a computer the move buttons move a colour one place, and the ends have only one', async ({ page }) => {
  watch(page, 'someone moving a colour')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B')
  const hexes = () => columns(page).locator('.pal-hex').allTextContents().then((all) => all.map((h) => h.trim()))
  const [a, b, c, d, e] = await hexes()
  await column(page, 0).hover()
  await expect(column(page, 0).getByRole('button', { name: /^Move left/ })).toBeDisabled()
  await column(page, 0).getByRole('button', { name: /^Move right/ }).click()
  await expect.poll(hexes).toEqual([b, a, c, d, e])
  await columnsStill(page)
  await column(page, 1).hover()
  await column(page, 1).getByRole('button', { name: /^Move left/ }).click()
  await expect.poll(hexes).toEqual([a, b, c, d, e])
})

// Seen to fail: put the plan paragraph back at the foot of the menu, or the box back round the limit message.
test('the type scale Save panel stays small and says the work is safe at the limit', async ({ page }) => {
  watch(page, 'saving a fourth type scale at a desk')
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'free', projects: 3 })
  await go(page, '/create/type-scale')
  await page.locator('.tsc-dock').getByRole('button', { name: 'Save to a project' }).click()
  const menu = page.locator('.svt-menu')
  await expect(menu).toContainText('Your 3 projects are saved')
  await expect(menu).not.toContainText(/used all|locked|removed/)
  expect((await menu.boundingBox()).height).toBeLessThanOrEqual(380)
  const wall = menu.getByTestId('type-save-wall')
  expect(await wall.evaluate((el) => getComputedStyle(el).borderTopWidth), 'no card inside the menu').toBe('0px')
})
