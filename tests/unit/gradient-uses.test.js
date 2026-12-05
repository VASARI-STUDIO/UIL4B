// The use-first capability model: a type row and a use row merge into one row a
// panel renders from. Pure data, so no browser is needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TYPES, USES, USE_ORDER, PNG_SIZES, STOP_LIMITS, POINT_LIMITS,
  capsFor, coerceType, PRO_FEATURES, pressOutcome,
} from '../../src/utils/gradientCapabilities.js'

test('there are six uses in order and four types', () => {
  assert.deepEqual(USE_ORDER, ['hero', 'app', 'post', 'icon', 'wall', 'css'])
  assert.deepEqual(TYPES, ['linear', 'radial', 'conic', 'mesh'])
  assert.deepEqual(Object.keys(USES).sort(), [...USE_ORDER].sort())
})

test('Mesh is allowed in post, wallpaper and CSS only', () => {
  assert.deepEqual(USE_ORDER.filter((u) => USES[u].types.includes('mesh')), ['post', 'wall', 'css'])
  for (const u of ['hero', 'app', 'icon']) assert.equal(capsFor('mesh', u).allowed, false, u)
  for (const u of ['post', 'wall', 'css']) assert.equal(capsFor('mesh', u).allowed, true, u)
})

test('Conic is allowed in CSS only, and App screen takes Linear only', () => {
  assert.deepEqual(USE_ORDER.filter((u) => USES[u].types.includes('conic')), ['css'])
  assert.deepEqual(USES.app.types, ['linear'])
})

test('stops run 2 to 8, an icon 2 to 3, and a mesh has points 3 to 5 instead of a rail', () => {
  assert.deepEqual(STOP_LIMITS, { min: 2, max: 8 })
  assert.deepEqual(POINT_LIMITS, { min: 3, max: 5 })
  assert.deepEqual(capsFor('linear', 'hero').stops, { min: 2, max: 8 })
  assert.deepEqual(capsFor('radial', 'icon').stops, { min: 2, max: 3 })
  assert.equal(capsFor('mesh', 'post').stops, null)
  assert.deepEqual(capsFor('mesh', 'post').points, { min: 3, max: 5 })
  assert.equal(capsFor('linear', 'post').points, null)
})

test('the angle label, centre, shape and reach follow the type (shown in CSS only)', () => {
  assert.equal(capsFor('linear', 'css').angle, 'Angle')
  assert.equal(capsFor('conic', 'css').angle, 'Start angle')
  assert.equal(capsFor('radial', 'css').angle, false)
  assert.equal(capsFor('mesh', 'css').angle, false)
  assert.deepEqual(TYPES.filter((t) => capsFor(t, 'css').centre), ['radial', 'conic'])
  assert.deepEqual(TYPES.filter((t) => capsFor(t, 'css').shape), ['radial'])
  assert.deepEqual(TYPES.filter((t) => capsFor(t, 'css').reach), ['radial'])
  assert.deepEqual(TYPES.filter((t) => capsFor(t, 'css').softness), ['mesh'])
})

test('Blend is Perceived or Standard, except Mesh, which is always Perceived', () => {
  assert.equal(capsFor('linear', 'css').blend, 'both')
  assert.equal(capsFor('mesh', 'css').blend, 'perceived')
  // A use that does not list the Blend control never shows it.
  assert.equal(capsFor('linear', 'hero').blend, false)
})

test('Tailwind is not offered for Mesh and SVG only for Linear and Radial', () => {
  assert.deepEqual(TYPES.filter((t) => capsFor(t, 'css').exports.tailwind), ['linear', 'radial', 'conic'])
  assert.deepEqual(TYPES.filter((t) => capsFor(t, 'css').exports.svg), ['linear', 'radial'])
  assert.deepEqual(TYPES.filter((t) => capsFor(t, 'css').exports.png), TYPES)
  assert.deepEqual(TYPES.filter((t) => capsFor(t, 'css').exports.cssVar), TYPES)
})

test('Mesh CSS is labelled "Close match"', () => {
  assert.equal(capsFor('mesh', 'css').exports.cssLabel, 'Close match')
  assert.equal(capsFor('linear', 'css').exports.cssLabel, 'Copy CSS')
})

test('each use shows its own extra controls', () => {
  assert.equal(capsFor('linear', 'hero').textSide, true)
  assert.equal(capsFor('linear', 'css').textSide, false)
  assert.equal(capsFor('linear', 'app').wash, true)
  assert.equal(capsFor('linear', 'post').wash, false)
  assert.equal(capsFor('linear', 'post').headline, true)
  assert.equal(capsFor('linear', 'icon').mark, true)
  assert.equal(capsFor('linear', 'icon').headline, false)
  assert.equal(capsFor('mesh', 'post').softness, true)
  assert.equal(capsFor('linear', 'post').softness, false)
  assert.equal(capsFor('mesh', 'wall').softness, true)
  assert.equal(capsFor('linear', 'hero').grain, true)
  assert.equal(capsFor('linear', 'icon').grain, false)
  assert.equal(capsFor('linear', 'app').typePicker, false)
  assert.equal(capsFor('linear', 'hero').typePicker, true)
})

test('the panel footer is the use\'s one export', () => {
  assert.deepEqual(capsFor('linear', 'hero').footer, { id: 'css', label: 'Copy CSS' })
  assert.deepEqual(capsFor('linear', 'app').footer, { id: 'cssvar', label: 'Copy CSS variable' })
  assert.deepEqual(capsFor('linear', 'post').footer, { id: 'png', label: 'Download PNG 1080 x 1350' })
  assert.deepEqual(capsFor('linear', 'icon').footer, { id: 'png', label: 'Download PNG 1024 x 1024' })
  assert.deepEqual(capsFor('mesh', 'wall').footer, { id: 'png', label: 'Download PNG 1170 x 2532' })
  assert.deepEqual(PNG_SIZES.wall[1].slice(0, 2), [1920, 1080])
})

test('Hero starts on Kelp and App on Verdigris; every use names a start and a scene size', () => {
  assert.equal(USES.hero.start, 'Kelp')
  assert.equal(USES.app.start, 'Verdigris')
  for (const u of USE_ORDER) {
    assert.ok(USES[u].start, `${u} start`)
    assert.equal(capsFor('linear', u).start, USES[u].start)
    assert.equal(capsFor('linear', u).px.length, 2)
  }
})

test('an unknown type reads as linear and an unknown use as CSS only', () => {
  assert.equal(capsFor('spiral', 'hero').type, 'linear')
  assert.equal(capsFor('linear', 'nowhere').use, 'css')
  assert.equal(capsFor('conic', 'nowhere').allowed, true)
})

test('coerceType moves a type the use does not take to Linear, else the use\'s first type', () => {
  assert.equal(coerceType('mesh', 'hero'), 'linear')
  assert.equal(coerceType('conic', 'post'), 'linear')
  assert.equal(coerceType('radial', 'app'), 'linear')
  assert.equal(coerceType('mesh', 'wall'), 'mesh')
  assert.equal(coerceType('conic', 'css'), 'conic')
})

test('mesh, grain, PNG scale and fill style are Pro features with their own gates', () => {
  for (const f of ['mesh', 'grain', 'pngScale', 'fillStyle']) {
    assert.ok(PRO_FEATURES[f].gate, `${f} has a gate`)
    assert.equal(pressOutcome(f, false), 'prompt', f)
    assert.equal(pressOutcome(f, true), 'apply', f)
  }
  const gates = Object.values(PRO_FEATURES).map((p) => p.gate)
  assert.ok(gates.includes('gradient-guided'), 'the existing gates are kept')
})
