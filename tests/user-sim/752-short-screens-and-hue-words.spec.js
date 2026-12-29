// A phone on its side keeps most of the page's room for the colours, and Semantic Colour says up front that a typed
// code gives only its hue.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })

  for (const [width, height] of [[844, 390], [780, 360], [915, 412]]) test(`${width}x${height}: Semantic Colour shows all four statuses whole, each control still 44px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone holding a phone sideways')
    await go(page, '/create/semantic-color')
    const list = await page.locator('.sc-colours').evaluate((el) => {
      const box = el.getBoundingClientRect()
      return { spare: el.scrollHeight - el.clientHeight, rows: [...el.querySelectorAll('.sc-colour')].map((r) => { const b = r.getBoundingClientRect(); return b.top >= box.top - 1 && b.bottom <= box.bottom + 1 }) }
    })
    expect(list.rows).toEqual([true, true, true, true])
    expect(list.spare).toBeLessThanOrEqual(1)
    for (const more of await page.locator('.sc-role-more').all()) {
      const b = await more.boundingBox()
      expect(b.width).toBeGreaterThanOrEqual(44)
      expect(b.height).toBeGreaterThanOrEqual(44)
    }
    // The menu and your colour still answer.
    await page.locator('.sc-role-more').nth(1).click()
    await expect(page.getByRole('menu')).toBeVisible()
    await page.keyboard.press('Escape')
    const mine = page.locator('.sc-brand input:not([type="color"])')
    await mine.fill('#0F766E')
    await mine.press('Enter')
    await expect(mine).toHaveValue(/#0F766E/i)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })

  for (const [width, height] of [[844, 390], [780, 360], [915, 412]]) test(`${width}x${height}: Tint gives the steps the room, with every control in view and Undo in its place`, async ({ page }) => {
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
    await page.getByLabel('Lightness', { exact: true }).fill('20')
    expect(await fits()).toEqual(was)
  })
})

for (const [width, height] of [[390, 664], [320, 568], [768, 1024], [1440, 900], [844, 390]]) {
  test(`${width}: before typing, the editor says only the hue is kept; after, which colour it used`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await go(page, '/create/semantic-color')
    await page.locator('#sc-edit-error').first().click()
    const note = page.locator('.sc-editor-note')
    await expect(note).toHaveText('Only the hue is kept. We set the shade.')
    await expect(note).toBeInViewport({ ratio: 1 })
    const code = page.locator('#sc-code-error')
    await expect(code).toHaveAccessibleDescription('Only the hue is kept. We set the shade.')
    await code.fill('#991B1B')
    await expect(note).toHaveText(/^Only the hue is kept\. We used #[0-9A-F]{6}\.$/i)
    await expect(note).toBeInViewport({ ratio: 1 })
  })
}
