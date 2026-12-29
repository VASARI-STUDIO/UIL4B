import test from 'node:test'
import assert from 'node:assert/strict'
import { fitStops } from '../../src/utils/gradientPainted.js'
import { gradientSvg } from '../../src/utils/gradientExport.js'

const STOPS = [{ color: '#000000', position: 0 }, { color: '#ffffff', position: 100 }]
const at = (stops, percent) => {
  const n = stops.findIndex((s) => s.position >= percent)
  if (n <= 0) return parseInt(stops[0].color.slice(1, 3), 16)
  const a = stops[n - 1], b = stops[n]
  const [from, to] = [a, b].map((s) => parseInt(s.color.slice(1, 3), 16))
  return from + (to - from) * ((percent - a.position) / (b.position - a.position))
}

test('a strip that is already a straight blend needs no extra stops', () => {
  const found = fitStops(STOPS, (i) => { const v = ((i + 0.5) / 1000) * 255; return [v, v, v] })
  assert.deepEqual(found, [{ color: '#000000', position: 0 }, { color: '#FFFFFF', position: 100 }])
})

test('a curved strip is followed to within the tolerance, keeping the ends exact', () => {
  const curve = (i) => { const v = Math.round(((i + 0.5) / 1000) ** 2 * 255); return [v, v, v] }
  const found = fitStops(STOPS, curve)
  assert.equal(found[0].color, '#000000')
  assert.equal(found.at(-1).color, '#FFFFFF')
  assert.ok(found.length > 3 && found.length < 30, `${found.length} stops`)
  for (let i = 0; i < 1000; i++) assert.ok(Math.abs(at(found, (i + 0.5) / 10) - curve(i)[0]) <= 2.6, `pixel ${i}`)
  assert.deepEqual(found.map((s) => s.position), found.map((s) => s.position).sort((a, b) => a - b))
})

test('two stops at one position keep their hard edge', () => {
  const stops = [STOPS[0], { color: '#FF0000', position: 50 }, { color: '#0000FF', position: 50 }, STOPS[1]]
  const found = fitStops(stops, (i) => (i < 500 ? [(i + 0.5) / 500 * 255, 0, 0] : [(i - 499.5) / 500 * 255, (i - 499.5) / 500 * 255, 255]))
  assert.deepEqual(found.filter((s) => s.position === 50).map((s) => s.color), ['#FF0000', '#0000FF'])
})

test('the SVG uses the painted stops for a Perceived gradient only', () => {
  const painted = [{ color: '#111111', position: 0 }, { color: '#222222', position: 33.35 }, { color: '#333333', position: 100 }]
  assert.match(gradientSvg('Linear', 90, STOPS, 'oklch', undefined, painted), /offset="33\.35%" stop-color="#222222"/)
  assert.ok(!gradientSvg('Linear', 90, STOPS, 'srgb', undefined, painted).includes('#222222'))
})
