import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { hasSavedGradient, savedGradient } from '../../src/utils/gradientSaved.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { applyDesignPatch, projectSnapshot } from '../../src/utils/designPatch.js'

const stop = (color, position, extra) => ({ color, position, ...extra })
const two = [stop('#101010', 0), stop('#2A60E8', 100, { lockColour: true })]
const twelve = Array.from({ length: 12 }, (_, i) => stop('#2A60E8', Math.round(i * 100 / 11), { lockPosition: i % 2 === 0 }))
const mesh = [{ x: 10, y: 20 }, { x: 80, y: 30 }, { x: 40, y: 90 }]
const base = { angle: 160, space: 'oklch', layouts: { mesh: [], centre: { x: 50, y: 50 } }, stops: two, fromLibrary: false }
const off = { mesh: [], centre: { x: 20, y: 70 } }
const kept = two.map((s) => ({ ...s, lockColour: !!s.lockColour, lockPosition: !!s.lockPosition }))
const expected = (type, extra) => ({ stops: kept, angle: 160, type, space: 'oklch', artwork: null, source: 'own', fill: 'plain', strength: 100, ...extra })

describe('the saved gradient', () => {
  const cases = {
    'linear, centre ignored': [{ type: 'Linear', layouts: off }, expected('Linear')],
    'radial off centre': [{ type: 'Radial', layouts: off }, expected('Radial', { artwork: { centre: off.centre } })],
    'conic off centre': [{ type: 'Conic', layouts: off }, expected('Conic', { artwork: { centre: off.centre } })],
    'radial on centre': [{ type: 'Radial' }, expected('Radial')],
    'mesh with its own points': [{ type: 'Mesh', layouts: { mesh, centre: off.centre } }, expected('Mesh', { artwork: { mesh } })],
    'Standard blend': [{ type: 'Linear', space: 'srgb' }, expected('Linear', { space: 'srgb' })],
    'a plain fill is written too': [{ type: 'Linear', fill: 'plain', strength: 40 }, expected('Linear', { strength: 40 })],
    'a fill and its strength': [{ type: 'Linear', fill: 'grain', strength: 60 }, expected('Linear', { fill: 'grain', strength: 60 })],
    'a soft mesh': [{ type: 'Mesh', layouts: { mesh: mesh.map((m) => ({ ...m, soft: true })) } }, expected('Mesh', { artwork: { mesh: mesh.map((m) => ({ ...m, soft: true })) } })],
    'from the gallery': [{ type: 'Linear', fromLibrary: true }, expected('Linear', { source: 'gallery' })],
  }
  for (const [name, [input, want]] of Object.entries(cases)) {
    it(name, () => assert.deepEqual(savedGradient({ ...base, ...input }), want))
  }

  it('keeps all 12 stops with their locks', () => {
    const got = savedGradient({ ...base, type: 'Linear', stops: twelve }).stops
    assert.deepEqual(got, twelve.map((s) => ({ color: s.color, position: s.position, lockColour: false, lockPosition: s.lockPosition })))
  })

  it('going back to Plain replaces the fill the design held', () => {
    const held = { gradient: savedGradient({ ...base, type: 'Linear', fill: 'grain', strength: 60 }) }
    const next = applyDesignPatch(held, { gradient: savedGradient({ ...base, type: 'Linear' }) })
    assert.equal(next.gradient.fill, 'plain')
  })

  it('saving with the patch stores what the working design already holds', () => {
    for (const [input] of Object.values(cases)) {
      const gradient = savedGradient({ ...base, ...input })
      // The page writes the working design; a save then passes the same object as its patch.
      const design = applyDesignPatch({ gradient: { older: 1 }, source: { projectId: 'p' } }, { gradient })
      assert.deepEqual(projectSnapshot(design, { patch: { gradient } }), projectSnapshot(design))
    }
  })
})

describe('a project that never had a gradient', () => {
  it('holds the default gradient, which has no colours, so it does not count as one', () => {
    assert.equal(hasSavedGradient(DEFAULT_DESIGN.gradient), false)
    assert.equal(hasSavedGradient(null), false)
    assert.equal(hasSavedGradient(undefined), false)
    assert.equal(hasSavedGradient({ stops: [] }), false)
  })
  it('counts once its stops have colours, old saves included', () => {
    assert.equal(hasSavedGradient({ stops: two, angle: 135, type: 'Linear' }), true)
  })
})
