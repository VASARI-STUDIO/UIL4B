// The small button (`.btn-s`) sets its label at 12px or more at every width,
// and the larger label still fits: one line, inside the button, and the row the
// button sits in does not scroll sideways.
//
// Routes are the ones that show small buttons without any interaction first:
// the component sheet, the Palette Builder, the two galleries and Admin.
//
// MUTATION (each turns this file red):
//   global.css `.btn-s{...font-size:11.5px...}`           -> "label is at least 12px" at 768 and 1440
//   global.css phone `.btn-s{...font-size:11px...}`        -> the same at 390
//   global.css `.btn-s{...white-space:normal...}` with a narrow max-width -> "label sits on one line"
//
// UIL4B_MEASURE=<file> writes every measurement to that file and skips the
// asserts, so a build without the change can be measured the same way.
import fs from 'node:fs'
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'

const WIDTHS = [390, 768, 1440]
const ROUTES = [
  { path: '/dev/components' },
  { path: '/create/palette' },
  { path: '/discover/gradients' },
  { path: '/discover/palettes' },
  { path: '/admin', admin: true },
]
const MEASURE = process.env.UIL4B_MEASURE || ''

/** Every visible small button on the page, with its label and row metrics. */
function measure() {
  const rowOf = (el) => {
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const d = getComputedStyle(n).display
      if (d.includes('flex') || d.includes('grid')) return n
    }
    return el.parentElement
  }
  return [...document.querySelectorAll('.btn-s')].flatMap((el) => {
    const box = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    if (!box.width || !box.height || cs.visibility === 'hidden' || cs.display === 'none') return []
    const range = document.createRange()
    range.selectNodeContents(el)
    const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)))
    const row = rowOf(el)
    return [{
      label: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40),
      size: parseFloat(cs.fontSize),
      lines: tops.size,
      clipped: el.scrollWidth > el.clientWidth + 1,
      width: Math.round(box.width),
      rowWidth: Math.round(row.clientWidth),
      rowScrolls: row.scrollWidth > row.clientWidth + 1 && getComputedStyle(row).overflowX !== 'visible',
      rowHeight: Math.round(row.getBoundingClientRect().height),
    }]
  })
}

const out = []
test.afterAll(() => { if (MEASURE) fs.writeFileSync(MEASURE, JSON.stringify(out, null, 1)) })

for (const width of WIDTHS) {
  for (const route of ROUTES) {
    test(`${route.path} at ${width}: every small button label is at least 12px, on one line, and its row fits`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 900 })
      if (route.admin) await signIn(page, { admin: true })
      await go(page, route.path)
      await page.waitForLoadState('networkidle').catch(() => {})
      await page.evaluate(() => document.fonts.ready)
      const rows = await page.evaluate(measure)
      out.push(...rows.map((r) => ({ route: route.path, vw: width, ...r })))
      if (MEASURE) return
      for (const r of rows) {
        expect(r.size, `"${r.label}": label is at least 12px`).toBeGreaterThanOrEqual(12)
        expect(r.lines, `"${r.label}": label sits on one line`).toBeLessThanOrEqual(1)
        expect(r.clipped, `"${r.label}": label fits inside the button`).toBe(false)
        expect(r.rowScrolls, `"${r.label}": its row does not scroll sideways`).toBe(false)
      }
    })
  }
}
