// DOTS SURVIVE FLAT ENDS. A pack draws a dot as a line of nearly no length and lets its round end
// paint it. With flat ends the dot keeps a round end; every other line takes the flat one.
//
// Pack markup here is copied from the packs (Lucide ISC, Tabler MIT).
//
// HOW TO SEE EACH FAIL (src/utils/iconBake.js):
//   drop the takeDots line from applyBake              -> every "keeps a round end" case, and the mixed paths
//   DOT_SHARE 0                                        -> the same, except the zero-length dot
//   DOT_SHARE 0.5                                      -> "a short ray is not a dot"
//   push `el` for a mixed path instead of splitting it -> "a path that mixes"
//   measure `w0` from the new width                    -> "the chosen width does not decide"
//   dotCap returns 'round' for square                  -> "square and round ends"
import test from 'node:test'
import assert from 'node:assert/strict'
import { applyBake, dotCap, measureBake } from '../../src/utils/iconBake.js'
import { markup, parseSvg } from './helpers/mini-svg.js'

const wrap = (body, attrs = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"') =>
  `<svg viewBox="0 0 24 24" ${attrs}>${body}</svg>`

function bake(text, { cap = 'butt', join = 'bevel', stroke = 2, size = 48, absStroke = false } = {}) {
  const svg = parseSvg(text)
  applyBake(svg, measureBake(svg, { size, stroke, absStroke, cap, join }), { cap, join })
  return svg
}
const lines = (svg) => svg.querySelectorAll('*').map((el) => [el.getAttribute('d'), el.getAttribute('stroke-linecap')])

const LUCIDE_INFO = wrap('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>')
const TABLER_ALERT = wrap('<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0m9-4v4m0 4h.01"/>')
const NO_DOTS = [
  wrap('<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'),
  wrap('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  wrap('<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" x2="21" y1="9" y2="9"/><polyline points="6 9 12 15 18 9"/>'),
]

test('a Lucide dot keeps a round end and the lines around it go flat', () => {
  assert.deepEqual(lines(bake(LUCIDE_INFO)), [[null, 'butt'], ['M12 16v-4', 'butt'], ['M12 8h.01', 'round']])
})

test('a path that mixes lines and a dot is split, and only the dot stays round', () => {
  const svg = bake(TABLER_ALERT)
  assert.deepEqual(lines(svg), [['M12 8v4', 'butt'], ['M12 16h.01', 'round'], ['M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0', 'round']])
})

test('a split keeps the attributes, the baked width and the order, and never repeats an id', () => {
  const svg = bake(wrap('<path id="a" opacity=".5" transform="translate(1 0)" d="M4 4h9m2 0h.01"/><path d="M2 20h20"/>'), { stroke: 4 })
  const [line, dot, after] = svg.children
  assert.equal(dot.getAttribute('d'), 'M15 4h.01')
  assert.equal(after.getAttribute('d'), 'M2 20h20')
  for (const name of ['opacity', 'transform', 'stroke-width', 'stroke-linejoin']) {
    assert.ok(line.getAttribute(name), name)
    assert.equal(dot.getAttribute(name), line.getAttribute(name), name)
  }
  assert.equal(line.getAttribute('id'), 'a')
  assert.equal(dot.getAttribute('id'), null)
})

test('every way of writing a dot keeps a round end', () => {
  for (const body of [
    '<path d="M12 17h.01"/>', '<path d="M12 17v.01"/>', '<path d="M12 17l.01 0"/>', '<path d="M12 17h0"/>', '<path d="M12 17z"/>',
    '<path d="M12 17 12.01 17"/>', '<path d="M8 12h.01M12 12h.01M16 12h.01"/>', '<path d="M12 17v.5"/>',
    '<line x1="12" x2="12.01" y1="17" y2="17"/>', '<polyline points="12 17 12.01 17"/>',
  ]) {
    const svg = bake(wrap(body))
    assert.equal(svg.children.length, 1, body)
    assert.equal(svg.children[0].getAttribute('stroke-linecap'), 'round', body)
  }
})

test('a short ray is not a dot, and neither is a ring that ends beside its start', () => {
  for (const d of ['M12 3v1', 'M5.6 5.6l.7.7']) {
    assert.deepEqual(lines(bake(wrap(`<path d="${d}"/>`))), [[d, 'butt']])
  }
  // A ring has no end to show, so it keeps a round one, which closes the hairline where it meets.
  assert.deepEqual(lines(bake(wrap('<path d="M12 2a10 10 0 1 0 .01 0"/>'))), [['M12 2a10 10 0 1 0 .01 0', 'round']])
})

test('relative moves, compact numbers and a line drawn on after a close are placed where they were', () => {
  assert.deepEqual(lines(bake(wrap('<path d="m1.5.5 2 2h.5zm9 9h.01l3 3m-1-1v.01"/>'))), [
    ['M1.5 0.5l2 2h.5zM10.5 9.5h.01l3 3', 'butt'], ['M12.51 11.5v.01', 'round'],
  ])
  assert.deepEqual(lines(bake(wrap('<path d="M2 2h4v4zh.01M9 9h9"/>'))), [['M2 2h4v4zM9 9h9', 'butt'], ['M2 2h.01', 'round']])
})

test('the chosen width does not decide what a dot is', () => {
  for (const stroke of [0.5, 8]) {
    for (const absStroke of [false, true]) {
      assert.deepEqual(lines(bake(wrap('<path d="M12 3v1"/><path d="M12 8h.01"/>'), { stroke, absStroke })), [['M12 3v1', 'butt'], ['M12 8h.01', 'round']])
    }
  }
})

test('square and round ends reach every line, dots included, and split off only a ring', () => {
  for (const cap of ['round', 'square']) {
    assert.equal(dotCap(cap), cap)
  }
  assert.deepEqual(lines(bake(TABLER_ALERT, { cap: 'round' })), [['M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0m9-4v4m0 4h.01', 'round']])
  assert.deepEqual(lines(bake(TABLER_ALERT, { cap: 'square' })), [['M12 8v4M12 16h.01', 'square'], ['M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0', 'round']])
})

test('a file with no dots changes only in the attributes the bake writes', () => {
  for (const text of NO_DOTS) {
    const expected = parseSvg(text)
    for (const el of [expected, ...expected.querySelectorAll('*')]) {
      el.setAttribute('stroke-width', '2')
      el.setAttribute('stroke-linecap', 'butt')
      el.setAttribute('stroke-linejoin', 'bevel')
    }
    assert.equal(markup(bake(text)), markup(expected))
  }
})

test('a filled shape and a path that does not parse are left whole', () => {
  const svg = bake(wrap('<path stroke="none" fill="currentColor" d="M4 4h9m2 0h.01"/><path d="M4 4h9m2 0h.01 nope"/>'))
  assert.equal(svg.children.length, 2)
  assert.equal(svg.children[0].getAttribute('stroke-linecap'), null)
  assert.equal(svg.children[1].getAttribute('d'), 'M4 4h9m2 0h.01 nope')
})
