// /create/tint: the words on every step of the scale (name, "Your colour", hex, lightness,
// ratios and grades) stay at 12px or more and inside their step, at 9, 11 and 13 steps in both themes.
//
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'

// Yellow gives the widest lightness figures at the light end.
const HEX = '#F97316'
const SIZES = [[320, 640], [390, 664], [768, 600], [768, 900], [901, 640], [960, 600], [1023, 600], [1023, 800], [1440, 900], [1440, 600]]

// The phone scrolls the scale, so a step is measured against itself, not the screen.
const measure = (page) => page.locator('.tn-scale .tn-c').evaluateAll((cells) => cells.flatMap((cell) => {
  const box = cell.getBoundingClientRect()
  const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
  const found = []
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const el = node.parentElement
    if (!node.textContent.trim() || el.closest('.sr-only') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const text = range.getBoundingClientRect()
    if (!text.width) continue
    // Up and down it is the line that has to fit: a font's own box can stand a pixel outside a tight line.
    const line = parseFloat(getComputedStyle(el).lineHeight)
    const slack = line ? Math.max(0, (range.getClientRects()[0].height - line) / 2) : 0
    const spill = Math.max(box.left - text.left, text.right - box.right, box.top - text.top - slack, text.bottom - slack - box.bottom)
    found.push({ step: cell.dataset.step, text: node.textContent.trim(), px: parseFloat(getComputedStyle(el).fontSize), spill: Math.round(spill * 10) / 10 })
  }
  return found
}))

for (const theme of ['light', 'dark']) {
  for (const steps of [9, 11, 13]) {
    test(`${steps} steps, ${theme}: the cell labels are at least 12px and fit`, async ({ page }) => {
      watch(page, `designer reading a ${steps}-step ramp in ${theme}`)
      await signIn(page, {})
      const scale = tintRampForHex(HEX, steps).map((s) => s.hex)
      const design = { ...DEFAULT_DESIGN, palette: { base: HEX, harmony: 'auto', colors: [HEX] }, tints: { scale, from: HEX, curve: 0 } }
      await page.addInitScript(([d, t]) => {
        localStorage.setItem('vs-current-design', d)
        localStorage.setItem('vs-t', t)
      }, [JSON.stringify(design), theme])
      await page.setViewportSize({ width: 1440, height: 900 })
      await go(page, '/create/tint')
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      const bad = []
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height })
        await expect(page.locator('.tn-scale .tn-c')).toHaveCount(steps)
        const at = `${width}x${height}`
        await expect.poll(async () => (await measure(page)).filter((t) => t.text === 'Your colour').length, { message: at }).toBeGreaterThan(0)
        const labels = await measure(page)
        // Every step says its own name: a scan that found nothing would pass for the wrong reason.
        expect(new Set(labels.map((t) => t.step)).size, at).toBe(steps)
        bad.push(...labels.filter((t) => t.px < 12 || t.spill > 0.5).map((t) => `${at} step ${t.step} "${t.text}" ${t.px}px spill ${t.spill}`))
        if (process.env.TINT_SHOTS) await page.screenshot({ path: `${process.env.TINT_SHOTS}/${theme}-${steps}-${at}.png` })
      }
      expect(bad).toEqual([])
    })
  }
}
