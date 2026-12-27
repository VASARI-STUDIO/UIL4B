// The one move from the bookmarks to the dashboard to the tools (src/components/home/move/moveModel.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import { DASH_AT, frameAt, places, settled, toolAt, towards, travelFor } from '../../src/components/home/move/moveModel.js'

const COUNT = 4
const WINDOWS = [
  { width: 1376, room: 780, top: 90, card: { w: 360, h: 420 }, stageH: 640, dashH: 640, wide: true },
  { width: 704, room: 900, top: 90, card: { w: 360, h: 420 }, stageH: 700, dashH: 640, wide: false },
]
const END = travelFor(COUNT)
const inside = (box, w) => box.x >= -0.5 && box.x + box.w <= w.width + 0.5 && box.y + w.top >= -0.5 && box.y + w.top + box.h <= w.room + 0.5

for (const w of WINDOWS) {
  const spots = places(w)
  const at = (y) => frameAt(y, spots, COUNT)

  test(`${w.width} wide: the screen never jumps, leaves the window or goes blank`, () => {
    let last = at(0)
    for (let y = 0; y <= END; y += 4) {
      const f = at(y)
      assert.ok(inside(f.box, w), `the screen leaves the window at ${y}px: ${JSON.stringify(f.box)}`)
      for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(f.box[k] - last.box[k]) < 14, `the screen's ${k} jumps at ${y}px`)
      // Mutation: bring the dashboard in before the card has gone, or the pane in late.
      assert.ok(!(f.card > 0 && f.dash > 0), `the card and the dashboard show through each other at ${y}px`)
      // Mutation: open Palette before the dashboard has reached its place.
      if (f.slide > 0 && f.slide < 1) assert.deepEqual([f.dash, f.pane.show], [1, 0], `the dashboard does not travel whole at ${y}px`)
      // Mutation: bring Palette in after the dashboard has gone, or the two in together.
      if (f.slide === 1) assert.ok(f.dash + f.pane.show > 0.2 && f.dash * f.pane.show < 0.1, `the screen is empty or doubled at ${y}px: ${f.dash} ${f.pane.show}`)
      assert.ok(f.side === 0 || f.bye === 0, `both headings' words are up at ${y}px`)
      last = f
    }
  })

  test(`${w.width} wide: the tools come one after another and each rests whole`, () => {
    for (let i = 0; i < COUNT; i++) {
      const f = at(toolAt(i))
      assert.equal(f.phase, 'tools')
      assert.equal(f.at, i)
      assert.deepEqual(f.turns, Array.from({ length: COUNT }, (_, j) => (j <= i ? 1 : 0)))
      assert.equal(f.side, 1)
      assert.deepEqual([f.pane.show, f.dash], [1, 0])
    }
    const seen = []
    for (let y = 0; y <= END; y += 4) { const f = at(y); if (f.phase === 'tools' && seen.at(-1) !== f.at) seen.push(f.at) }
    assert.deepEqual(seen, [0, 1, 2, 3])
  })
}

test('on a wide window the tools stand on the right, a little over half', () => {
  const { tool } = places(WINDOWS[0])
  assert.equal(Math.round(tool.w), Math.round(1376 * .55))
  assert.equal(Math.round(tool.x + tool.w), 1376)
})

test('with reduced motion every scroll position is a whole rest, in order', () => {
  const spots = places(WINDOWS[0])
  const rests = new Set()
  let last = -1
  for (let y = 0; y <= END; y += 4) {
    const run = settled(y, COUNT)
    const s = run < DASH_AT ? 0 : run // reduced motion draws the names' run at its start
    assert.ok(s >= last, `the steps go backwards at ${y}px`)
    last = s
    rests.add(s)
    const f = frameAt(s, spots, COUNT)
    assert.ok(f.turns.every((t) => t === 0 || t === 1) && [0, 1].includes(f.slide) && [0, 1].includes(f.grow), `half a move at ${y}px`)
  }
  assert.deepEqual([...rests], [0, DASH_AT, toolAt(0), toolAt(1), toolAt(2), toolAt(3)])
})

test('a change between rests always plays to its end, both ways, however far the scroll went', () => {
  const rests = [0, DASH_AT, ...Array.from({ length: COUNT }, (_, i) => toolAt(i))]
  for (const from of rests) for (const goal of rests) {
    let y = from
    let ms = 0
    while (y !== goal && ms < 3000) {
      const next = towards(y, goal, 16, COUNT)
      assert.ok(goal > from ? next > y : next < y, `it stops at ${y} between ${from} and ${goal}`)
      y = next
      ms += 16
    }
    assert.ok(ms < 1700, `${from} to ${goal} takes ${ms}ms`)
  }
})
