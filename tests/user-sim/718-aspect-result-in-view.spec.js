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
      await expect(row.getByRole('textbox', { name: 'Type height' })).toHaveValue('2160')
      await expect(row.locator('.rc-result-ratio')).toHaveText('16:9')
      const r = await box(row), b = await box(bar), f = await box(known)
      expect(Math.abs(r.top - b.bottom), 'pinned under the bar').toBeLessThanOrEqual(2)
      expect(r.left).toBeLessThanOrEqual(0.5)
      expect(r.right).toBeGreaterThanOrEqual(width - 0.5)
      expect(f.top, 'the field is not under the pinned size').toBeGreaterThanOrEqual(r.bottom)

      const before = f.top
      await known.fill('')
      await expect(page.locator('.rc-result-dims--empty')).toBeVisible()
      // Seen to fail: put the dashes back in this row in RatioCalculator.jsx.
      await expect(page.locator('.rc-result-dims--empty')).toHaveText('Enter a size greater than 0 px.')
      expect(Math.abs((await box(page.locator('.rc-result-dims'))).top - b.bottom), 'the row holds its place when a field is empty').toBeLessThanOrEqual(2)
      expect(Math.abs((await box(known)).top - before), 'the field does not jump').toBeLessThanOrEqual(2)
      await known.fill('1920')

      // Emptying a ratio field keeps the presets above it, so it stays where it was and clear of the pinned row.
      const ratio = page.getByRole('spinbutton', { name: 'Ratio width' })
      await ratio.focus()
      const at = (await box(ratio)).top
      await ratio.fill('')
      await expect(page.locator('.rc-result-dims--empty')).toBeVisible()
      expect(Math.abs((await box(ratio)).top - at), 'the ratio field does not jump').toBeLessThanOrEqual(2)

      // The widest answer still fits its row.
      await ratio.fill('99999')
      await page.getByRole('spinbutton', { name: 'Ratio height' }).fill('99998')
      await known.fill('99999')
      const fits = await page.locator('.rc-result-dims').evaluate((el) => {
        const label = el.querySelector('.rc-result-ratio')
        return { row: el.scrollWidth - el.clientWidth, label: label.scrollWidth - label.clientWidth, text: label.textContent }
      })
      expect(fits.row, 'the row overflows').toBeLessThanOrEqual(0)
      expect(fits.label, `"${fits.text}" is cut`).toBeLessThanOrEqual(0)
    })
  })
}

// Seen to fail: drop `position: sticky` from .arc-main in aspect-ratio.css.
test.describe('1440, further down the controls', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test('the shape and the size stay in view, and a new ratio moves nothing below the shape', async ({ page }) => {
    watch(page, 'setting the pixel density at a desk')
    await go(page, '/create/aspect-ratio')
    const top = (sel) => page.locator(sel).first().evaluate((el) => Math.round(el.getBoundingClientRect().top))
    const size = await top('.rc-result-dims')
    await page.getByRole('button', { name: '1:1', exact: true }).click()
    expect(await top('.rc-result-dims')).toBe(size)
    await page.evaluate(() => window.scrollTo({ top: 9999, behavior: 'instant' }))
    await expect(page.locator('.rc-vis-box')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.arc-stats')).toBeInViewport({ ratio: 1 })
    expect(await top('.arc-stage')).toBeGreaterThanOrEqual(await page.locator('.tl-toolbar').evaluate((el) => Math.round(el.getBoundingClientRect().bottom)))
  })
})

test.describe('1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test('the size stays under the shape', async ({ page }) => {
    watch(page, 'reading a size at a desk')
    await go(page, '/create/aspect-ratio')
    expect((await box(page.locator('.rc-result-dims'))).top).toBeGreaterThan((await box(page.locator('.arc-stage'))).bottom)
    await expect(page.locator('.rc-result-ratio')).toBeHidden()
  })
})
