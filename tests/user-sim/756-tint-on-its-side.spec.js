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

  // Phones under 768 wide keep the phone page, so the scale takes three columns there.
  for (const [width, height] of [[568, 320], [640, 360], [667, 375], [740, 360], [767, 390]]) test(`${width}x${height}: your colour is on the first screen, with the steps in order beside it`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await go(page, '/create/tint')
    await expect(page.locator('.tn-c')).toHaveCount(11)
    const look = () => page.evaluate(() => {
      const scale = document.querySelector('.tn-scale').getBoundingClientRect()
      const tiles = [...document.querySelectorAll('.tn-c')].map((el) => el.getBoundingClientRect())
      const yours = document.querySelector('.tn-yours').getBoundingClientRect()
      return {
        yours: yours.top >= scale.top - 1 && yours.bottom <= scale.bottom + 1,
        whole: tiles.filter((r) => r.bottom <= scale.bottom + 1).length,
        columns: new Set(tiles.map((r) => Math.round(r.left))).size,
        ordered: tiles.every((r, i) => !i || r.left > tiles[i - 1].left + 1 || r.top >= tiles[i - 1].bottom - 1),
        tall: tiles.every((r) => r.height >= 43.5),
      }
    })
    expect(await look()).toEqual({ yours: true, whole: height < 360 ? 8 : 11, columns: 3, ordered: true, tall: true })
    // A message makes your tile taller, and nothing is drawn over the field.
    const field = page.locator('.tn-entry input')
    await field.fill('hello')
    await field.press('Enter')
    await expect(page.locator('.tn-say')).toBeVisible()
    expect(await page.evaluate(() => {
      const tile = document.querySelector('.tn-yours').getBoundingClientRect()
      const entry = document.querySelector('.tn-entry input').getBoundingClientRect()
      return entry.bottom <= tile.bottom + 1 && document.elementFromPoint(entry.left + 20, entry.bottom - 6)?.tagName
    })).toBe('INPUT')
    await field.press('Escape')
    // Moved to any other step, your colour is brought back into view.
    for (let i = 0; i < 11; i++) {
      await page.locator('.tn-pickstep').click()
      await page.locator('#tn-pickstep-list [role=option]').nth(i).click()
      await expect.poll(async () => (await look()).yours, { message: `step ${i} in view` }).toBe(true)
    }
    // Turned upright it goes back to its two columns, and back again.
    await page.setViewportSize({ width: 390, height: 664 })
    await expect.poll(async () => (await look()).columns).toBe(2)
    // A phone takes longer than one frame to turn.
    await page.waitForTimeout(150)
    await page.setViewportSize({ width, height })
    await expect.poll(async () => (await look()).columns).toBe(3)
    await expect.poll(async () => (await look()).yours).toBe(true)
  })

  // A phone's keyboard takes most of the window, so your tile may not fit: the field you type in still shows.
  for (const [width, height, left] of [[568, 320, 220], [568, 320, 180], [320, 568, 250], [390, 664, 350]]) test(`${width}x${height}: the code field stays in view with ${left} left above the keyboard`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await go(page, '/create/tint')
    const field = page.locator('.tn-entry input')
    await field.click()
    await page.setViewportSize({ width, height: left })
    await field.pressSequentially('#0F7B')
    await expect(field).toBeFocused()
    await expect.poll(() => page.evaluate(() => {
      const r = document.querySelector('.tn-entry input').getBoundingClientRect()
      return [r.top + 8, r.top + r.height / 2, r.bottom - 8].every((y) => document.elementFromPoint(r.left + 20, y)?.tagName === 'INPUT')
    })).toBe(true)
    // Scrolled by hand, the list stays where it was put.
    const top = await page.evaluate(() => { const el = document.querySelector('.tn-scale'); el.scrollTop = 0; return el.scrollTop })
    await page.waitForTimeout(400)
    expect(await page.evaluate(() => document.querySelector('.tn-scale').scrollTop)).toBe(top)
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
