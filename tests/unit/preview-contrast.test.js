// The shared preview maths: WCAG ratios (tool-previews/contrast.js) and the roles the Palette
// preview derives from five colours (palette/tokens.js).
//
// Seen to fail (make each break, watch the named test fail, restore):
//   1  in contrast.js change 0.2126 to 0.2: "black on white is 21:1" fails
//   2  in tokens.js give STATUS.light.warn the value '#FFB300': "status colours hold 4.5:1" fails
//   3  in tokens.js make chartRows read t.primary for every row: "change a colour" fails
//   4  in tokens.js delete the `settle(` call on the light bg: "status colours hold 4.5:1" fails
import test from 'node:test'
import assert from 'node:assert/strict'
import { contrast, floorRatio, luminance, mix, onColour, ratioText } from '../../src/components/tool-previews/contrast.js'
import { slotColours, tokens, paintVars, chartRows, worstColour, legendEntries } from '../../src/components/tool-previews/palette/tokens.js'

// A small seeded generator, so a failure names the same palette every run.
function rng(seed) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}
const randomPalette = (r) => Array.from({ length: 5 }, () => '#' + Array.from({ length: 3 }, () => Math.floor(r() * 256).toString(16).padStart(2, '0')).join(''))

test('black on white is 21:1 and a colour on itself is 1:1', () => {
  assert.equal(Math.round(contrast('#000000', '#FFFFFF') * 100) / 100, 21)
  assert.equal(contrast('#336699', '#336699'), 1)
  assert.equal(luminance('#FFFFFF'), 1)
  assert.equal(ratioText('#000000', '#FFFFFF'), '21.0:1')
})

test('the ratio is symmetric and mix() runs between its two ends', () => {
  assert.equal(contrast('#123456', '#fedcba'), contrast('#fedcba', '#123456'))
  assert.equal(mix('#000000', '#FFFFFF', 0).toUpperCase(), '#000000')
  assert.equal(mix('#000000', '#FFFFFF', 1).toUpperCase(), '#FFFFFF')
})

test('onColour picks the ink or the paper that reads on the fill', () => {
  assert.ok(contrast(onColour('#0A2540'), '#0A2540') >= 4.5)
  assert.ok(contrast(onColour('#F7E7A1'), '#F7E7A1') >= 4.5)
})

test('slotColours fills a short or malformed palette from the primary', () => {
  for (const input of [[], null, ['nope'], ['#336699'], ['#336699', 'x', '#abc']]) {
    const s = slotColours(input)
    for (const k of ['primary', 'secondary', 'accent', 'subtle', 'deep']) assert.match(s[k], /^#[0-9A-F]{6}$/, `${k} for ${JSON.stringify(input)}`)
  }
  assert.equal(slotColours(['#336699']).primary, '#336699')
})

test('change a colour, the numbers change', () => {
  for (const dark of [false, true]) {
    const a = tokens(slotColours(['#1F5FBF', '#7A5AF8', '#12B5A6', '#E8F0FE', '#0B1F3A']), dark)
    const b = tokens(slotColours(['#C2410C', '#7A5AF8', '#12B5A6', '#E8F0FE', '#0B1F3A']), dark)
    assert.notEqual(a.primary, b.primary)
    const ra = chartRows(a).find((r) => r.key === 'primary')
    const rb = chartRows(b).find((r) => r.key === 'primary')
    assert.notEqual(ra.text, rb.text, `the Primary ratio did not move (dark ${dark})`)
    assert.notEqual(legendEntries(a)[0].ratio, legendEntries(b)[0].ratio)
  }
})

test('the dark set is its own set, drawn from the same five colours', () => {
  const p = slotColours(['#1F5FBF', '#7A5AF8', '#12B5A6', '#E8F0FE', '#0B1F3A'])
  const l = tokens(p, false)
  const d = tokens(p, true)
  assert.ok(luminance(l.bg) > 0.7)
  assert.ok(luminance(d.bg) < 0.05)
  assert.notEqual(l.ok, d.ok)
})

test('status colours hold 4.5:1 on the page and on their own tint, for 20 random palettes, light and dark', () => {
  const r = rng(190)
  for (let i = 0; i < 20; i++) {
    const p = slotColours(randomPalette(r))
    for (const dark of [false, true]) {
      const t = tokens(p, dark)
      for (const k of ['ok', 'warn', 'err']) {
        assert.ok(contrast(t[k], t.bg) >= 4.5, `${k} on the page, palette ${i}, dark ${dark}: ${contrast(t[k], t.bg).toFixed(2)}`)
        assert.ok(contrast(t[k], t[`${k}-bg`]) >= 4.5, `${k} on its tint, palette ${i}, dark ${dark}: ${contrast(t[k], t[`${k}-bg`]).toFixed(2)}`)
      }
      assert.ok(contrast(t.text, t.bg) >= 7, `body text, palette ${i}, dark ${dark}`)
      assert.ok(contrast(t.muted, t.bg) >= 4.5 && contrast(t.muted, t.surface) >= 4.5, `muted text, palette ${i}, dark ${dark}`)
    }
  }
})

test('chart rows and the worst colour agree, and every printed ratio is worked out', () => {
  const t = tokens(slotColours(['#1F5FBF', '#7A5AF8', '#E7D54A', '#E8F0FE', '#0B1F3A']), false)
  for (const row of chartRows(t)) {
    assert.equal(row.text, ratioText(t[row.key], t.bg))
    assert.equal(row.passes, contrast(t[row.key], t.bg) >= 4.5)
  }
  const w = worstColour(t)
  assert.equal(w.key, 'accent')
  assert.equal(w.fails, true)
})

test('paintVars writes one --p-* property per role', () => {
  const t = tokens(slotColours(['#1F5FBF']), false)
  const v = paintVars(t)
  assert.equal(Object.keys(v).length, Object.keys(t).length)
  assert.ok(Object.keys(v).every((k) => k.startsWith('--p-')))
  assert.equal(v['--p-primary'], t.primary)
})

test('the dark chart leaves Deep out, because Deep is the page colour there', () => {
  const p = slotColours(['#1F5FBF', '#7A5AF8', '#E7D54A', '#E8F0FE', '#0B1F3A'])
  assert.ok(chartRows(tokens(p, false)).some((r) => r.key === 'deep'))
  assert.ok(!chartRows(tokens(p, true), { dark: true }).some((r) => r.key === 'deep'))
})

test('ratios are floored to one decimal, never rounded up', () => {
  assert.equal(floorRatio(4.46), '4.4')
  assert.equal(floorRatio(4.49999), '4.4')
  assert.equal(floorRatio(4.5), '4.5')
  assert.equal(floorRatio(4.5 - 1e-12), '4.5')
  assert.equal(floorRatio(21), '21.0')
})
