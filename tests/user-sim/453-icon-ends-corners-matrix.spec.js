// ICON EDITOR ENDS AND CORNERS: EVERY LINE END x CORNER x PACK SHAPE x EXPORT FORMAT.
//
// The customiser bakes its edits into one SVG string (serializeCustomizedSvg), and every output reads
// that string: Copy SVG, the code block, the SVG file, the PNG (drawn at 1x, 2x or 4x) and Save to
// project. This spec runs the whole matrix through the bake (the window.__iconBake test seam) and checks
// each cell three ways:
//
//   1. Nothing is clipped. The baked file is drawn at the size it ships at, once as it is and once in a
//      frame wider than its own; any ink in the extra margin means the file's frame cut the stroke.
//      Run for the SVG at its own size and for the PNG sizes (the 2x and 4x draws).
//   2. Every stroked shape carries the chosen end and corner, a mitre carries the file's miter limit, and
//      a shape that draws no stroke (a fill-only dot, a `stroke="none"` bounding path) gets none.
//   3. A filled glyph, which has no stroke to edit, comes out unchanged by the end and corner values.
//
// The pack shapes are written the way each pack ships its markup (where the stroke is set, what a child
// repeats), because that is what decides whether an edit reaches a shape.
//
// The editor's "code" format is the same string as Copy SVG, so one check covers both. The Copy SVG,
// the code block and the saved file are one string; the last test checks the code block
// and the clipboard agree for three mixes of ends and corners.
//
// HOW TO SEE EACH FAIL (src/):
//   iconBake.js strokeReach returns w / 2                         -> 1 (square ends and mitres reach out of the frame)
//   iconBake.js MITER_LIMIT raised without growing the frame      -> 1 (spikes past the frame), 2 (limit string)
//   iconBake.js measureBake treats every element as stroked       -> 2 (the dot and the bounding path gain a stroke)
//   iconBake.js applyBake skips the stroke-linejoin write         -> 2
//   IconLibrary.jsx serializeCustomizedSvg skips applyBake        -> 1, 2
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { chooseIconPack, go, signIn, watch } from './helpers.js'
import { FIXTURE_DIR, ICONIFY_HOSTS, ICONIFY_STUB_HEADER, isLiveIconify } from './iconify-stub.js'

test.skip(isLiveIconify(), 'the artwork is served from the fixture so the shapes are known')

const SAMPLES = path.join(FIXTURE_DIR, 'samples')
const sample = (name) => fs.readFileSync(path.join(SAMPLES, `${name}.svg`), 'utf8')
const CORS = { 'access-control-allow-origin': '*', [ICONIFY_STUB_HEADER]: '1' }
const NS = 'xmlns="http://www.w3.org/2000/svg"'

// A sharp wedge that reaches the edge of the grid: the worst case for a mitre.
const WEDGE = 'M2 3 22 12 2 21z'

// One icon per way a pack ships its markup. `stroke: false` is a filled glyph.
const PACKS = [
  { pack: 'lucide', stroke: true, svg: `<svg ${NS} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${WEDGE}"/><path d="M2 12h20"/></svg>` },
  { pack: 'tabler', stroke: true, svg: `<svg ${NS} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="${WEDGE}"/><path d="M12 2v20"/></svg>` },
  { pack: 'iconoir', stroke: true, svg: `<svg ${NS} width="24" height="24" viewBox="0 0 24 24" stroke-width="1.5" fill="none" color="currentColor"><path d="${WEDGE}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 12h20" stroke="currentColor" stroke-linecap="round"/></svg>` },
  { pack: 'heroicons', stroke: true, svg: `<svg ${NS} viewBox="0 0 24 24" fill="none" stroke-width="1.5" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="${WEDGE}"/></svg>` },
  { pack: 'mixed fill and stroke', stroke: true, svg: sample('mixed-tri-24') },
  { pack: 'literal colour child', stroke: true, svg: sample('stroke-literal-child-24') },
  { pack: 'big grid (256)', stroke: true, svg: sample('stroke-line-256') },
  { pack: 'filled (ph)', stroke: false, svg: sample('fill-disc-256') },
]

const CAPS = ['round', 'square', 'butt']
const JOINS = ['round', 'miter', 'bevel']
// 1x, 2x and 4x of the 24px icon, as the PNG formats draw it.
const SIZES = [24, 48, 96]

async function open(page) {
  watch(page, 'a designer taking every line end and corner away in every format')
  await page.setViewportSize({ width: 1440, height: 900 })
  const body = sample('mixed-tri-24')
  await page.route((u) => ICONIFY_HOSTS.includes(u.hostname) && /^\/[^/]+\/[^/]+\.svg$/.test(u.pathname), async (route) => {
    await route.fulfill({ status: 200, contentType: 'image/svg+xml; charset=utf-8', headers: CORS, body })
      .catch(() => { /* page closed mid-flight */ })
  })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await expect.poll(() => page.evaluate(() => typeof window.__iconBake), { timeout: 20_000 }).toBe('function')
}

// Runs in the page. Returns one row per cell with what the checks measured.
async function runMatrix({ packs, caps, joins, sizes, strokes, modes }) {
  const MARGIN = 8 // units of extra frame the clip probe draws
  const drawn = (svgText, w, h) => new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = w; c.height = h
      const g = c.getContext('2d', { willReadFrequently: true })
      g.drawImage(img, 0, 0, w, h)
      resolve(g.getImageData(0, 0, w, h))
    }
    img.onerror = () => reject(new Error('does not decode'))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`
  })
  // Ink pixels that sit outside the file's own frame, found by drawing the same file in a wider one.
  const inkOutside = async (svgText) => {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml')
    const el = doc.documentElement
    const [x, y, w, h] = el.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number)
    const px = Number(el.getAttribute('width'))
    const k = px / Math.max(w, h)
    const outer = Math.ceil(px + 2 * MARGIN * k)
    el.setAttribute('viewBox', `${x - MARGIN} ${y - MARGIN} ${w + 2 * MARGIN} ${h + 2 * MARGIN}`)
    el.setAttribute('width', String(outer))
    el.setAttribute('height', String(outer))
    const img = await drawn(el.outerHTML, outer, outer)
    // Only pixels wholly outside the file's frame count. The canvas is at least as wide as the margin
    // needs, so the first floor(MARGIN * k) pixels of every side lie outside the file; the pixel the
    // frame edge crosses is left out, so a stroke that fits with less than a pixel to spare is not
    // reported as clipped (a 1 unit gap is under a pixel on a 24px file with a wide frame).
    const lo = Math.floor(MARGIN * k)
    const hi = outer - lo
    let n = 0
    for (let j = 0; j < outer; j += 1) {
      for (let i = 0; i < outer; i += 1) {
        if (i >= lo && i < hi && j >= lo && j < hi) continue
        if (img.data[(j * outer + i) * 4 + 3] > 24) n += 1
      }
    }
    return n
  }
  const own = (e, name) => e.getAttribute(name)
  const rows = []
  for (const p of packs) {
    for (const stroke of p.stroke ? strokes : [null]) {
      for (const absStroke of p.stroke ? modes : [false]) {
        for (const cap of caps) {
          for (const join of joins) {
            const cell = { pack: p.pack, stroke, absStroke, cap, join, clipped: {}, attrs: [] }
            for (const size of sizes) {
              const out = window.__iconBake(p.svg, p.stroke
                ? { size, color: '#111111', stroke, isStroke: true, absStroke, cap, join, rotate: 0, flipH: false, flipV: false }
                : { size, color: '#111111', isStroke: false, cap, join, rotate: 0, flipH: false, flipV: false })
              cell.clipped[size] = await inkOutside(out)
              if (size !== sizes[0]) continue
              // The attribute checks read the smallest file.
              const root = new DOMParser().parseFromString(out, 'image/svg+xml').documentElement
              for (const s of root.querySelectorAll('path,circle,ellipse,rect,line,polyline,polygon')) {
                const ownStroke = own(s, 'stroke')
                const rootStroke = own(root, 'stroke')
                const stroked = ownStroke !== null ? ownStroke !== 'none' : (rootStroke !== null && rootStroke !== 'none')
                cell.attrs.push({
                  stroked,
                  cap: own(s, 'stroke-linecap'),
                  join: own(s, 'stroke-linejoin'),
                  limit: own(s, 'stroke-miterlimit'),
                  width: own(s, 'stroke-width'),
                  hasOwnStroke: ownStroke !== null,
                })
              }
            }
            rows.push(cell)
          }
        }
      }
    }
  }
  return rows
}

test('every end x corner x pack shape x stroke weight x mode x PNG scale draws inside its file', async ({ page }) => {
  test.setTimeout(240_000)
  await open(page)
  const rows = await page.evaluate(runMatrix, { packs: PACKS, caps: CAPS, joins: JOINS, sizes: SIZES, strokes: [0.5, 2, 8], modes: [false, true] })
  // 7 stroke shapes x 3 weights x 2 modes x 9 pairs + 1 filled glyph x 9 pairs.
  expect(rows).toHaveLength(7 * 3 * 2 * 9 + 9)

  const clipped = []
  for (const r of rows) {
    for (const [size, ink] of Object.entries(r.clipped)) {
      if (ink > 0) clipped.push(`${r.pack} ${r.stroke}px ${r.absStroke ? 'fixed' : 'relative'} ${r.cap}/${r.join} @${size}: ${ink}px of ink outside the file`)
    }
  }
  expect(clipped, 'cells whose stroke is cut by the file edge').toEqual([])

  const wrong = []
  for (const r of rows) {
    const label = `${r.pack} ${r.stroke ?? 'filled'} ${r.cap}/${r.join}`
    if (r.stroke === null) {
      // A filled glyph: the end and corner values must not reach it at all.
      for (const a of r.attrs) {
        if (a.cap || a.join || a.limit || a.width) wrong.push(`${label}: a filled shape gained a stroke attribute`)
      }
      continue
    }
    const drawn = r.attrs.filter((a) => a.stroked)
    if (!drawn.length) wrong.push(`${label}: no shape is stroked`)
    for (const a of r.attrs) {
      if (a.stroked) {
        if (a.cap !== r.cap) wrong.push(`${label}: a stroked shape has end ${a.cap}`)
        if (a.join !== r.join) wrong.push(`${label}: a stroked shape has corner ${a.join}`)
        if ((a.limit === '4') !== (r.join === 'miter')) wrong.push(`${label}: miter limit ${a.limit} for a ${r.join} corner`)
        if (!(Number(a.width) > 0)) wrong.push(`${label}: a stroked shape has width ${a.width}`)
      } else if (a.cap || a.join || a.limit || a.width) {
        wrong.push(`${label}: a shape that draws no stroke gained a stroke attribute`)
      }
    }
  }
  expect(wrong, 'cells whose attributes are wrong').toEqual([])
})

test('the code block, Copy SVG and the file agree for each mix of ends and corners', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  await open(page)
  await chooseIconPack(page, 'lucide')
  await expect(page.locator('.ig .ic:not(.ig-skel)').first()).toBeVisible({ timeout: 20_000 })
  await page.locator('.ig .ic:not(.ig-skel)').first().click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ied-pri.ied-pr')).toBeEnabled({ timeout: 20_000 })
  const disc = page.locator('#ied-sec-code .ied-disc')
  if ((await disc.getAttribute('aria-expanded')) !== 'true') await disc.click()
  // A row that would change nothing on this icon has no choices, so only the rows on show are pressed.
  const press = async (row, name) => {
    const choice = page.getByRole('radiogroup', { name: row }).getByRole('radio', { name: new RegExp(`^${name}`) })
    if (await choice.count() === 0) return false
    await choice.click()
    return true
  }
  await expect(page.locator('.ied-ln-b').first()).toBeVisible({ timeout: 20_000 })
  for (const [name, end, corner, cap, join] of [['round', 'Round', 'Round', 'round', 'round'], ['square and sharp', 'Square', 'Sharp', 'square', 'miter'], ['flat and bevel', 'Flat', 'Bevel', 'butt', 'bevel']]) {
    const [hasEnds, hasCorners] = [await press('Ends', end), await press('Corners', corner)]
    expect(hasEnds || hasCorners, 'the icon has a line row to press').toBe(true)
    await page.locator('.ied-pri.ied-pr').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText()), { timeout: 10_000 }).toMatch(/^<svg/)
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    const shown = (await page.locator('#ied-code code').innerText()).replace(/\s+/g, ' ').trim()
    expect(shown, `${name}: the code block is the copied file`).toBe(copied.replace(/\s+/g, ' ').trim())
    if (hasEnds) expect(copied).toContain(`stroke-linecap="${cap}"`)
    if (hasCorners) expect(copied).toContain(`stroke-linejoin="${join}"`)
  }
})
