// The Palette tool's pop-ups end above the bars under the colours, and the swap menu opens beside its button.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const box = async (locator) => { const b = await locator.boundingBox(); return { ...b, bottom: b.y + b.height, right: b.x + b.width } }
const openMore = async (page, index, item) => {
  await page.getByRole('button', { name: /^More actions for/ }).nth(index).click()
  await page.getByRole('menuitem', { name: item }).first().click()
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })
  for (const [item, last] of [['View tints', '950'], ['Colour values', 'OKLCH']]) {
    // Seen to fail: measure only to the tab bar in the panel's placing effect, as before.
    test(`${item}: the last row is in view above the Save bar`, async ({ page }) => {
      watch(page, 'someone reading a colour on a phone')
      await go(page, '/create/palette')
      await openMore(page, 0, item)
      const panel = page.locator('.plb-tintpop')
      const bar = await box(page.locator('.plb .tl-dock'))
      await expect.poll(async () => (await box(panel)).bottom).toBeLessThanOrEqual(bar.y)
      expect((await box(panel.getByText(last, { exact: true }))).bottom).toBeLessThanOrEqual((await box(panel)).bottom)
    })
  }
})

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  // Seen to fail: as above.
  test('Nearest named colours leaves the Adjust sliders in view', async ({ page }) => {
    watch(page, 'someone naming a colour')
    await go(page, '/create/palette')
    await openMore(page, 1, /Nearest named colours/)
    const sliders = await box(page.locator('.plb-adjust'))
    await expect.poll(async () => (await box(page.locator('.plb-tintpop'))).bottom).toBeLessThanOrEqual(sliders.y)
  })

  // Seen to fail: hang `.plb-swappop` under the whole column of buttons again.
  test('the swap menu opens beside its button, inside the window, on every colour', async ({ page }) => {
    watch(page, 'someone moving a colour')
    await go(page, '/create/palette')
    const swaps = page.getByRole('button', { name: /^Choose a direction to swap/ })
    for (let i = 0; i < await swaps.count(); i++) {
      await swaps.nth(i).focus()
      await swaps.nth(i).press('Enter')
      const button = await box(swaps.nth(i))
      const menu = await box(page.locator('.plb-swappop'))
      expect(button.x - menu.right).toBeGreaterThanOrEqual(4)
      expect(button.x - menu.right).toBeLessThanOrEqual(16)
      expect(Math.abs((menu.y + menu.bottom) / 2 - (button.y + button.bottom) / 2)).toBeLessThanOrEqual(4)
      expect(menu.x).toBeGreaterThanOrEqual(0)
      await page.keyboard.press('Escape')
      await expect(page.locator('.plb-swappop')).toHaveCount(0)
    }
  })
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
