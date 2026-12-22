// /create/tint: the "Yours" mark and the lightness under each step number stay at 12px or more and inside their cell,
// at 9, 11 and 13 steps in both themes.
//
// Seen to fail: with .tt-cell-l at --fs-micro (the short-window sizes: 11px).
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'

// Yellow gives the widest lightness figures at the light end.
const HEX = '#F97316'
const SIZES = [[320, 640], [390, 664], [768, 600], [768, 900], [901, 640], [960, 600], [1023, 600], [1023, 800], [1440, 900], [1440, 600]]

const measure = (page) => page.locator('.tt-cell').evaluateAll((cells) => cells.flatMap((cell) => {
  const box = cell.getBoundingClientRect()
  return [...cell.querySelectorAll('.tt-cell-l, .tt-cell-yours')].filter((el) => getComputedStyle(el).display !== 'none').map((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const text = range.getBoundingClientRect()
    const spill = Math.max(box.left - text.left, text.right - box.right, box.top - text.top, text.bottom - box.bottom)
    return { kind: el.classList.contains('tt-cell-l') ? 'lightness' : 'yours', text: el.textContent, px: parseFloat(getComputedStyle(el).fontSize), spill: Math.round(spill * 10) / 10 }
  })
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
        await expect(page.locator('.tt-cell')).toHaveCount(steps)
        // The short-window rule is what puts the lightness in the cells.
        const short = width >= 768 && height <= 640
        const at = `${width}x${height}`
        await expect.poll(async () => (await measure(page)).filter((l) => l.kind === 'yours').length, { message: at }).toBe(1)
        const labels = await measure(page)
        expect(labels.filter((l) => l.kind === 'lightness').length, at).toBe(short ? steps : 0)
        bad.push(...labels.filter((l) => l.px < 12 || l.spill > 0.5).map((l) => `${at} ${l.kind} ${l.text} ${l.px}px spill ${l.spill}`))
        if (process.env.TINT_SHOTS) await page.screenshot({ path: `${process.env.TINT_SHOTS}/${theme}-${steps}-${at}.png` })
      }
      expect(bad).toEqual([])
    })
  }
}
