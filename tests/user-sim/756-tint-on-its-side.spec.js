// A phone on its side keeps most of Tint's page for the steps, with every control still in view.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })

  for (const [width, height] of [[844, 390], [780, 360], [768, 390], [915, 412]]) test(`${width}x${height}: Tint gives the steps the room, with every control in view and Undo in its place`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await signIn(page, { plan: 'pro' })
    await go(page, '/create/tint')
    await expect(page.locator('.tn-c')).toHaveCount(11)
    await expect(page.locator('.tn-pro')).toHaveCount(0)
    expect((await page.locator('.tn-scale').boundingBox()).height).toBeGreaterThanOrEqual(height - 205)
    const fits = () => page.locator('.tn-dock').evaluate((el) => {
      const box = el.getBoundingClientRect()
      const parts = [...el.querySelectorAll('input, button, .tn-top, .tn-gl > span')].filter((c) => c.getClientRects().length).map((c) => c.getBoundingClientRect())
      return { inside: parts.every((r) => r.left >= box.left && r.right <= box.right && r.bottom <= innerHeight + 1), height: Math.round(box.height), spare: el.scrollWidth - el.clientWidth }
    })
    const was = await fits()
    expect(was.inside).toBe(true)
    // With a line of their own, Undo and Reset join the strip without a third row.
    await page.locator('[role="slider"][data-i="2"]').focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('button', { name: 'Reset the line' })).toBeVisible()
    expect(await fits()).toEqual(was)
    // Before Switzer arrives, Linux draws this row wider than Windows does, so it keeps room to spare.
    const spare = await page.locator('.tn-dock').evaluate((el) => {
      const css = getComputedStyle(el); const row = [...el.children].filter((x) => x.getClientRects().length).slice(-3)
      return el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - row.reduce((sum, x) => sum + x.getBoundingClientRect().width, 0) - 2 * parseFloat(css.columnGap)
    })
    expect(spare).toBeGreaterThanOrEqual(18)
    await page.getByLabel('Lightness', { exact: true }).fill('20')
    expect(await fits()).toEqual(was)
  })

  test('a free visitor sees that dragging the line is Pro, and nothing on the free curves says so', async ({ page }) => {
    await go(page, '/create/tint')
    const drag = page.locator('.tn-dock .tn-drag')
    await expect(drag).toHaveText('Drag the line Pro')
    await expect(drag).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.tn-dock .tn-gl .tn-pro')).toBeHidden()
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(drag).toBeHidden()
    await expect(page.locator('.tn-dock .tn-gl .tn-note-how')).toHaveText('or drag the line Pro')
  })
})
