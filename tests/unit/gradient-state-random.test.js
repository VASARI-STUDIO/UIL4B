// A Random roll of a use-first gradient state: the hue, tone and stop-count rules,
// how locks and Keep shape hold, and that the input is never changed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { rollRandomState, outOfBlue, mulberry32, RANDOM_STOPS } from '../../src/utils/gradientRandom.js'
import { hexToOklchRaw } from '../../src/components/tool/oklch.js'

const SEEDS = 150
const stop = (id, c, p) => ({ id, c, p, a: 1 })
const start = (over = {}) => ({
  name: 'Kelp', type: 'linear', angle: 180, cx: 50, cy: 50, shape: 'ellipse', reach: 'farthest-corner', blend: 'oklch',
  stops: [stop('s1', '#0E2A24', 0), stop('s2', '#3E6B4A', 100)], points: [], base: '#000000', softness: 60,
  grain: 'off', sel: 's1', locks: [], keep: false, ...over,
})
const meshStart = (over = {}) => ({
  ...start(), type: 'mesh', name: 'Saltbush', base: '#5C6F63', sel: 'p1',
  points: [{ id: 'p1', c: '#E9E4D6', x: 20, y: 25 }, { id: 'p2', c: '#B9C2B4', x: 80, y: 20 }, { id: 'p3', c: '#7E9A86', x: 70, y: 80 }],
  ...over,
})
const colours = (s) => (s.type === 'mesh' ? [...s.points.map((p) => p.c), s.base] : s.stops.map((x) => x.c))
const rolls = (state, options, n = SEEDS) => Array.from({ length: n }, (_, i) => rollRandomState(state, options, mulberry32(i + 1)))

test('without a base colour no coloured stop lands in the blue or violet band', () => {
  for (const hue of ['any', 'warm', 'earth', 'cool']) {
    for (const s of rolls(start(), { hue, stops: 4, use: 'css' })) {
      for (const c of colours(s)) {
        const [, C, H] = hexToOklchRaw(c)
        if (C > 0.03) assert.ok(H < 200 || H > 300, `${hue}: ${c} has hue ${H.toFixed(1)}`)
      }
    }
  }
})

test('a Mono roll has no stop with real chroma', () => {
  for (const s of rolls(start(), { hue: 'mono', stops: 4, use: 'css' })) {
    for (const c of colours(s)) assert.ok(hexToOklchRaw(c)[1] < 0.03, c)
  }
})

test('Pale stops are light and Deep stops are dark', () => {
  for (const s of rolls(start(), { tone: 'pale', stops: 3, use: 'css' })) {
    for (const c of colours(s)) assert.ok(hexToOklchRaw(c)[0] >= 0.75, `pale ${c}`)
  }
  for (const s of rolls(start(), { tone: 'deep', stops: 3, use: 'css' })) {
    for (const c of colours(s)) assert.ok(hexToOklchRaw(c)[0] <= 0.5, `deep ${c}`)
  }
})

test('a base colour becomes the first colour, in capitals, on every roll', () => {
  for (const s of rolls(start({ keep: true }), { base: '#a0522d', stops: 3, use: 'css' }, 20)) {
    assert.equal(s.stops[0].c, '#A0522D')
  }
})

test('a roll asks for 2 to 4 stops: a request for 6 gives 4, and for 1 gives 2', () => {
  assert.deepEqual(RANDOM_STOPS, { min: 2, max: 4 })
  for (const s of rolls(start({ keep: true }), { stops: 6, use: 'css' }, 20)) assert.equal(s.stops.length, 4)
  for (const s of rolls(start({ keep: true }), { stops: 1, use: 'css' }, 20)) assert.equal(s.stops.length, 2)
})

test('an icon takes no more than 3 stops, whatever was asked for', () => {
  for (const s of rolls(start(), { stops: 6, use: 'icon' }, 20)) assert.equal(s.stops.length, 3)
})

test('stops stay in order and inside 0 to 100, with the ends on 0 and 100', () => {
  for (const s of rolls(start(), { stops: 4, use: 'css' })) {
    const ps = s.stops.map((x) => x.p)
    assert.deepEqual(ps, [...ps].sort((a, b) => a - b))
    assert.equal(ps[0], 0)
    assert.equal(ps[ps.length - 1], 100)
  }
})

test('a Conic of 2 stops becomes 3, and its last stop repeats its first so the seam closes', () => {
  const conic = start({ type: 'conic', keep: true })
  for (const s of rolls(conic, { stops: 2, use: 'css' }, 20)) {
    assert.equal(s.type, 'conic')
    assert.equal(s.stops.length, 3)
    assert.equal(s.stops[2].c, s.stops[0].c)
  }
})

test('a locked stop comes back exactly as it was', () => {
  const state = start({
    stops: [stop('s1', '#0E2A24', 0), stop('s2', '#E08A1E', 40), stop('s3', '#3E6B4A', 100)], locks: ['s2'],
  })
  for (const s of rolls(state, { stops: 3, use: 'css' }, 40)) {
    assert.deepEqual(s.stops.find((x) => x.id === 's2'), stop('s2', '#E08A1E', 40))
  }
})

test('a locked stop is kept even when the request is for fewer stops', () => {
  const state = start({
    stops: [stop('s1', '#0E2A24', 0), stop('s2', '#E08A1E', 40), stop('s3', '#3E6B4A', 70), stop('s4', '#B9C2B4', 100)],
    locks: ['s1', 's2', 's3'],
  })
  const s = rollRandomState(state, { stops: 2, use: 'css' }, mulberry32(3))
  for (const id of ['s1', 's2', 's3']) assert.ok(s.stops.some((x) => x.id === id), id)
})

test('the stops that are not locked keep their old ids, in position order', () => {
  const state = start({ stops: [stop('a', '#0E2A24', 0), stop('b', '#7A2E2A', 50), stop('c', '#3E6B4A', 100)] })
  const s = rollRandomState(state, { stops: 3, use: 'css' }, mulberry32(7))
  assert.deepEqual(s.stops.map((x) => x.id), ['a', 'b', 'c'])
})

test('a new stop gets an id from the id source, and the selection moves if its stop is gone', () => {
  const state = start({ sel: 'gone', keep: true })
  let n = 0
  const s = rollRandomState(state, { stops: 4, use: 'css' }, mulberry32(5), () => `new${++n}`)
  assert.deepEqual(s.stops.map((x) => x.id), ['s1', 's2', 'new1', 'new2'])
  assert.equal(s.sel, 's1')
  assert.equal(rollRandomState(start({ sel: 's2' }), { stops: 2, use: 'css' }, mulberry32(5)).sel, 's2')
})

test('Keep shape holds the type, angle and centre, and only the colours change', () => {
  const state = start({ type: 'radial', angle: 135, cx: 30, cy: 70, keep: true })
  for (const s of rolls(state, { stops: 3, use: 'css' }, 40)) {
    assert.deepEqual([s.type, s.angle, s.cx, s.cy], ['radial', 135, 30, 70])
  }
})

test('without Keep shape the angle moves in 5 degree steps and the centre stays mid-canvas', () => {
  for (const s of rolls(start(), { stops: 3, use: 'css' }, 60)) {
    assert.equal(s.angle % 5, 0)
    assert.ok(s.cx >= 25 && s.cx <= 75 && s.cy >= 25 && s.cy <= 75)
  }
})

test('a roll never turns a type into one the use does not take', () => {
  for (const s of rolls(start(), { stops: 3, use: 'hero' }, 100)) assert.ok(['linear', 'radial'].includes(s.type), s.type)
  for (const s of rolls(start(), { stops: 3, use: 'app' }, 100)) assert.equal(s.type, 'linear')
})

test('a Mesh keeps its points and their ids, and Keep shape holds their positions', () => {
  const state = meshStart({ keep: true })
  for (const s of rolls(state, { use: 'post' }, 30)) {
    assert.deepEqual(s.points.map((p) => [p.id, p.x, p.y]), [['p1', 20, 25], ['p2', 80, 20], ['p3', 70, 80]])
    assert.notDeepEqual(colours(s), colours(state))
  }
})

test('without Keep shape a Mesh point moves by at most 14 and stays 8 to 92 from the edge', () => {
  for (const s of rolls(meshStart(), { use: 'post' }, 60)) {
    s.points.forEach((p, i) => {
      const was = meshStart().points[i]
      assert.ok(Math.abs(p.x - was.x) <= 14 && Math.abs(p.y - was.y) <= 14)
      assert.ok(p.x >= 8 && p.x <= 92 && p.y >= 8 && p.y <= 92)
    })
  }
})

test('a locked Mesh point is returned as it was', () => {
  const state = meshStart({ locks: ['p2'] })
  for (const s of rolls(state, { use: 'post' }, 30)) assert.deepEqual(s.points[1], state.points[1])
})

test('the same seed gives the same roll, and the input state is not changed', () => {
  const state = start({ locks: ['s1'] })
  const before = JSON.parse(JSON.stringify(state))
  const ids = () => { let n = 0; return () => `n${++n}` }
  const a = rollRandomState(state, { stops: 3, use: 'css' }, mulberry32(11), ids())
  const b = rollRandomState(state, { stops: 3, use: 'css' }, mulberry32(11), ids())
  assert.deepEqual(a, b)
  assert.deepEqual(state, before)
  const m = meshStart()
  const mBefore = JSON.parse(JSON.stringify(m))
  rollRandomState(m, { use: 'post' }, mulberry32(11))
  assert.deepEqual(m, mBefore)
})

test('the rolled state is named Random', () => {
  assert.equal(rollRandomState(start(), { use: 'css' }, mulberry32(1)).name, 'Random')
})

test('outOfBlue leaves cool and warm hues alone and moves the blue band to its nearer edge', () => {
  assert.equal(outOfBlue(100), 100)
  assert.equal(outOfBlue(195), 195)
  assert.equal(outOfBlue(250), 192)
  assert.equal(outOfBlue(267), 192)
  assert.equal(outOfBlue(268), 8)
  assert.equal(outOfBlue(300), 8)
  assert.equal(outOfBlue(339), 8)
  assert.equal(outOfBlue(340), 340)
  assert.equal(outOfBlue(-20), 340)
})
