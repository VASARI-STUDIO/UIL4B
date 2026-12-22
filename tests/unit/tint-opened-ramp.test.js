// How a saved ramp reopens in the Tint tool: on its own step count and step, only while it is recorded as made from
// the project's active colour. Break: make openedRamp return null, or drop its nearest-500 sort.
import test from 'node:test'
import assert from 'node:assert/strict'
import { openedRamp } from '../../src/utils/projectTints.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'

const OWN = '#249EAF'
const design = (scale, from) => ({ palette: { base: OWN, colors: [OWN] }, tints: { scale, from } })
const ramp = (steps) => tintRampForHex(OWN, steps, 0, { at: '300' }).map((s) => s.hex.toLowerCase())

for (const steps of [9, 11, 13]) {
  test(`a current ${steps} step ramp with the colour at 300 reopens on 300, ${steps} steps, the same hexes`, () => {
    assert.deepEqual(openedRamp(design(ramp(steps), OWN)), { steps, at: '300', scale: ramp(steps) })
  })
}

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
