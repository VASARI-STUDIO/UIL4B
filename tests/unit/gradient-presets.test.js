// The Gradient tool's starter presets: twelve whole looks (type, stops, a mesh's points, centre,
// fill and strength), four meshes then eight linear or radial, and none of them a copy of a
// gradient in the library.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { LIBRARY_GRADIENT_ROWS } from '../../src/data/gradientLibrary.js'
import { PRESETS, OPENING_GRADIENT } from '../../src/data/gradientPresets.js'
import { cleanMeshLayout, isFillStyle } from '../../src/utils/gradientPreviewStyles.js'
import { hexToOklchRaw, mixOklch } from '../../src/components/tool/oklch.js'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8').replace(/\r\n/g, '\n')
const src = read('src/pages/GradientGenerator.jsx')
const ramps = PRESETS.filter((p) => p.type !== 'Mesh')

test('there are exactly 12 presets, each with a name and a use', () => {
  // 12 divides into whole rows at 6, 4 and 2 columns, so the grid never ends short.
  assert.equal(PRESETS.length, 12)
  for (const p of PRESETS) {
    assert.ok(p.n && p.n.length <= 20, `name: ${p.n}`)
    assert.ok(p.use && p.use.length > 8 && p.use.length <= 32, `use: ${p.use}`)
  }
  assert.equal(new Set(PRESETS.map((p) => p.n)).size, PRESETS.length, 'names must be unique')
})

test('four meshes come first, then linear and radial, and no conic', () => {
  assert.deepEqual(PRESETS.slice(0, 4).map((p) => p.type), ['Mesh', 'Mesh', 'Mesh', 'Mesh'])
  assert.equal(ramps.length, 8)
  for (const p of ramps) assert.ok(['Linear', 'Radial'].includes(p.type), p.n)
  assert.ok(ramps.filter((p) => p.type === 'Radial').length >= 2)
})

test('every stop is a six-digit hex, ascending from 0 to 100', () => {
  for (const p of PRESETS) {
    assert.ok(p.stops.length >= 3 && p.stops.length <= 6, p.n)
    assert.equal(p.stops[0].position, 0, p.n)
    assert.equal(p.stops[p.stops.length - 1].position, 100, p.n)
    p.stops.forEach((s, i) => {
      assert.match(s.color, /^#[0-9A-F]{6}$/, `${p.n} stop ${i}`)
      if (i) assert.ok(s.position > p.stops[i - 1].position, `${p.n} positions must ascend`)
    })
  }
})

test('a mesh preset places a soft point for each stop, inside what the editor keeps', () => {
  for (const p of PRESETS.filter((q) => q.type === 'Mesh')) {
    assert.equal(p.mesh.length, p.stops.length, p.n)
    assert.deepEqual(cleanMeshLayout(p.mesh), p.mesh, `${p.n} is changed by a save`)
    assert.ok(p.mesh.every((m) => m.soft === true), p.n)
  }
})

test('a fill is a real style with its strength', () => {
  for (const p of PRESETS) {
    if (!p.fill) assert.equal(p.strength, undefined, p.n)
    else assert.ok(isFillStyle(p.fill) && p.strength > 0 && p.strength <= 100, p.n)
  }
})

test('no radial glows from a near-white centre', () => {
  for (const p of ramps.filter((r) => r.type === 'Radial')) {
    assert.ok(hexToOklchRaw(p.stops[0].color)[0] < 0.88, `${p.n}'s centre is too bright`)
  }
})

test('every preset blends in OKLCH, but House Signal in sRGB', () => {
  for (const p of PRESETS) assert.equal(p.space, p.n === 'House Signal' ? 'srgb' : 'oklch', p.n)
})

test('no ramp goes muddy: the midpoint between two coloured stops keeps its chroma', () => {
  // OKLCH interpolation moves chroma in a straight line, so the midpoint should
  // sit at the average of its two ends. Falling well short of that means the
  // mixed colour left the sRGB gamut and was clipped towards grey. (A floor of
  // "half the smaller end" cannot fail: the average is never below the smaller
  // end.) Measured on the shipped presets the midpoint is 0.97-1.06 of the
  // average; 0.9 leaves room for rounding to a hex.
  for (const p of ramps.filter((r) => r.space === 'oklch')) {
    for (let i = 0; i < p.stops.length - 1; i++) {
      const [, ca] = hexToOklchRaw(p.stops[i].color)
      const [, cb] = hexToOklchRaw(p.stops[i + 1].color)
      if (Math.min(ca, cb) < 0.04) continue // a neutral end has no hue to lose
      const mean = (ca + cb) / 2
      const [, cm] = hexToOklchRaw(mixOklch(p.stops[i].color, p.stops[i + 1].color, 0.5))
      assert.ok(cm >= mean * 0.9, `${p.n}: midpoint chroma ${cm.toFixed(3)} fell below 90% of the ends' average ${mean.toFixed(3)}`)
    }
  }
})

test('the muddy-midpoint check does fire on a clipped ramp', () => {
  // Pure green to pure magenta: both ends are fully chromatic, but their OKLCH
  // midpoint is out of gamut and clips well short of the average chroma.
  const [, ca] = hexToOklchRaw('#00FF00')
  const [, cb] = hexToOklchRaw('#FF00FF')
  const [, cm] = hexToOklchRaw(mixOklch('#00FF00', '#FF00FF', 0.5))
  assert.ok(cm < ((ca + cb) / 2) * 0.9, `expected a clipped midpoint, got ${cm.toFixed(3)} of ${((ca + cb) / 2).toFixed(3)}`)
})

test('no preset repeats a library gradient\'s colours', () => {
  const library = LIBRARY_GRADIENT_ROWS.filter((g) => Array.isArray(g.stops))
  const key = (stops) => stops.map((s) => s.color.toUpperCase()).join('-')
  const taken = new Set(library.map((g) => key(g.stops)))
  for (const p of PRESETS) assert.ok(!taken.has(key(p.stops)), `${p.n} is already in the library`)
})

test('the page applies a preset\'s interpolation space and paints its tile in it', () => {
  assert.match(src, /if \(p\.space\) setSpace\(p\.space\)/)
  assert.match(src, /gradientCssIn\(p\.type, p\.angle, p\.stops, supportsOklchGradients \? p\.space : 'srgb', p\.mesh, p\.centre\)/)
})

test('a first visit and Reset open on the first preset', () => {
  assert.equal(OPENING_GRADIENT, PRESETS[0])
  assert.match(src, /if \(opening\.stock\) return OPENING_GRADIENT\.type/)
  assert.match(src, /const reset = useCallback\(\(\) => \{ applyPreset\(OPENING_GRADIENT\);/)
})

test('the starter grid has 2 columns on computers and 4 on tablets, which both divide twelve, and holds only the starters', () => {
  const css = read('src/styles/pages/gradient-drill.css')
  assert.doesNotMatch(css, /grd-ps-grid[^{}]*\{[^}]*auto-fill/)
  const columns = [...css.matchAll(/\.grd \.grd-ps-grid \{[^}]*repeat\((\d+), minmax\(0, 1fr\)\)/g)].map((m) => Number(m[1]))
  assert.deepEqual(columns, [2, 4])
  assert.match(css, /@media \(min-width: 768px\) and \(max-width: 1099px\) and \(min-height: 900px\) \{[\s\S]*?\.grd \.grd-ps-grid \{ grid-template-columns: repeat\(4,/)
  // The user's own palettes render into a different grid than the starters.
  const panel = read('src/components/tool/GradientPresetPanel.jsx')
  assert.match(panel, /grd-ps-mine">\{mine\.map/)
  assert.match(panel, /grd-ps-starters">\{starters\.filter\(has\)\.map/)
  assert.match(src, /starters=\{PRESETS\}/)
})

test('preset text is 12px or more, and nothing in the presets uses transition: all', () => {
  const css = read('src/styles/pages/gradient-drill.css')
  const sizes = [...css.matchAll(/\.grd-ps-tile[^{}]*\{[^}]*?font(?:-size)?:[^;}]*?(\d+)px/g)].map((m) => Number(m[1]))
  assert.ok(sizes.length >= 2, `found ${sizes.length} preset text sizes`)
  for (const size of sizes) assert.ok(size >= 12, `${size}px preset text`)
  assert.doesNotMatch(css, /transition:\s*all/)
})

test('the presets are not a card, so there is no panel inside a panel', () => {
  const css = read('src/styles/pages/gradient-drill.css')
  // Every rule that ends on the presets' own box or its scrolling body.
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => m[1].split(',').some((one) => /\.(?:grd-ps|grd-drill|grd-drill-body)$/.test(one.trim())))
    .map((m) => m[2])
  assert.ok(rules.length > 0, 'found no rule for the presets box, so this test is guarding nothing')
  for (const rule of rules) assert.doesNotMatch(rule, /border|background|box-shadow/)
  assert.doesNotMatch(read('src/styles/pages/gradient.css'), /transition:\s*all/)
})
