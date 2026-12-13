// The Palette Builder Adjust bar reads as four controls, each one label, track and
// value, at every width:
//
//   1. Each value sits inside its own control's box, and the space between two
//      controls is at least three times the space between a track and its value,
//      so a value never reads as the next control's.
//   2. From 1920px the icon, the four controls and Reset stay together as one
//      centred group: no stretch of empty bar between the last control and Reset,
//      and the group's left and right margins match.
//   3. The bar never wraps or scrolls sideways: from 1040px the four controls share
//      one row, and each control's label, track and value share one line.
//
// Spacing is measured on the drawn text, so a short value right-aligned in a wide column, or a
// long label spilling out of a narrow one, both count.
//
// MUTATIONS (each seen red, then restored):
//   - palette-builder.css: put `.plb-adjust-fields { max-width: 1400px }` back
//     without centring the bar  -> 2 goes red at 1920 and 2560.
//   - palette-builder.css: set the fields gap back to 16px  -> 1 goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const BOARD = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B'
const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

async function at(browser, width, height = 1000) {
  const ctx = await browser.newContext(width < 700
    ? { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA }
    : { viewport: { width, height } })
  await ctx.addInitScript(() => {
    try { localStorage.setItem('vs-t', 'light') } catch { /* private mode */ }
    if (window.speechSynthesis) window.speechSynthesis.speak = () => {}
  })
  const page = await ctx.newPage()
  watch(page, `palette visitor at ${width}px`)
  await go(page, BOARD)
  await expect(page.locator('.plb-col')).toHaveCount(5)
  await expect(page.locator('.plb-adjust')).toBeVisible()
  return { ctx, page }
}

/** Boxes of the bar and of every visible control's label, track and value. */
const measure = (page) => page.evaluate(() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width } }
  // Where the text itself is drawn, not its column.
  const ink = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); return box(rg) }
  const foot = document.querySelector('.plb .plb-adjust')
  const cs = getComputedStyle(foot)
  const controls = [...foot.querySelectorAll('.plb-adjust-fields .tl-slider')]
    .filter((s) => s.getClientRects().length && getComputedStyle(s).display !== 'none')
    .map((s) => ({
      box: box(s),
      k: box(s.querySelector('.tl-slider-k')),
      t: box(s.querySelector('input[type="range"]')),
      v: box(s.querySelector('.tl-slider-v')),
      kInk: ink(s.querySelector('.tl-slider-k')),
      vInk: ink(s.querySelector('.tl-slider-v')),
    }))
  return {
    foot: box(foot),
    padL: parseFloat(cs.paddingLeft),
    padR: parseFloat(cs.paddingRight),
    overflow: foot.scrollWidth - foot.clientWidth,
    ico: box(foot.querySelector('.plb-adjust-cell--ico')),
    reset: box(foot.querySelector('.plb-adjust-cell--reset')),
    resetBtn: box(foot.querySelector('.plb-adjust-reset')),
    controls,
  }
})

for (const width of [390, 768, 1440, 1920, 2560]) {
  test(`at ${width}px each Adjust value belongs to its own control, and the bar never wraps`, async ({ browser }) => {
    const { ctx, page } = await at(browser, width)
    const m = await measure(page)
    expect(m.overflow, 'the bar scrolls sideways').toBeLessThanOrEqual(0)
    expect(m.controls.length).toBeGreaterThan(0)
    for (const c of m.controls) {
      // The value is inside its own control's box.
      expect(c.v.l).toBeGreaterThanOrEqual(c.box.l - 0.5)
      expect(c.v.r).toBeLessThanOrEqual(c.box.r + 0.5)
      // Track and value share a line (the label may sit above the track below 1040).
      expect(Math.abs((c.t.t + c.t.b) / 2 - (c.v.t + c.v.b) / 2)).toBeLessThan(6)
      // Side by side (from 720px), the value's digits sit right after their own track. Below
      // 720px one control shows at a time and its digits stay flush right (spec 57).
      if (width >= 720) {
        expect(c.vInk.l - c.t.r, 'value drawn away from its own track').toBeLessThanOrEqual(12)
        expect(c.vInk.l).toBeGreaterThanOrEqual(c.t.r)
      }
      if (width >= 1440) {
        // Label, track and value on one line: the label's text ends just before its track, never over it.
        expect(c.kInk.r, 'label runs into its track').toBeLessThanOrEqual(c.t.l)
        expect(c.t.l - c.kInk.r, 'label drawn away from its own track').toBeLessThanOrEqual(12)
      }
    }
    if (width >= 1440) {
      expect(m.controls.length, 'four controls in one row').toBe(4)
      const tops = m.controls.map((c) => Math.round(c.box.t))
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1)
    }
    for (let i = 0; i + 1 < m.controls.length; i++) {
      const a = m.controls[i]; const b = m.controls[i + 1]
      // Measured on the drawn text: from a track to its value's digits, and from those digits to
      // the next control's first mark (its label beside the track, or its track when the label is above).
      const inner = a.vInk.l - a.t.r
      const nextStart = Math.min(b.kInk.l, b.t.l)
      const between = nextStart - a.vInk.r
      expect(between, `space between control ${i + 1} and ${i + 2} (${between}px) is not clearly more than track-to-value (${inner}px)`)
        .toBeGreaterThanOrEqual(3 * inner)
    }
    await ctx.close()
  })
}

for (const width of [1920, 2560]) {
  test(`at ${width}px the Adjust controls and Reset stay together and centred`, async ({ browser }) => {
    const { ctx, page } = await at(browser, width)
    const m = await measure(page)
    const last = m.controls[m.controls.length - 1]
    // Reset (laid out even while idle) sits just after the last control, not far off on its own.
    expect(m.resetBtn.l - last.box.r, 'empty bar between the last control and Reset').toBeLessThanOrEqual(48)
    // The group's outer margins match, so it does not hug the left edge.
    const left = m.ico.l - m.foot.l
    const right = m.foot.r - m.resetBtn.r
    expect(Math.abs(left - right), `left margin ${left}px, right margin ${right}px`).toBeLessThanOrEqual(4)
    await ctx.close()
  })
}
