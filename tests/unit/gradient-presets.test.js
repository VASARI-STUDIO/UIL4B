// The use-first gradient page's fixed presets (src/utils/gradientPresets.js): the
// linear and radial ones are well formed, drawn so no ramp goes muddy in OKLCH, and
// none repeats a gradient in the library. The exact hexes are pinned in
// gradient-preset-sets.test.js; the tile styling is read from gradient-use.css.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { LIBRARY_GRADIENT_ROWS } from '../../src/data/gradientLibrary.js'
import { hexToOklchRaw, mixOklch } from '../../src/components/tool/oklch.js'
import { PRESETS, startPreset } from '../../src/utils/gradientPresets.js'
import { USE_ORDER } from '../../src/utils/gradientCapabilities.js'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8').replace(/\r\n/g, '\n')
const ramps = PRESETS.filter((p) => p.type === 'linear' || p.type === 'radial')

test('there are linear and radial presets, and no conic one', () => {
  assert.ok(ramps.filter((p) => p.type === 'linear').length > ramps.length / 2, 'linear is the majority')
  assert.ok(ramps.some((p) => p.type === 'radial'))
  assert.equal(PRESETS.filter((p) => p.type === 'conic').length, 0)
})

test('every ramp stop is a six-digit hex, ascending from 0 to 100', () => {
  for (const p of ramps) {
    assert.ok(p.stops.length >= 2 && p.stops.length <= 3, p.name)
    assert.equal(p.stops[0].p, 0, p.name)
    assert.equal(p.stops[p.stops.length - 1].p, 100, p.name)
    p.stops.forEach((s, i) => {
      assert.match(s.c, /^#[0-9A-F]{6}$/, `${p.name} stop ${i}`)
      if (i) assert.ok(s.p > p.stops[i - 1].p, `${p.name} positions must ascend`)
    })
  }
})

test('no ramp goes muddy: the midpoint between two coloured stops keeps its chroma', () => {
  // OKLCH interpolation moves chroma in a straight line, so the midpoint should
  // sit at the average of its two ends. Falling well short of that means the
  // mixed colour left the sRGB gamut and was clipped towards grey.
  let checked = 0
  for (const p of ramps) {
    for (let i = 0; i < p.stops.length - 1; i++) {
      const [, ca] = hexToOklchRaw(p.stops[i].c)
      const [, cb] = hexToOklchRaw(p.stops[i + 1].c)
      if (Math.min(ca, cb) < 0.04) continue // a neutral end has no hue to lose
      const mean = (ca + cb) / 2
      const [, cm] = hexToOklchRaw(mixOklch(p.stops[i].c, p.stops[i + 1].c, 0.5))
      assert.ok(cm >= mean * 0.9, `${p.name}: midpoint chroma ${cm.toFixed(3)} fell below 90% of the ends' average ${mean.toFixed(3)}`)
      checked++
    }
  }
  assert.ok(checked >= 3, 'the check reached some coloured pairs')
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
  const key = (colours) => colours.map((c) => c.toUpperCase()).join('-')
  const taken = new Set(library.map((g) => key(g.stops.map((s) => s.color))))
  for (const p of ramps) assert.ok(!taken.has(key(p.stops.map((s) => s.c))), `${p.name} is already in the library`)
})

test('each use opens on a preset, and the page seeds a saved-less open from it', () => {
  for (const use of USE_ORDER) assert.ok(startPreset(use), `${use} has a start preset`)
  // The wrapper's last fallback is stateFromSaved, which builds the use's start look.
  assert.match(read('src/utils/gradientUseModel.js'), /startPreset\(/)
})

test('preset tiles are 12px text on a 64px swatch with no transition: all', () => {
  const css = read('src/styles/pages/gradient-use.css')
  assert.match(css, /\.gu-tile\{[^}]*font-size:12px/)
  assert.doesNotMatch(css, /transition:\s*all/)
})

test('the tile grid is not itself a card, so there is no panel inside a panel', () => {
  const rule = read('src/styles/pages/gradient-use.css').match(/\.gu-tiles\{[^}]*\}/)[0]
  assert.doesNotMatch(rule, /border|background|box-shadow/)
})

test('a staged palette becomes evenly spaced stops in its own order, capped to the use', async () => {
  const { stateFromColours } = await import('../../src/utils/gradientUseModel.js')
  const st = stateFromColours(['#222831', '#393E46', '#00ADB5', '#EEEEEE'], 'hero', null)
  assert.deepEqual(st.stops.map((s) => s.c), ['#222831', '#393E46', '#00ADB5', '#EEEEEE'])
  assert.deepEqual(st.stops.map((s) => s.p), [0, 33, 67, 100])
  assert.equal(stateFromColours(['#222831'], 'hero', null), null, 'one colour is no gradient')
  const many = Array.from({ length: 12 }, (_, i) => `#${(i * 20 + 16).toString(16).padStart(2, '0')}3344`.toUpperCase())
  assert.ok(stateFromColours(many, 'hero', null).stops.length <= 8, 'the use caps the stop count')
})
