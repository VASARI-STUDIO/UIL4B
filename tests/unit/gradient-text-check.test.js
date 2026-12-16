// The Gradient preview's text check: the sRGB sample along the line, the lowest white-text ratio
// under a text box, where the fill drops under 4.5:1, and the two fixes (a scrim, a better place).
//
// MUTATIONS (each turns the tests named red):
//   colourAtT not sorting the stops                              -> "stops are read in position order"
//   lowest taking the first sample, not the minimum              -> "the lowest ratio is the minimum under the box"
//   failFrom measured after the scrim                            -> "the drop is a property of the fill"
//   the scrim mixing towards white                               -> "a scrim lifts the lowest ratio"
//   chooseScrim returning the fixed SCRIM_OPACITY with the darkest stop   -> "a near-white gradient gets a near-black scrim"
//   a passing checkMessage saying "Under 4.5:1" instead of "Passes 4.5:1"   -> "a passing check says it passes"
//   bestTextTop returning the first place, not the best          -> "the best place for the text is the darkest part"
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  colourAtT, whiteRatioAt, darkestStop, chooseScrim, underScrim, boxColours, textCheck, checkMessage, flagText, bestTextTop, scrimCss, SCRIM_OPACITY, TEXT_NEEDS,
} from '../../src/utils/gradientTextCheck.js'
import { contrastRatio } from '../../src/utils/colors.js'

const lin = (type = 'Linear', angle = 180, ...pairs) => ({
  type, angle, oklch: true, mesh: null,
  stops: pairs.map(([color, position]) => ({ color, position })),
})
const DARK_TO_LIGHT = lin('Linear', 180, ['#0F0F10', 0], ['#E9FF64', 100])
const WHOLE = { x: 0, y: 0, w: 1, h: 1 }

test('stops are read in position order and the ends hold', () => {
  const stops = [{ color: '#FFFFFF', position: 100 }, { color: '#000000', position: 0 }]
  assert.equal(colourAtT(stops, 0), '#000000')
  assert.equal(colourAtT(stops, 1), '#FFFFFF')
  assert.equal(colourAtT(stops, 0.5), '#808080')
  assert.equal(colourAtT([{ color: '#222222', position: 20 }, { color: '#EEEEEE', position: 80 }], 0), '#222222')
})

test('white on the ramp matches the contrast maths', () => {
  const stops = DARK_TO_LIGHT.stops
  assert.ok(Math.abs(whiteRatioAt(stops, 0) - contrastRatio('#FFFFFF', '#0F0F10')) < 1e-9)
  assert.ok(whiteRatioAt(stops, 0) > whiteRatioAt(stops, 1))
})

test('the lowest ratio is the minimum under the box, rounded down to one decimal', () => {
  const top = textCheck(DARK_TO_LIGHT, { x: 0, y: 0, w: 1, h: 0.2 }, 1)
  const bottom = textCheck(DARK_TO_LIGHT, { x: 0, y: 0.8, w: 1, h: 0.2 }, 1)
  const all = textCheck(DARK_TO_LIGHT, WHOLE, 1)
  assert.ok(top.lowest > bottom.lowest)
  assert.equal(all.lowest, bottom.lowest, 'the whole fill is as low as its lowest part')
  assert.equal(all.lowest, Math.floor(all.lowest * 10) / 10)
  const real = contrastRatio('#FFFFFF', '#E9FF64')
  assert.ok(all.lowest <= real + 1e-9 && real - all.lowest < 0.1)
})

test('it reports where the fill first drops under 4.5:1 along the line', () => {
  const res = textCheck(DARK_TO_LIGHT, WHOLE, 1)
  assert.equal(res.ok, false)
  assert.ok(res.failFrom > 0 && res.failFrom < 100)
  assert.ok(whiteRatioAt(DARK_TO_LIGHT.stops, (res.failFrom - 1) / 100) >= TEXT_NEEDS)
  assert.ok(whiteRatioAt(DARK_TO_LIGHT.stops, res.failFrom / 100) < TEXT_NEEDS)
  const dark = textCheck(lin('Linear', 180, ['#0F0F10', 0], ['#1B3FA8', 100]), WHOLE, 1)
  assert.equal(dark.ok, true)
  assert.equal(dark.failFrom, null)
})

test('it labels what kind of sample it is', () => {
  assert.equal(textCheck(DARK_TO_LIGHT, WHOLE, 1).approximate, true)
  assert.equal(textCheck({ ...DARK_TO_LIGHT, oklch: false }, WHOLE, 1).approximate, false)
  assert.equal(textCheck(DARK_TO_LIGHT, WHOLE, 1).sampled, false)
  const radial = textCheck({ ...DARK_TO_LIGHT, type: 'Radial' }, WHOLE, 16 / 9)
  assert.equal(radial.sampled, true)
  assert.match(checkMessage(radial, 'Radial'), /Sampled under the text/)
  assert.match(checkMessage(textCheck(DARK_TO_LIGHT, WHOLE, 1), 'Linear'), /Approximate/)
})

test('a radial box reads the part of the ramp it covers', () => {
  const g = { ...lin('Radial', 0, ['#0F0F10', 0], ['#FFFFFF', 100]), type: 'Radial' }
  const centre = textCheck(g, { x: 0.45, y: 0.45, w: 0.1, h: 0.1 }, 1)
  const edge = textCheck(g, { x: 0.9, y: 0.9, w: 0.1, h: 0.1 }, 1)
  assert.ok(centre.lowest > edge.lowest)
})

test('a mesh is sampled under the box and has no single line to drop along', () => {
  const mesh = {
    ground: '#0F0F10',
    points: [{ x: 20, y: 20, size: 100, color: '#FFFFFF' }, { x: 80, y: 80, size: 100, color: '#FFFFFF' }, { x: 50, y: 50, size: 100, color: '#FFFFFF' }, { x: 10, y: 90, size: 100, color: '#FFFFFF' }, { x: 90, y: 10, size: 100, color: '#FFFFFF' }],
  }
  const res = textCheck({ type: 'Mesh', angle: 0, oklch: true, mesh, stops: DARK_TO_LIGHT.stops }, WHOLE, 1)
  assert.equal(res.failFrom, null)
  assert.equal(res.sampled, true)
  assert.ok(res.lowest >= 1)
})

test('a scrim lifts the lowest ratio, and the drop is a property of the fill', () => {
  const dark = darkestStop(DARK_TO_LIGHT.stops)
  assert.equal(dark, '#0F0F10')
  const bare = textCheck(DARK_TO_LIGHT, WHOLE, 1)
  const scrimmed = textCheck(DARK_TO_LIGHT, WHOLE, 1, { colour: dark, opacity: SCRIM_OPACITY })
  assert.ok(scrimmed.lowest > bare.lowest)
  assert.equal(scrimmed.failFrom, bare.failFrom)
})

test('the footer flag and the tag say what was measured', () => {
  assert.equal(flagText({ ok: true, lowest: 5.8 }), 'Hero text 5.8:1')
  assert.equal(flagText({ ok: false, lowest: 3.2 }), 'Hero text 3.2:1, needs 4.5:1')
  const res = textCheck(DARK_TO_LIGHT, WHOLE, 1)
  assert.match(checkMessage(res, 'Linear'), new RegExp(`lowest ${res.lowest.toFixed(1)}:1.*from ${res.failFrom}% along the line`))
})

test('the best place for the text is the darkest part, and the highest of equals', () => {
  const area = { width: 1000, height: 800 }
  const block = { width: 500, height: 200 }
  const best = bestTextTop(DARK_TO_LIGHT, area, block, 72, 80, 560)
  assert.equal(best.top, 80, 'dark at the top, so the top wins')
  const reversed = lin('Linear', 180, ['#E9FF64', 0], ['#0F0F10', 100])
  const low = bestTextTop(reversed, area, block, 72, 80, 560)
  assert.ok(low.top > 400, `got ${low.top}`)
  assert.equal(bestTextTop(DARK_TO_LIGHT, area, block, 72, 80, 80), null, 'no room to move')
})

test('the scrim CSS is its own rule, named, and carries the colour and opacity', () => {
  const css = scrimCss('#0F0F10', 0.55)
  assert.match(css, /^\/\* Scrim behind the hero text/)
  assert.match(css, /\.hero-text::before/)
  assert.match(css, /background: #0F0F10;/)
  assert.match(css, /opacity: 0.55;/)
  // The scrim is a flat fill: no gradient in the rule itself (the comment may say the word).
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//, ''), /gradient/)
})

test('a near-white gradient gets a near-black scrim, stronger than the default, that reaches 4.5:1', () => {
  const pale = lin('Linear', 180, ['#FFFFFF', 0], ['#F4F4EE', 100])
  const scrim = chooseScrim(pale, WHOLE, 1)
  assert.equal(scrim.colour, '#0F0F10', 'no stop can carry white text, so the scrim is the near-black')
  assert.ok(scrim.opacity > SCRIM_OPACITY, 'the fixed default is not enough on near-white')
  assert.ok(scrim.opacity <= 0.9)
  for (const c of boxColours(pale, WHOLE, 1)) {
    assert.ok(contrastRatio('#FFFFFF', underScrim(c, scrim.colour, scrim.opacity)) >= TEXT_NEEDS, `under the scrim ${c}`)
  }
  // The old logic (darkest stop at the fixed opacity) leaves white text unreadable here.
  const old = underScrim('#FFFFFF', darkestStop(pale.stops), SCRIM_OPACITY)
  assert.ok(contrastRatio('#FFFFFF', old) < TEXT_NEEDS)
})

test('a dark gradient keeps the lightest scrim, in its own darkest stop', () => {
  assert.deepEqual(chooseScrim(DARK_TO_LIGHT, WHOLE, 1), { colour: '#0F0F10', opacity: SCRIM_OPACITY })
})

test('a passing check says it passes, and a failing one says where it drops', () => {
  assert.match(checkMessage({ ok: true, lowest: 5.8, failFrom: null }, 'Linear'), /Passes 4\.5:1\./)
  assert.doesNotMatch(checkMessage({ ok: true, lowest: 5.8, failFrom: null }, 'Linear'), /Under/)
  assert.match(checkMessage({ ok: false, lowest: 3.2, failFrom: 40 }, 'Linear'), /Under 4\.5:1 from 40%/)
})
