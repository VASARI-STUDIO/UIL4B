// Every small picture beside a tool's name on /tools is drawn whole: nothing in it reaches the picture's edge.
// Seen to fail: draw a picture at a fixed pixel size, so the 56px row picture crops it.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const width of [320, 390, 768, 1440]) {
  test(`every tool's row picture is whole at ${width}`, async ({ page }) => {
    watch(page, 'scanning the tools by their pictures')
    await page.setViewportSize({ width, height: 800 })
    await go(page, '/tools')
    await expect(page.locator('.tm-thumb').first()).toBeVisible()
    const cut = await page.locator('.tm-row').evaluateAll((rows) => rows.flatMap((row) => {
      const box = row.querySelector('.tm-thumb').getBoundingClientRect()
      const name = row.querySelector('.tm-name').textContent
      const parts = [...row.querySelectorAll('.tm-thumb .spt-art *')].filter((el) => !['svg', 'g', 'defs'].includes(el.tagName) && !el.closest('defs') && el.getClientRects().length)
      if (!parts.length) return [`${name}: empty`]
      return parts.filter((el) => {
        const r = el.getBoundingClientRect()
        return r.left < box.left + 1 || r.right > box.right - 1 || r.top < box.top - 4 || r.bottom > box.bottom + 4
      }).map((el) => `${name}: ${el.tagName}.${el.getAttribute('class')}`)
    }))
    expect(cut, 'parts of a picture that reach its edge').toEqual([])
    expect(await page.locator('.tm-row').count()).toBeGreaterThan(10)
  })
}
