// The one move from the bookmarks to the dashboard to the tools (src/components/home/move/moveModel.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import { DASH_AT, follow, frameAt, places, settled, toolAt, through, towards, travelFor } from '../../src/components/home/move/moveModel.js'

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
      for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(f.box[k] - last.box[k]) < 44, `the screen's ${k} jumps at ${y}px`)
      // Mutation: bring the dashboard in before the card has gone, or the pane in late.
      assert.ok(!(f.card > 0 && f.dash > 0), `the card and the dashboard show through each other at ${y}px`)
      // Mutation: open Palette before the dashboard has reached its place.
      if (f.slide > 0 && f.slide < 1) assert.deepEqual([f.dash, f.pane.show], [1, 0], `the dashboard does not travel whole at ${y}px`)
      // Mutation: fade either of them. Palette comes up solid over a dashboard that stays until it is covered.
      if (f.slide === 1 && f.pane.show) assert.equal(f.dash, Math.abs(f.pane.y - 52 * f.pane.scale) < 1e-6 ? 0 : 1, `the dashboard and Palette show through each other at ${y}px`)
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

test('every turn of a wheel moves the screen or the line beside the tools, both ways, and nothing rests half-changed', () => {
  const spots = places(WINDOWS[0])
  const looks = (y) => { const { run, box, card, dash, pane, turns, at } = frameAt(follow(y, COUNT), spots, COUNT); return JSON.stringify([run, box, card, dash, pane.show, turns, at, at || pane.show === 1 ? through(y, COUNT).toFixed(2) : 0]) }
  // Mutation: put the long rests back (DASH_AT, REST), or drop the line's own movement.
  // The app the names ran into is the one part that stands still for a turn, before the dashboard.
  for (let y = 0; y + 100 <= END; y += 10) if (follow(y, COUNT) !== follow(60, COUNT) || y >= 160) assert.notEqual(looks(y), looks(y + 100), `nothing moves between ${y}px and ${y + 100}px`)
  for (let y = 0; y <= END; y += 2) {
    const f = frameAt(follow(y, COUNT), spots, COUNT)
    // Mutation: return y from follow.
    assert.ok([f.card, f.dash, f.pane.show, f.bye, f.hello, f.side, f.slide, ...f.turns].every((v) => v === 0 || v === 1), `something is half shown at ${y}px`)
    // Mutation: drop the names' own swap.
    assert.ok(f.run === 0 || f.run === 1, `the names rest part way into the app at ${y}px`)
    // Mutation: return y for the dashboard's growth. Wherever the scroll stops, it is nearly full size.
    if (f.dash) assert.ok(f.dashScale > 0.93 || f.slide === 1, `the dashboard rests at ${f.dashScale} of its size at ${y}px`)
    assert.ok(f.card + f.dash + f.pane.show === 1, `an empty or doubled screen at ${y}px`)
  }
  // Mutation: drop the first line of follow. A stop a fraction of a pixel in has not set the names off.
  assert.equal(follow(0.4, COUNT), 0)
  // Each part comes within four turns of the wheel.
  const stages = [0, DASH_AT, ...Array.from({ length: COUNT }, (_, i) => toolAt(i)), END]
  stages.slice(2).forEach((y, i) => assert.ok(y - stages[i + 1] <= 440, `${y - stages[i + 1]}px to stage ${i + 2}`))
  assert.ok(END <= 2100, `${END}px in all`)
})

test('one turn of a wheel never carries a part past, and four always bring the next', () => {
  const spots = places(WINDOWS[0])
  const stage = (y) => { const f = frameAt(follow(y, COUNT), spots, COUNT); return f.phase === 'tools' ? 2 + f.at : f.dash ? 1 : 0 }
  for (const turn of [100, 53, 120]) for (let from = 0; from < turn; from += 1) {
    const turns = [0, 0, 0, 0, 0, 0]
    for (let y = from; y < END; y += turn) turns[stage(y)] += 1
    // Mutation: put REST back to 80, GROW_GO to 120, or the slide back to 380.
    turns.forEach((n, i) => assert.ok(n * turn >= 200 && (n - 1) * turn < 400, `part ${i} lasts ${n} turns of ${turn}px from ${from}px`))
  }
})

test('the dashboard\'s heading never shows beside the tools', () => {
  const spots = places(WINDOWS[0])
  for (let y = 0; y <= END; y += 2) {
    const f = frameAt(y, spots, COUNT)
    assert.ok(f.hello === 0 || f.side === 0, `the heading and the list are both up at ${y}px`)
    if (f.slide > 0.35) assert.equal(f.hello, 0, `the heading is still up as the dashboard goes aside, at ${y}px`)
  }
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
