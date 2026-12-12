import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gradientReducer, initGradient, HISTORY_LIMIT } from '../../src/components/gradient/useGradientState.js'
import { PRESETS } from '../../src/utils/gradientPresets.js'

const run = (root, ...actions) => actions.reduce(gradientReducer, root)
const cur = (root) => root.states[root.use]

function withStops(root, n) {
  let r = root
  while (cur(r).stops.length > n) r = gradientReducer(r, { type: 'removeStop', id: cur(r).stops.at(-1).id })
  let i = 0
  while (cur(r).stops.length < n) r = gradientReducer(r, { type: 'addStop', pos: 10 + i * 7, id: `t${i++}` })
  return r
}

test('undo then redo returns the same state', () => {
  const a = initGradient({ use: 'hero' })
  const b = gradientReducer(a, { type: 'setAngle', value: 33 })
  assert.equal(cur(b).angle, 33)
  const u = gradientReducer(b, { type: 'undo' })
  assert.deepEqual(cur(u), cur(a))
  const r = gradientReducer(u, { type: 'redo' })
  assert.deepEqual(cur(r), cur(b))
  assert.equal(gradientReducer(a, { type: 'undo' }), a, 'undo with no past is a no-op')
})

test('a burst of changes with one key is one undo step', () => {
  const a = initGradient({ use: 'hero' })
  const b = run(a,
    { type: 'setAngle', value: 10, key: 'drag1' },
    { type: 'setAngle', value: 20, key: 'drag1' },
    { type: 'setAngle', value: 30, key: 'drag1' })
  assert.equal(b.hist.hero.past.length, 1)
  assert.deepEqual(cur(gradientReducer(b, { type: 'undo' })), cur(a))
  const c = gradientReducer(b, { type: 'setAngle', value: 40, key: 'drag2' })
  assert.equal(c.hist.hero.past.length, 2, 'a new key starts a new step')
})

test('a new edit clears redo, and history is capped', () => {
  let r = initGradient({ use: 'hero' })
  r = run(r, { type: 'setAngle', value: 5 }, { type: 'undo' })
  assert.equal(r.hist.hero.future.length, 1)
  r = gradientReducer(r, { type: 'setAngle', value: 6 })
  assert.equal(r.hist.hero.future.length, 0)
  for (let i = 0; i < HISTORY_LIMIT + 20; i++) r = gradientReducer(r, { type: 'setAngle', value: (i % 300) + 7 })
  assert.equal(r.hist.hero.past.length, HISTORY_LIMIT)
})

test('removeStop is a no-op at two stops', () => {
  const r = withStops(initGradient({ use: 'hero' }), 2)
  assert.equal(cur(r).stops.length, 2)
  const after = gradientReducer(r, { type: 'removeStop', id: cur(r).stops[0].id })
  assert.equal(after, r)
})

test('addStop stops at the use cap', () => {
  const r = withStops(initGradient({ use: 'hero' }), 8)
  assert.equal(cur(r).stops.length, 8)
  assert.equal(gradientReducer(r, { type: 'addStop', pos: 50, id: 'over' }), r)
})

test('mesh keeps at least three points and at most five', () => {
  let r = run(initGradient({ use: 'post' }), { type: 'setType', value: 'mesh', ids: ['m1', 'm2', 'm3', 'm4', 'm5'] })
  assert.equal(cur(r).type, 'mesh')
  while (cur(r).points.length > 3) r = gradientReducer(r, { type: 'removeStop', id: cur(r).points.at(-1).id })
  assert.equal(gradientReducer(r, { type: 'removeStop', id: cur(r).points[0].id }), r, 'no-op at 3')
  let i = 0
  while (cur(r).points.length < 5) r = gradientReducer(r, { type: 'addPoint', x: 20, y: 30, c: '#112233', id: `p${i++}` })
  assert.equal(gradientReducer(r, { type: 'addPoint', x: 50, y: 50, c: '#445566', id: 'over' }), r, 'no-op at 5')
})

test('setGrain takes off, fine and coarse only', () => {
  let r = initGradient({ use: 'hero' })
  for (const g of ['fine', 'coarse', 'off']) {
    r = gradientReducer(r, { type: 'setGrain', value: g })
    assert.equal(cur(r).grain, g)
  }
  assert.equal(gradientReducer(r, { type: 'setGrain', value: 'heavy' }), r)
})

test('applyPreset keeps the text side and grain', () => {
  let r = run(initGradient({ use: 'hero' }), { type: 'setGrain', value: 'fine' })
  const side = cur(r).textSide
  const other = ['left', 'right', 'centre'].find((s) => s !== side) || side
  r = gradientReducer(r, { type: 'setUseOption', name: 'textSide', value: other })
  const keptSide = cur(r).textSide
  const preset = PRESETS.find((p) => p.type !== 'mesh' && p.type !== 'Mesh') || PRESETS[0]
  r = gradientReducer(r, { type: 'applyPreset', preset, ids: ['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8'] })
  assert.equal(cur(r).textSide, keptSide)
  assert.equal(cur(r).grain, 'fine')
})

test('history is kept per use', () => {
  let r = run(initGradient({ use: 'hero' }), { type: 'setAngle', value: 12 }, { type: 'setUse', use: 'post' })
  assert.equal(gradientReducer(r, { type: 'undo' }), r, 'post has no past')
  r = run(r, { type: 'setUse', use: 'hero' }, { type: 'undo' })
  assert.notEqual(cur(r).angle, 12)
})
