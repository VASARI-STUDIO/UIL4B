// THE PRINT DOCUMENT OF EVERY KIT FILLS ITS PAGES, AT BOTH SIZES.
//
// Chrome shrinks a whole printed document when something on a page reaches past the sheet (Toolbook's oversized cropped marks did:
// every PDF page came out at about 68% in the top-left corner). Each kit's document is asked of the real route handler
// (api/_lib/exportDocument.js) for a customer's book, loaded with print media, and printed with page.pdf(). Checked:
//   - one printed page per .pg page, each of the sheet's size;
//   - the print scale is 1 CSS px = 0.75 pt (read from the PDF's content stream), so nothing shrank the document;
//   - the document is no wider than the sheet in print.
// Cases: nine colours, a logo, a very long name (40 letters, no spaces), and five colours with a short name.
//
// Seen to fail: remove `contain:size paint` from .pg in api/_lib/exportThemes/fonts/v2/08_v2_book/lib/doc.js (Toolbook's scale drops
// to about 0.51 and the scale check names it).
import pako from 'pako'
import { test, expect } from './base.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { serveExportDocument } from '../../api/_lib/exportDocument.js'

const KITS = [['45-uil4b', 'Toolbook'], ['38-foundry', 'Foundry'], ['42-fieldwork', 'Fieldwork'], ['43-daybook', 'Daybook']]
const SIZES = [['16x9', 960, 540], ['a4-portrait', 595.28, 841.89]]
const NINE = ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27', '#B4533C', '#5B6FA8', '#7A3E65', '#C9C2B0']
const LOGO = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#2F6F5E"/><circle cx="32" cy="32" r="14" fill="#F2C14E"/></svg>').toString('base64')}`
const CASES = [
  ['five colours', { colors: NINE.slice(0, 5), name: 'Tidewater' }],
  ['nine colours', { colors: NINE, name: 'Tidewater' }],
  ['a logo', { colors: NINE.slice(0, 5), name: 'Tidewater', logo: { src: LOGO } }],
  ['a 40-letter name', { colors: NINE.slice(0, 5), name: 'Abcdefghijklmnopqrstuvwxyzabcdefghijklmn' }],
]

async function documentFor(theme, size, c) {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = c.colors
  if (c.logo) design.logo = c.logo
  const reply = { status: 200, body: null }
  const res = { setHeader() {}, status: (s) => { reply.status = s; return res }, json: (b) => { reply.body = b; return res }, send: (b) => { reply.body = b; return res } }
  const deps = {
    verifyIdToken: async () => ({ uid: 'print-check', email_verified: true }),
    readUser: async () => ({ subscription: { status: 'active', interval: 'monthly', currentPeriodEnd: Date.now() + 864e6 } }),
    consume: async () => ({ allowed: true, remaining: 100, retryAfter: 0 }),
  }
  await serveExportDocument({ headers: { authorization: 'Bearer x' }, body: { theme, row: 'slides', format: 'pdf', page: size, design, projectName: c.name } }, res, deps)
  return reply
}

// CSS px per PDF point of the first page: the two scaling matrices of its content stream multiply to 0.75 when nothing shrank.
function printScale(pdf) {
  const text = pdf.toString('latin1')
  for (const m of text.matchAll(/stream\r?\n/g)) {
    const start = m.index + m[0].length
    let body
    try { body = Buffer.from(pako.inflate(pdf.subarray(start, text.indexOf('endstream', start)))).toString('latin1') } catch { continue }
    const one = body.match(/^(-?[\d.]+) 0 0 -?[\d.]+ 0 [\d.]+ cm[\s\S]*?\n(-?[\d.]+) 0 0 -?[\d.]+ 0 -?[\d.]+ cm/)
    if (one) return +one[1] * +one[2]
  }
  return null
}

for (const [theme, kit] of KITS) {
  for (const [size, wpt, hpt] of SIZES) {
    test(`${kit} at ${size}: every case prints at full size, one sheet per page`, async ({ page }) => {
      test.setTimeout(120_000)
      for (const [label, c] of CASES) {
        const r = await documentFor(theme, size, c)
        expect(r.status, `${kit} ${size} ${label}: the route answers`).toBe(200)
        await page.setViewportSize({ width: Math.round(wpt * 4 / 3), height: Math.round(hpt * 4 / 3) })
        await page.emulateMedia({ media: 'print' })
        await page.setContent(r.body.html, { waitUntil: 'load' })
        await page.evaluate(() => document.fonts.ready)
        const pages = await page.locator('.pg').count()
        expect(pages, `${kit} ${size} ${label}: the book has pages`).toBeGreaterThan(5)
        const wide = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth)
        expect(wide, `${kit} ${size} ${label}: the document is wider than its sheet by this many px`).toBeLessThanOrEqual(1)
        const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
        const printed = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length
        expect(printed, `${kit} ${size} ${label}: printed pages for ${pages} book pages`).toBe(pages)
        const scale = printScale(pdf)
        expect(scale, `${kit} ${size} ${label}: print scale (1 CSS px in pt)`).not.toBeNull()
        expect(scale, `${kit} ${size} ${label}: Chrome shrank the document to fit something wider than the sheet`).toBeGreaterThan(0.74)
        expect(scale).toBeLessThan(0.76)
      }
    })
  }
}
