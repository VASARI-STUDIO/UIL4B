// Adjust all reads as four controls, each one name, track and value, at every width:
// a value sits with its own track, two controls never overlap, and nothing scrolls
// sideways. From 1024px the four share one row.
//
// MUTATION: palette-new.css, set the gap of `.pal-sliders` to 0 -> red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { everyColour, openAdjustAll } from './palette-helpers.js'

const BOARD = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B'
const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

const sliders = ['Hue', 'Saturation', 'Lightness', 'Temperature']

for (const width of [390, 768, 1024, 1440, 1920, 2560]) {
  test(`at ${width}px each value belongs to its own control, and nothing scrolls sideways`, async ({ browser }) => {
    const ctx = await browser.newContext(width < 700
      ? { viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA }
      : { viewport: { width, height: 1000 } })
    const page = await ctx.newPage()
    watch(page, `palette visitor at ${width}px`)
    await go(page, BOARD)
    await expect(page.locator('.pal-col')).toHaveCount(5)
    const panel = await openAdjustAll(page)
    // Two figures and a sign is the widest a value gets.
    for (const name of sliders) await everyColour(page, name).fill('-48')
    await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))))
    const boxes = await panel.locator('.pal-sl').evaluateAll((els) => els.map((el) => {
      const box = (n) => { const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom } }
      // The figures themselves: the button round them has padding, for the finger.
      const words = (n) => { const r = document.createRange(); r.selectNodeContents(n); return r }
      return { own: box(el), track: box(el.querySelector('input[type="range"]')), value: box(words(el.querySelector('.snapv-value'))) }
    }))
    expect(boxes).toHaveLength(4)
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth), 'the panel scrolls sideways').toBeLessThanOrEqual(0)
    for (const { own, track, value } of boxes) {
      expect(value.l).toBeGreaterThanOrEqual(own.l - 0.5)
      expect(value.r).toBeLessThanOrEqual(own.r + 0.5)
      expect(own.r).toBeLessThanOrEqual(width)
      expect(track.r - track.l, 'a track long enough to drag').toBeGreaterThanOrEqual(100)
    }
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        const apart = a.own.r <= b.own.l + 0.5 || b.own.r <= a.own.l + 0.5 || a.own.b <= b.own.t + 0.5 || b.own.b <= a.own.t + 0.5
        expect(apart, 'two controls overlap').toBe(true)
        if (Math.abs(a.own.t - b.own.t) < 2) expect(b.own.l - a.value.r, 'a value reads as the next control\'s').toBeGreaterThanOrEqual(12)
      }
    }
    if (width >= 1024) expect(new Set(boxes.map((b) => Math.round(b.own.t))).size, 'four controls in one row').toBe(1)
    await ctx.close()
  })
}
