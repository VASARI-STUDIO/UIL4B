// The drawn ratio uses the room its frame has, at its true proportions, and the numbers stay on the screen.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const [width, height] of [[1440, 900], [1920, 1080], [1100, 800], [1024, 768], [901, 700]]) {
  test(`the shape meets one side of its frame at ${width}x${height}`, async ({ page }) => {
    watch(page, 'someone judging a shape on a computer')
    await page.setViewportSize({ width, height })
    await go(page, '/create/aspect-ratio')
    const heights = new Set()
    for (const [name, ratio] of [['16:9', 16 / 9], ['1:1', 1], ['9:16', 9 / 16], ['21:9', 21 / 9]]) {
      await page.locator('.arc-ratio-card').filter({ hasText: new RegExp(`^${name}$`) }).click()
      const at = await page.evaluate(() => {
        const r = (q) => { const e = document.querySelector(q); return { w: e.offsetWidth, h: e.offsetHeight } }
        return { box: r('.rc-vis-box'), stage: r('.rc-vis-stage'), end: document.querySelector('.arc-stats').getBoundingClientRect().bottom }
      })
      heights.add(at.stage.h)
      expect(Math.max(at.box.w / at.stage.w, at.box.h / at.stage.h), `${name} fills its frame`).toBeGreaterThan(0.82)
      expect(at.box.w, `${name} stays inside`).toBeLessThanOrEqual(at.stage.w)
      expect(at.box.h, `${name} stays inside`).toBeLessThanOrEqual(at.stage.h)
      expect(Math.abs(at.box.w / at.box.h / ratio - 1), `${name} keeps its proportions`).toBeLessThan(0.02)
      expect(at.end, 'the numbers are on the first screen').toBeLessThanOrEqual(height)
    }
    // A new ratio moves nothing under the shape.
    expect(heights.size).toBe(1)
  })
}

test('after the window is resized, a new ratio grows from the size on screen', async ({ page }) => {
  watch(page, 'someone who resized the window')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/aspect-ratio')
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.waitForTimeout(300)
  const at = await page.evaluate(async () => {
    const frame = document.querySelector('.rc-vis-frame')
    const before = document.querySelector('.rc-vis-box').offsetWidth
    const first = new Promise((resolve) => {
      // The start size is set and cleared in one go, so it is read as it is written.
      const set = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, 'transform') || {}
      const style = frame.style
      Object.defineProperty(style, 'transform', { configurable: true, set(v) { const m = /scale\(([\d.]+)/.exec(v); if (m) resolve(Number(m[1])); set.set?.call(style, v) }, get() { return set.get?.call(style) } })
    })
    document.querySelectorAll('.arc-ratio-card')[5].click()
    const scale = await Promise.race([first, new Promise((r) => setTimeout(() => r(null), 2000))])
    return { before, start: scale && scale * document.querySelector('.rc-vis-box').offsetWidth }
  })
  expect(at.start, 'the shape moved to its new size').not.toBeNull()
  expect(Math.abs(at.start - at.before)).toBeLessThanOrEqual(2)
})
