// The use-first export builders: the CSS lines, the custom property, the Tailwind
// forms, the SVG and the radial radii, all read from a gradient state.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  stateCss, stateCssVariable, tailwindV3, tailwindV4, stateSvg, radialRadii, gradientSlug,
  gradientImage, grainLayer, GRAIN_DISPLAY, effectiveState,
} from '../../src/utils/gradientExport.js'

const stop = (c, p, a = 1) => ({ c, p, a })
const linear = (over = {}) => ({
  name: 'Kelp', type: 'linear', angle: 180, cx: 50, cy: 50, shape: 'ellipse', reach: 'farthest-corner', blend: 'oklch',
  stops: [stop('#0E2A24', 0), stop('#3E6B4A', 100)], points: [], base: '#000000', softness: 60, grain: 'off', wash: 100, ...over,
})
const mesh = (over = {}) => ({
  ...linear(), type: 'mesh', name: 'Saltbush', softness: 70, base: '#5C6F63',
  points: [{ c: '#E9E4D6', x: 20, y: 25 }, { c: '#B9C2B4', x: 80, y: 20 }, { c: '#7E9A86', x: 70, y: 80 }], ...over,
})

test('a Perceived gradient is two lines: the sRGB twin first, then the same with `in oklch`', () => {
  assert.equal(
    stateCss(linear()),
    'background: linear-gradient(180deg, #0E2A24 0%, #3E6B4A 100%);\n'
    + 'background: linear-gradient(180deg in oklch, #0E2A24 0%, #3E6B4A 100%);',
  )
})

test('a Standard or Mesh gradient is one line', () => {
  assert.equal(stateCss(linear({ blend: 'srgb' })), 'background: linear-gradient(180deg, #0E2A24 0%, #3E6B4A 100%);')
  const lines = stateCss(mesh()).split('\n')
  assert.equal(lines.length, 1)
  assert.match(lines[0], /^background: radial-gradient\(circle at 20% 25%, #E9E4D6 0%, transparent 70%\), .*, #5C6F63;$/)
})

test('a Mesh with a Perceived blend is still one line', () => {
  assert.equal(stateCss(mesh({ blend: 'oklch' })).split('\n').length, 1)
})

test('radial and conic write their shape, centre and, when Perceived, the interpolation', () => {
  const radial = linear({ type: 'radial', cx: 30, cy: 20 })
  assert.equal(gradientImage(radial, true), 'radial-gradient(ellipse farthest-corner at 30% 20% in oklch, #0E2A24 0%, #3E6B4A 100%)')
  const conic = linear({ type: 'conic', angle: 45, blend: 'srgb' })
  assert.equal(gradientImage(conic, true), 'conic-gradient(from 45deg at 50% 50%, #0E2A24 0%, #3E6B4A 100%)')
})

test('a stop that is see-through is written as rgb with an alpha', () => {
  const css = gradientImage(linear({ blend: 'srgb', stops: [stop('#FF8000', 0, 0.5), stop('#000000', 100)] }))
  assert.equal(css, 'linear-gradient(180deg, rgb(255 128 0 / 0.5) 0%, #000000 100%)')
})

test('grain adds an overlay layer on top and a blend line, with the long data URI shortened on display', () => {
  const noisy = linear({ blend: 'srgb', grain: 'fine' })
  const real = stateCss(noisy).split('\n')
  assert.equal(real.length, 2)
  assert.ok(real[0].startsWith(`background: ${grainLayer('fine')}, linear-gradient(`))
  assert.equal(real[1], 'background-blend-mode: overlay, normal;')
  const shown = stateCss(noisy, { display: true }).split('\n')
  assert.equal(shown[0], `background: ${GRAIN_DISPLAY}, linear-gradient(180deg, #0E2A24 0%, #3E6B4A 100%);`)
})

test('grain is null when off', () => {
  assert.equal(grainLayer('off'), null)
  assert.equal(stateCss(linear()).includes('blend-mode'), false)
})

test('the custom property is named from the gradient, in lower case with hyphens', () => {
  assert.equal(stateCssVariable(linear({ name: 'Ochre dusk' })), '--gradient-ochre-dusk: linear-gradient(180deg in oklch, #0E2A24 0%, #3E6B4A 100%);')
})

test('a name with no letters or digits falls back to "custom"', () => {
  assert.equal(gradientSlug('!!!'), 'custom')
  assert.equal(gradientSlug(''), 'custom')
  assert.equal(gradientSlug(undefined), 'custom')
  assert.match(stateCssVariable(linear({ name: '***' })), /^--gradient-custom: /)
})

test('Tailwind v3 writes an arbitrary value with no spaces, and nothing for a mesh', () => {
  assert.equal(tailwindV3(linear()), 'bg-[linear-gradient(180deg_in_oklch,#0E2A24_0%,#3E6B4A_100%)]')
  assert.equal(tailwindV3(mesh()), null)
})

test('Tailwind v4 names two or three stops of a Linear gradient', () => {
  assert.equal(tailwindV4(linear()), 'bg-linear-180/oklch from-[#0E2A24] from-0% to-[#3E6B4A] to-100%')
  const three = linear({ blend: 'srgb', stops: [stop('#111111', 0), stop('#222222', 50), stop('#333333', 100)] })
  assert.equal(tailwindV4(three), 'bg-linear-180/srgb from-[#111111] from-0% via-[#222222] via-50% to-[#333333] to-100%')
})

test('Tailwind v4 writes a see-through stop as an eight-digit hex', () => {
  assert.match(tailwindV4(linear({ stops: [stop('#FF8000', 0, 0.5), stop('#000000', 100)] })), /^bg-linear-180\/oklch from-\[#FF800080\]/)
})

test('Tailwind v4 gives nothing for four or more stops, a Radial, a Conic or a Mesh', () => {
  const four = linear({ stops: [stop('#111111', 0), stop('#222222', 30), stop('#333333', 60), stop('#444444', 100)] })
  assert.equal(tailwindV4(four), null)
  assert.equal(tailwindV4(linear({ type: 'radial' })), null)
  assert.equal(tailwindV4(linear({ type: 'conic' })), null)
  assert.equal(tailwindV4(mesh()), null)
})

test('an App screen eases every stop toward the surface by its Wash, and 100 leaves them alone', () => {
  const g = linear({ blend: 'srgb', wash: 100 })
  assert.equal(effectiveState(g, 'app'), g)
  const washed = effectiveState({ ...g, wash: 0 }, 'app')
  assert.deepEqual(washed.stops.map((s) => s.c), ['#F1EEE8', '#F1EEE8'])
  assert.deepEqual(effectiveState({ ...g, wash: 0 }, 'hero').stops.map((s) => s.c), ['#0E2A24', '#3E6B4A'])
})

test('a 2-stop Perceived gradient is an SVG of 21 stops, one every 5%', () => {
  const svg = stateSvg(linear(), 600, 400)
  const offsets = [...svg.matchAll(/<stop offset="([\d.]+)%"/g)].map((m) => Number(m[1]))
  assert.equal(offsets.length, 21)
  assert.deepEqual(offsets.slice(0, 3), [0, 5, 10])
  assert.equal(offsets[20], 100)
  assert.match(svg, /<stop offset="0%" stop-color="#0E2A24"\/>/)
  assert.match(svg, /<stop offset="100%" stop-color="#3E6B4A"\/>/)
})

test('a Standard gradient keeps only its own stops in the SVG', () => {
  const svg = stateSvg(linear({ blend: 'srgb' }), 600, 400)
  assert.equal((svg.match(/<stop /g) || []).length, 2)
})

test('the SVG carries the size, and a linear one runs its gradient line across the box', () => {
  const svg = stateSvg(linear({ angle: 90, blend: 'srgb' }), 200, 100)
  assert.match(svg, /width="200" height="100" viewBox="0 0 200 100"/)
  assert.match(svg, /<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="200" y2="50">/)
})

test('a radial SVG places and scales a unit circle by the radii', () => {
  const svg = stateSvg(linear({ type: 'radial', blend: 'srgb' }), 200, 100)
  assert.match(svg, /gradientTransform="translate\(100 50\) scale\(141.4 70.7\)"/)
})

test('a see-through stop is written with its opacity in the SVG', () => {
  const svg = stateSvg(linear({ blend: 'srgb', stops: [stop('#FF8000', 0, 0.5), stop('#000000', 100)] }), 100, 100)
  assert.match(svg, /stop-color="#FF8000" stop-opacity="0.500"/)
})

test('there is no SVG for a Conic or a Mesh', () => {
  assert.equal(stateSvg(linear({ type: 'conic' }), 600, 400), null)
  assert.equal(stateSvg(mesh(), 600, 400), null)
})

test('radii of a centred circle on 200 x 100: farthest corner 111.8, closest side 50', () => {
  const circle = linear({ shape: 'circle' })
  const [cx, cy, rx, ry] = radialRadii(circle, 200, 100)
  assert.deepEqual([cx, cy], [100, 50])
  assert.equal(rx.toFixed(1), '111.8')
  assert.equal(ry.toFixed(1), '111.8')
  const closest = radialRadii({ ...circle, reach: 'closest-side' }, 200, 100)
  assert.deepEqual(closest.slice(2), [50, 50])
})

test('radii of a centred ellipse on 200 x 100: farthest corner 141.4 by 70.7, closest side 100 by 50', () => {
  const ellipse = linear({ shape: 'ellipse' })
  const far = radialRadii(ellipse, 200, 100)
  assert.equal(far[2].toFixed(1), '141.4')
  assert.equal(far[3].toFixed(1), '70.7')
  assert.deepEqual(radialRadii({ ...ellipse, reach: 'closest-side' }, 200, 100).slice(2), [100, 50])
})

test('an off-centre radial reaches the farthest side, and a radius is never under half a pixel', () => {
  const [, , rx] = radialRadii(linear({ cx: 0, cy: 50 }), 200, 100)
  assert.equal(rx.toFixed(1), '282.8')
  const edge = radialRadii(linear({ cx: 0, cy: 50, reach: 'closest-side' }), 200, 100)
  assert.deepEqual(edge.slice(2), [0.5, 50])
})
