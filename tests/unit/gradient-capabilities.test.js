// The capability table decides which gradient controls and export formats a mode
// has, so a control is drawn only when it works. Pure, so no browser is needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { MODES, capabilitiesFor, PRO_FEATURES, pressOutcome } from '../../src/utils/gradientCapabilities.js'

test('radial has no angle, linear has one, conic has a start angle', () => {
  assert.equal(capabilitiesFor('Radial').angle, false)
  assert.equal(capabilitiesFor('Linear').angle, 'angle')
  assert.equal(capabilitiesFor('Conic').angle, 'start')
  assert.equal(capabilitiesFor('Conic').angleLabel, 'Start angle')
  assert.equal(capabilitiesFor('Linear').angleLabel, 'Angle')
  assert.equal(capabilitiesFor('Mesh').angle, false)
})

test('the centre control belongs to radial and conic only', () => {
  const withCentre = MODES.filter((m) => capabilitiesFor(m).centre)
  assert.deepEqual(withCentre, ['Radial', 'Conic'])
})

test('shape is radial only and softness is mesh only', () => {
  assert.deepEqual(MODES.filter((m) => capabilitiesFor(m).shape), ['Radial'])
  assert.deepEqual(MODES.filter((m) => capabilitiesFor(m).softness), ['Mesh'])
})

test('SVG is offered for linear and radial and absent for conic and mesh', () => {
  assert.deepEqual(MODES.filter((m) => capabilitiesFor(m).svg), ['Linear', 'Radial'])
  assert.ok(!capabilitiesFor('Conic').exports.includes('svg'))
  assert.ok(!capabilitiesFor('Mesh').exports.includes('svg'))
  for (const m of MODES) {
    assert.ok(capabilitiesFor(m).exports.includes('css'), `${m} has CSS`)
    assert.ok(capabilitiesFor(m).exports.includes('tailwind'), `${m} has Tailwind`)
    assert.equal(capabilitiesFor(m).svg, capabilitiesFor(m).exports.includes('svg'))
  }
})

test('an unknown mode reads as linear and a fixed-shape preview marks the controls moot', () => {
  assert.equal(capabilitiesFor('Spiral').angle, 'angle')
  assert.equal(capabilitiesFor('Radial', { fixedShape: true }).moot, true)
  assert.equal(capabilitiesFor('Radial').moot, false)
})

test('a Free press on a Pro control prompts, a Pro press applies, an unknown feature applies', () => {
  for (const feature of Object.keys(PRO_FEATURES)) {
    assert.equal(pressOutcome(feature, false), 'prompt', feature)
    assert.equal(pressOutcome(feature, true), 'apply', feature)
    assert.ok(PRO_FEATURES[feature].gate, `${feature} names its prompt`)
  }
  assert.equal(pressOutcome('colour', false), 'apply')
})
