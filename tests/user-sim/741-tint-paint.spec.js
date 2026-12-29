// The style snapshot skips colour, background, font, top border colour and shadow on every element
// under an inline custom property, because most of them follow the chosen colour. On Tint that is the
// whole scale. This file holds what the snapshot cannot: the values that never follow the colour, and
// that each step is painted the hex it names in the ink the app picks for it.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { textColorForBg } from '../../src/utils/colors.js'

const CLEAR = 'rgba(0, 0, 0, 0)'
const SANS = /^Switzer/
const MONO = /^"Geist Mono"/
const COLOURS = ['#2A60E8', '#FFE600', '#3B0A0A']
// [selector, font, background that never follows the colour]
const BOTH = [
  ['.tn-c', SANS], ['.tn-step', SANS, CLEAR], ['.tn-mine', SANS, CLEAR], ['.tn-pickstep', SANS, CLEAR], ['.tn-pickwrap', SANS, CLEAR],
  ['.tn-r1', SANS, CLEAR], ['.tn-entry', SANS, CLEAR], ['.tn-hexrow', SANS, CLEAR], ['.tn-ib', SANS, CLEAR], ['.tn-hit', SANS, CLEAR], ['.tn-scale', SANS, CLEAR],
]
const FIXED = {
  390: [...BOTH, ['.tn-half', SANS, CLEAR], ['.tn-r2', SANS, CLEAR], ['.tn-hexp', MONO, CLEAR]],
  1440: [...BOTH, ['.cpk-wrap', SANS, CLEAR], ['.cpk-trigger', SANS, CLEAR], ['.tn-crs', SANS, CLEAR], ['.tn-use', SANS, CLEAR], ['.tn-who', SANS, CLEAR],
    ['.tn-lo', SANS, CLEAR], ['.tn-graph', SANS, CLEAR], ['.tn-track', SANS, CLEAR], ['.tn-lv', SANS, CLEAR], ['.tn-lvw', SANS, CLEAR], ['.tn-here', SANS, CLEAR],
    ['.tn-curve', SANS, CLEAR], ['.tn-dot', SANS, CLEAR], ['.tn-hex', MONO, CLEAR]],
}
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test(`${width}: the scale's fixed paint holds for every colour, and each step is its own hex`, async ({ page }) => {
    watch(page, `designer trying colours at ${width}px`)
    await page.setViewportSize({ width, height })
    await go(page, '/create/tint')
    for (const hex of COLOURS) {
      await page.locator('#tn-hex').fill(hex)
      await expect(page.locator('.tn-yours')).toHaveCSS('background-color', rgb(hex))
      for (const [selector, font, background] of FIXED[width]) {
        const found = await page.locator(selector).evaluateAll((all) => all.filter((el) => el.getClientRects().length).map((el) => {
          const cs = getComputedStyle(el)
          return [cs.fontFamily, cs.boxShadow, cs.backgroundColor]
        }))
        expect(found.length, `${selector} is on the page`).toBeGreaterThan(0)
        for (const [family, shadow, back] of found) {
          expect(family, `${selector} font`).toMatch(font)
          expect(shadow, `${selector} shadow`).toBe('none')
          if (background) expect(back, `${selector} background`).toBe(background)
        }
      }
      const steps = await page.locator('.tn-c').evaluateAll((all) => all.map((el) => {
        const cs = getComputedStyle(el)
        const said = el.querySelector('.tn-hit')?.getAttribute('aria-label') || el.querySelector('#tn-hex').value
        return { hex: said.match(/#[0-9A-F]{6}/i)[0], back: cs.backgroundColor, ink: cs.color, name: getComputedStyle(el.querySelector('.tn-step, .tn-pickstep')).color }
      }))
      expect(steps).toHaveLength(11)
      for (const step of steps) {
        expect(step.back, step.hex).toBe(rgb(step.hex))
        expect(step.ink, step.hex).toBe(rgb(textColorForBg(step.hex)))
        expect(step.name, step.hex).toBe(step.ink)
      }
    }
    if (width === 1440) {
      // The slider's edge is what shows its ends, whatever colour it runs through.
      for (const track of await page.locator('.tn-trk').all()) await expect(track).toHaveCSS('box-shadow', /inset$/)
    }
  })
}
