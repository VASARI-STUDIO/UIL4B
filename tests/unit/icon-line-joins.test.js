// LINES THAT MEET HAVE A REAL CORNER. Packs draw an arrow as a shaft and two strokes that only touch
// at the tip. Round ends hide that; a flat end used to leave a bite out of the point.
//
// Pack markup here is copied from the packs (Lucide ISC, Tabler MIT, IconPark Apache 2.0).
//
// HOW TO SEE EACH FAIL (src/utils/iconJoins.js, src/utils/iconBake.js):
//   bakeStroke skips joinStrokes                 -> the arrow, the plane and the doubled line
//   joinLines keeps a line drawn twice           -> "a line drawn twice"
//   joinLines keeps a move with nothing after it -> "an empty move"
//   applyBake drops takeLoops                    -> "a small ring"
//   MITER_LIMIT 2                                -> "a sharp point"
//   measureBake ignores `points`                 -> "a sharp point" (the frame)
//   bakeStroke joins at round and round          -> "round ends with round corners"
import test from 'node:test'
import assert from 'node:assert/strict'
import { MITER_LIMIT, bakeStroke } from '../../src/utils/iconBake.js'
import { parseLines } from '../../src/utils/iconJoins.js'
import { markup, parseSvg } from './helpers/mini-svg.js'

const wrap = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
function bake(body, { cap = 'butt', join = 'miter', stroke = 2 } = {}) {
  const svg = parseSvg(wrap(body))
  bakeStroke(svg, { size: 48, stroke, cap, join })
  return svg
}
const paths = (svg) => svg.querySelectorAll('*').map((el) => el.getAttribute('d'))
// Every corner of a drawing: points where one line carries on into the next.
const corners = (svg) => paths(svg).flatMap((d) => parseLines(d).flatMap((s) => s.segs.slice(1).map((seg) => seg.a.join(' '))))
const frame = (svg) => svg.getAttribute('viewBox').split(' ').map(Number)

const TABLER_ARROW = '<path d="M5 12h14m-6 6l6-6m-6-6l6 6"/>'

test('an arrow drawn as three strokes gets one point, and its shaft stops on it', () => {
  assert.deepEqual(paths(bake(TABLER_ARROW)), ['M5 12L19 12M13 18L19 12L13 6'])
  assert.deepEqual(corners(bake(TABLER_ARROW)), ['19 12'])
})

test('with square ends the shaft turns back on the point, so it never passes it', () => {
  const [d] = paths(bake(TABLER_ARROW, { cap: 'square' }))
  assert.equal(d, 'M5 12L19 12L18.99 12M13 18L19 12L13 6')
})

test('lines in separate paths meet too, and shapes that touch nothing are left as drawn', () => {
  assert.deepEqual(paths(bake('<path d="M4 4h8"/><path d="M12 4v8"/><path d="M2 20h20"/>')), ['M4 4L12 4L12 12', 'M2 20L22 20'])
  assert.deepEqual(paths(bake('<path d="M4 6h16"/><path d="M4 12h16"/>')), ['M4 6h16', 'M4 12h16'])
})

test('a line drawn twice is one line, and its ends stay free', () => {
  assert.deepEqual(paths(bake('<path d="M12 7h10m-10 0h10"/>', { cap: 'square' })), ['M12 7L22 7'])
  assert.deepEqual(paths(bake('<path d="M12 7h10M22 7h-10"/>')), ['M12 7L22 7'])
})

test('an empty move draws nothing and never becomes a dot', () => {
  const svg = bake('<path d="M4 4h8m0 0v8m10-6"/>')
  assert.deepEqual(paths(svg), ['M4 4L12 4L12 12'])
})

test('a small ring keeps a round end, so its middle stays filled as the pack drew it', () => {
  const ring = bake('<path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0"/>').querySelectorAll('*')[0]
  assert.equal(ring.getAttribute('stroke-linecap'), 'round')
})

test('a small ring another line stops on keeps its filled middle with bevel corners', () => {
  const ring = 'M12 10a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0-3V4' // two halves, as Heroicons draws it
  const d = paths(bake(`<path d="${ring}"/>`, { cap: 'round', join: 'bevel' })).find((p) => p.includes('A'))
  assert.ok(d && !/z/i.test(d), `${d} is closed, so nothing fills its middle`)
})

test('a sharp point under 60 degrees is drawn whole and has room for it', () => {
  assert.equal(MITER_LIMIT, 4)
  // A 53 degree point at the top edge of the box.
  const svg = bake('<path d="M7 11L12 1L17 11"/>', { stroke: 4 })
  assert.equal(svg.querySelectorAll('*')[0].getAttribute('stroke-miterlimit'), '4')
  const reach = 2 / Math.sin(Math.atan(0.5))
  assert.ok(frame(svg)[1] <= 1 - reach + 1e-3, `${frame(svg)[1]} leaves no room for ${1 - reach}`)
})

test('a point longer than the line that makes it is cut off, and leaves the longer points alone', () => {
  const limit = (d) => bake(`<path d="${d}"/>`).querySelectorAll('*')[0].getAttribute('stroke-miterlimit')
  assert.equal(limit('M5 12H3L12 3L21 12H19'), '2') // the eaves of a house: a 2-unit line folded under the roof
  assert.equal(limit('M9 12H3L12 3L21 12H15'), '4')
})

test('with bevel corners a round-ended line stops on the corner, so it does not fill the bevel in', () => {
  const [d] = paths(bake(TABLER_ARROW, { cap: 'round', join: 'bevel' }))
  assert.match(d, /^M5 12L19 12L18\.99 12/)
})

test('round ends with round corners keep the pack\'s own paths', () => {
  assert.deepEqual(paths(bake(TABLER_ARROW, { cap: 'round', join: 'round' })), ['M5 12h14m-6 6l6-6m-6-6l6 6'])
})

test('a filled shape, a dashed line and a moved line are never rewritten', () => {
  for (const body of ['<path fill="currentColor" d="M4 4h8m0 0v8"/>', '<path stroke-dasharray="2 2" d="M4 4h8m0 0v8"/>', '<path transform="translate(1 0)" d="M4 4h8m0 0v8"/>']) {
    assert.match(markup(bake(body)), /d="M4 4h8m0 0v8"/, body)
  }
})
