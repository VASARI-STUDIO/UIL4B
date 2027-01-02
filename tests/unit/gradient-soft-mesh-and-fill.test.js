// A mesh made now fades softly and carries that in its points; one made before keeps the straight fade
// it was saved, shared or published with. The fill style travels with the gradient: in its link, in
// undo, and (for Grain) in the copied CSS.
//
// MUTATIONS (each turns the tests named red):
//   cleanMeshLayout dropping `soft`             -> "a save keeps the mark", "a link carries"
//   meshBackground always drawing the soft fade -> "an unmarked mesh draws exactly"
//   meshInkSamples keeping the straight fade    -> "text contrast reads the soft fade"
//   grainCssText blending every layer           -> "Grain is the first layer"
//   sameLook ignoring the fill                  -> "a fill change is a step"
import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanMeshLayout, meshBackground, meshInkSamples, meshPaint, newMeshLayout, MESH_TABLE } from '../../src/utils/gradientPreviewStyles.js'
import { gradientCssText, grainCssText, grainTile } from '../../src/utils/gradientExport.js'
import { gradientToolUrl, decodeGradientParams } from '../../src/data/gradientGallery.js'
import { sameLook, snapshotLook } from '../../src/utils/gradientHistory.js'
import { PRESETS, OPENING_GRADIENT } from '../../src/data/gradientPresets.js'

const stops = [{ color: '#101830', position: 0 }, { color: '#FFFFFF', position: 100 }]
const point = { x: 20, y: 24, size: 100, color: '#AAAAAA' }

test('an unmarked mesh draws exactly the line it always did', () => {
  assert.equal(meshBackground([point]), 'radial-gradient(ellipse 95% 104% at 20% 24%, #AAAAAA 0 25%, transparent 100%)')
  assert.doesNotMatch(meshPaint(stops, true, [{ x: 1, y: 2, size: 50 }]), /#[0-9A-F]{8}/)
})

test('a soft point eases out in steps to its own clear colour', () => {
  assert.equal(meshBackground([{ ...point, soft: true }]),
    'radial-gradient(ellipse 95% 104% at 20% 24%, #AAAAAA 0 25%, #AAAAAAD1 44%, #AAAAAA75 63%, #AAAAAA24 81%, #AAAAAA00 100%)')
})

test('a save keeps the mark, and one soft point makes the whole mesh soft', () => {
  assert.deepEqual(cleanMeshLayout([{ x: 1, y: 2, size: 50, soft: true }]), [{ x: 1, y: 2, size: 50, soft: true }])
  assert.deepEqual(cleanMeshLayout([{ x: 1, y: 2, size: 50, soft: 'yes' }]), [{ x: 1, y: 2, size: 50 }])
  assert.equal(meshPaint(stops, true, [null, { x: 1, y: 2, size: 50, soft: true }]).match(/00 100%\)/g).length, 2)
})

test('a new mesh starts soft on the fixed table, and placed points are left as they are', () => {
  assert.deepEqual(newMeshLayout([]), MESH_TABLE.map(([x, y]) => ({ x, y, size: 100, soft: true })))
  const old = [{ x: 1, y: 2, size: 50 }]
  assert.equal(newMeshLayout(old), old)
})

test('text contrast reads the soft fade, which holds its colour longer near the core', () => {
  const box = { x: 0.55, y: 0.2, w: 0.02, h: 0.02 }
  const at = (soft) => meshInkSamples({ points: [{ ...point, color: '#FFFFFF', ...(soft && { soft }) }], ground: '#000000' }, box)[0]
  assert.notDeepEqual(at(true), at(false))
})

test('a link carries the soft mesh and the fill, and an old link has neither', () => {
  const g = OPENING_GRADIENT
  const back = decodeGradientParams(new URL(gradientToolUrl({ ...g, gi: g.space, sp: JSON.stringify(g.mesh) }), 'https://x.test').searchParams)
  assert.equal(back.fill, 'grain')
  assert.equal(back.strength, 100)
  const plain = decodeGradientParams(new URL(gradientToolUrl({ type: 'Linear', angle: 90, stops }), 'https://x.test').searchParams)
  assert.equal(plain.fill, undefined)
  for (const bad of ['grain', 'nope-50', 'plain-100', 'grain-x']) {
    const url = new URL(gradientToolUrl({ type: 'Linear', angle: 90, stops }), 'https://x.test')
    url.searchParams.set('fx', bad)
    assert.equal(decodeGradientParams(url.searchParams).fill, undefined, bad)
  }
})

test('every preset fits the 2048 characters a shared address may take', () => {
  for (const p of PRESETS) assert.ok(gradientToolUrl({ ...p, gi: p.space, sp: p.mesh && JSON.stringify(p.mesh) }).length < 2000, p.n)
})

test('a fill change is a step for undo, and the snapshot holds it', () => {
  const look = { stops, type: 'Linear', angle: 90, space: 'oklch', fill: 'grain', strength: 100 }
  assert.equal(sameLook(snapshotLook(look), snapshotLook({ ...look, strength: 40 })), false)
  assert.equal(sameLook(snapshotLook(look), snapshotLook({ ...look, fill: 'satin' })), false)
  assert.equal(snapshotLook(look).fill, 'grain')
})

test('Grain is the first layer, laid over the gradient alone', () => {
  const g = OPENING_GRADIENT
  const [paint, blend] = grainCssText(g.type, g.angle, g.stops, g.space, g.mesh, g.centre, 100).split('\n')
  assert.ok(paint.startsWith('background: url("data:image/svg+xml,'))
  assert.ok(paint.includes(gradientCssText(g.type, g.angle, g.stops, g.space, g.mesh, g.centre).replace('background: ', '')))
  assert.equal(blend, `background-blend-mode: overlay${', normal'.repeat(6)};`)
  // With an OKLCH line there is a plain sRGB fallback first; the noise goes on the last line only.
  const linear = grainCssText('Linear', 90, stops, 'oklch').split('\n')
  assert.equal(linear.length, 3)
  assert.match(linear[0], /^background: linear-gradient/)
  assert.equal(linear[2], 'background-blend-mode: overlay, normal;')
})

test('the noise is one safe address whose strength is in its own transparency', () => {
  for (const [strength, alpha] of [[100, '0.42'], [50, '0.21']]) {
    const tile = grainTile(strength)
    assert.match(tile, new RegExp(`slope='${alpha}'`))
    assert.doesNotMatch(tile.slice(5, -2), /[#<>"\n]/)
  }
  assert.equal(grainCssText('Linear', 90, stops, 'srgb', undefined, undefined, 0), gradientCssText('Linear', 90, stops, 'srgb'))
})
