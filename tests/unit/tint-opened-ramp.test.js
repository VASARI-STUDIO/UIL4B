// How a saved ramp reopens in the Tint tool: on its own step count and step, only while it is recorded as made from
// the project's active colour. Break: make openedRamp return null, or drop its nearest-500 sort.
import test from 'node:test'
import assert from 'node:assert/strict'
import { openedRamp, tintSavePatch } from '../../src/utils/projectTints.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'

const OWN = '#249EAF'
const design = (scale, from) => ({ palette: { base: OWN, colors: [OWN] }, tints: { scale, from } })
const ramp = (steps) => tintRampForHex(OWN, steps, 0, { at: '300' }).map((s) => s.hex.toLowerCase())

for (const steps of [9, 11, 13]) {
  test(`a current ${steps} step ramp with the colour at 300 reopens on 300, ${steps} steps, the same hexes`, () => {
    assert.deepEqual(openedRamp(design(ramp(steps), OWN)), { steps, at: '300', scale: ramp(steps) })
  })
}

const TUNE = { spacing: 'linear', lightness: 20, saturation: 70 }
const tuned = tintRampForHex(OWN, 11, 1, { ...TUNE, at: '500' }).map((s) => s.hex.toLowerCase())

test('the sliders a ramp was saved with reopen with it', () => {
  const { patch } = tintSavePatch(design([], OWN), { hex: OWN, scale: tuned, curve: 1, tune: TUNE, hasPalette: true })
  assert.deepEqual(openedRamp({ ...design([], OWN), ...patch }).tune, TUNE)
  const kept = tintSavePatch(design(ramp(11), OWN), { hex: '#C2410C', scale: tintRampForHex('#C2410C', 11, 0, TUNE).map((s) => s.hex), tune: TUNE, hasPalette: true })
  assert.deepEqual(openedRamp({ ...design(ramp(11), OWN), ...kept.patch }).tune, TUNE, 'a ramp kept beside the palette')
})

test('sliders left behind by a later ramp are not used', () => {
  const later = { palette: { base: OWN, colors: [OWN] }, tints: { scale: ramp(11), from: OWN, curve: 0, tune: TUNE } }
  assert.equal(openedRamp(later).tune, undefined)
})

test('a ramp with no record of its colour, or made from another colour, is not reopened', () => {
  assert.equal(openedRamp(design(ramp(9), undefined)), null)
  assert.equal(openedRamp(design(ramp(9), '#C2410C')), null)
})

test('a colour that sits on two steps reopens on the one nearest 500', () => {
  // the eleven names are 50, 100 to 900, 950
  const with2 = (...at) => Array.from({ length: 11 }, (_, i) => (at.includes(i) ? OWN.toLowerCase() : `#1111${i + 10}`))
  assert.equal(openedRamp(design(with2(1, 6), OWN)).at, '600', '100 and 600')
  assert.equal(openedRamp(design(with2(4, 10), OWN)).at, '400', '400 and 950')
})
