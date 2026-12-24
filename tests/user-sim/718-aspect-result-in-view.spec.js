// The aspect ratio tool on a phone: the size is the first thing under the tool's bar and stays there while the
// fields further down the page are filled in, so typing always shows its answer.
// Seen to fail: remove `order: -1` or `position: sticky` from the size row in aspect-ratio.css.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const box = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right } })

for (const [width, height] of [[390, 664], [390, 600], [320, 568]]) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true })

    test('the size leads, spans the screen and stays in view while typing', async ({ page }) => {
      watch(page, 'working out a height on a phone')
      await go(page, '/create/aspect-ratio')
      const row = page.locator('.rc-result-dims'), bar = page.locator('.tl-toolbar')
      await expect(row).toBeVisible()
      expect((await box(row)).top - (await box(bar)).bottom, 'flush under the tool bar').toBeLessThanOrEqual(16)

      const known = page.locator('.rc-known input').first()
      await known.scrollIntoViewIfNeeded()
      await known.focus()
      await known.fill('3840')
      await expect(row).toContainText('2160')
      await expect(row.locator('.rc-result-ratio')).toHaveText('16:9')
      const r = await box(row), b = await box(bar), f = await box(known)
      expect(Math.abs(r.top - b.bottom), 'pinned under the bar').toBeLessThanOrEqual(2)
      expect(r.left).toBeLessThanOrEqual(0.5)
      expect(r.right).toBeGreaterThanOrEqual(width - 0.5)
      expect(f.top, 'the field is not under the pinned size').toBeGreaterThanOrEqual(r.bottom)

      const before = f.top
      await known.fill('')
      await expect(page.locator('.rc-result-dims--empty')).toBeVisible()
      expect(Math.abs((await box(page.locator('.rc-result-dims'))).top - b.bottom), 'the row holds its place when a field is empty').toBeLessThanOrEqual(2)
      expect(Math.abs((await box(known)).top - before), 'the field does not jump').toBeLessThanOrEqual(2)
    })
  })
}

test.describe('1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test('the size stays under the shape', async ({ page }) => {
    watch(page, 'reading a size at a desk')
    await go(page, '/create/aspect-ratio')
    expect((await box(page.locator('.rc-result-dims'))).top).toBeGreaterThan((await box(page.locator('.arc-stage'))).bottom)
    await expect(page.locator('.rc-result-ratio')).toBeHidden()
  })
})
