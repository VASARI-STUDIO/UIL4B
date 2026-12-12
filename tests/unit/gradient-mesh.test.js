// The Mesh model: the radius rule, the CSS layers, moving between rail stops and
// points, and the 3 to 5 point limits. Pure data, so no browser is needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  meshRadius, meshLayers, meshFromStops, stopsFromMesh, addPoint, removePoint,
  meshColourAt, MESH_SPOTS,
} from '../../src/utils/gradientMesh.js'
import { PRESETS } from '../../src/utils/gradientPresets.js'

// Ids are a counter here so a result never depends on the module's own counter.
const ids = () => { let n = 0; return () => `t${++n}` }

test('the layer radius is 35 at Softness 0, 65 at 60 and 85 at 100', () => {
  assert.equal(meshRadius(0), 35)
  assert.equal(meshRadius(60), 65)
  assert.equal(meshRadius(100), 85)
})

test('a Softness outside 0 to 100, or not a number, is held to the ends', () => {
  assert.equal(meshRadius(-40), 35)
  assert.equal(meshRadius(900), 85)
  assert.equal(meshRadius('x'), 35)
})

test('Saltbush writes one radial layer per point at radius 70, then the base', () => {
  const saltbush = PRESETS.find((p) => p.name === 'Saltbush')
  assert.equal(saltbush.softness, 70)
  assert.equal(
    meshLayers(saltbush),
    'radial-gradient(circle at 20% 25%, #E9E4D6 0%, transparent 70%), '
    + 'radial-gradient(circle at 80% 20%, #B9C2B4 0%, transparent 70%), '
    + 'radial-gradient(circle at 70% 80%, #7E9A86 0%, transparent 70%), '
    + '#5C6F63',
  )
})

test('two stops fill the four spots with the first colour, the second, the second and the first-to-last pick', () => {
  const stops = [{ c: '#111111', p: 0 }, { c: '#EEEEEE', p: 100 }]
  const m = meshFromStops(stops, { nextId: ids() })
  assert.deepEqual(m.points.map((p) => [p.x, p.y]), [[20, 25], [80, 20], [70, 80], [25, 75]])
  assert.deepEqual(MESH_SPOTS, [[20, 25], [80, 20], [70, 80], [25, 75]])
  // i / 3 * 1 rounds to 0, 0 (0.33), 1 (0.67), 1.
  assert.deepEqual(m.points.map((p) => p.c), ['#111111', '#111111', '#EEEEEE', '#EEEEEE'])
  assert.equal(m.base, '#EEEEEE')
  assert.equal(m.softness, 60)
})

test('meshFromStops reads the stops in position order, whatever order they come in', () => {
  const m = meshFromStops([{ c: '#EEEEEE', p: 100 }, { c: '#111111', p: 0 }], { nextId: ids() })
  assert.equal(m.points[0].c, '#111111')
  assert.equal(m.base, '#EEEEEE')
})

test('three points and a base become stops at 0, 33, 67 and 100', () => {
  const points = [{ c: '#111111', x: 10, y: 10 }, { c: '#222222', x: 50, y: 50 }, { c: '#333333', x: 90, y: 90 }]
  const stops = stopsFromMesh(points, '#444444', ids())
  assert.deepEqual(stops.map((s) => s.p), [0, 33, 67, 100])
  assert.deepEqual(stops.map((s) => s.c), ['#111111', '#222222', '#333333', '#444444'])
  assert.deepEqual(stops.map((s) => s.id), ['t1', 't2', 't3', 't4'])
  assert.ok(stops.every((s) => s.a === 1))
})

test('a mesh takes no more than 5 points', () => {
  let points = MESH_SPOTS.map(([x, y], i) => ({ id: `p${i}`, c: '#123456', x, y }))
  points = addPoint(points, { c: '#654321', x: 50, y: 50 }, ids())
  assert.equal(points.length, 5)
  assert.equal(addPoint(points, { c: '#000000', x: 1, y: 1 }, ids()), points)
})

test('a point added off the canvas is held to 0 to 100', () => {
  const points = [{ id: 'a', c: '#111111', x: 1, y: 1 }]
  const added = addPoint(points, { c: '#222222', x: -20, y: 140 }, ids())
  assert.deepEqual([added[1].x, added[1].y], [0, 100])
})

test('a mesh keeps at least 3 points, and an unknown id removes nothing', () => {
  const four = MESH_SPOTS.map(([x, y], i) => ({ id: `p${i}`, c: '#123456', x, y }))
  const three = removePoint(four, 'p1')
  assert.deepEqual(three.map((p) => p.id), ['p0', 'p2', 'p3'])
  assert.equal(removePoint(three, 'p0'), three)
  assert.equal(removePoint(four, 'nope'), four)
})

test('the colour at the centre of a point is that point, when the points do not reach each other', () => {
  const mesh = { points: [{ c: '#E08A1E', x: 20, y: 25 }, { c: '#7A2E2A', x: 80, y: 20 }, { c: '#F1EEE8', x: 40, y: 80 }], base: '#3B1418', softness: 0 }
  assert.equal(meshColourAt(mesh, 20, 25, 400, 300), '#E08A1E')
  assert.equal(meshColourAt(mesh, 80, 20, 400, 300), '#7A2E2A')
  assert.equal(meshColourAt(mesh, 40, 80, 400, 300), '#F1EEE8')
})

test('where points overlap the first sits on top, so only it is exact at its own centre', () => {
  const mesh = { points: [{ c: '#FF0000', x: 30, y: 50 }, { c: '#0000FF', x: 60, y: 50 }], base: '#000000', softness: 100 }
  assert.equal(meshColourAt(mesh, 30, 50), '#FF0000')
  assert.notEqual(meshColourAt(mesh, 60, 50), '#0000FF')
})

test('far from every point the colour is the base', () => {
  const mesh = { points: [{ c: '#FF0000', x: 0, y: 0 }], base: '#101010', softness: 0 }
  assert.equal(meshColourAt(mesh, 100, 100), '#101010')
})
