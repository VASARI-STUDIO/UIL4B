// The Tint tool's settings for this tab: what is accepted back, and when a record no longer applies.
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseTintWorking, tintBasis, TINT_WORKING_KEY } from '../../src/utils/tintWorking.js'
import { SIGN_OUT_SESSION_KEYS } from '../../src/utils/signOutClear.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { tintsFor } from '../../src/utils/projectTints.js'

const design = (over = {}) => ({ ...DEFAULT_DESIGN, palette: { base: '#1D3557', colors: ['#1D3557'] }, tints: tintsFor('#1D3557'), source: { projectId: 'p1' }, ...over })
const good = { sources: [{ hex: '#7A1F3D', at: '300' }, { hex: '#249EAF', at: '500' }], selected: 1, saved: null, steps: 9, curve: 2, spacing: 'linear', lightness: -12, saturation: 80 }
const raw = (basis, over) => JSON.stringify({ basis, ...good, ...over })

test('every setting comes back for the same project, colour and saved ramp', () => {
  const basis = tintBasis(design(), '#1D3557')
  assert.deepEqual(parseTintWorking(raw(basis), basis), good)
})

test('a record is ignored once the project, its colour or its saved ramp is another', () => {
  const basis = tintBasis(design(), '#1D3557')
  const others = [
    tintBasis(design({ source: { projectId: 'p2' } }), '#1D3557'),
    tintBasis(design(), '#249EAF'),
    tintBasis(design({ tints: { ...tintsFor('#1D3557'), curve: 1 } }), '#1D3557'),
  ]
  for (const other of others) {
    assert.notEqual(other, basis)
    assert.equal(parseTintWorking(raw(basis), other), null)
  }
})

test('a damaged record is refused or brought back into range, never drawn as it is', () => {
  for (const bad of [null, '', '{', '[]', '7', raw('b', { sources: [] }), raw('b', { sources: [{ hex: 'red' }] }), raw('b', { steps: 40 })]) assert.equal(parseTintWorking(bad, 'b'), null)
  const r = parseTintWorking(raw('b', { selected: 9, curve: 7, spacing: 'x', lightness: 900, saturation: 'x', sources: [{ hex: '#7A1F3D', at: '12' }] }), 'b')
  assert.deepEqual(r, { sources: [{ hex: '#7A1F3D', at: '500' }], selected: 0, saved: null, steps: 9, curve: 0, spacing: 'perceived', lightness: 50, saturation: 100 })
})

test('sign-out clears it', () => assert.ok(SIGN_OUT_SESSION_KEYS.includes(TINT_WORKING_KEY)))
