import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { DRIFT, LEAVING, driftingDown, makeTrail, turnedDown } from '../../src/components/nav/menuAim.js'
import { stillOf, stripOf } from '../../src/utils/toolArt.js'

const headingAlong = (...points) => {
  const trail = makeTrail()
  points.forEach(([x, y]) => trail.add(x, y))
  return trail.heading()
}

test('going across to a name and down into its menu is a turn', () => {
  const into = headingAlong([300, 28], [270, 28])
  assert.equal(turnedDown(into, headingAlong([180, 28], [180, 44], [182, 60])), true)
  // Down and a little to the side, the way a hand does it.
  assert.equal(turnedDown(into, headingAlong([180, 28], [195, 44], [212, 62])), true)
})

test('crossing a name on one straight line to a far picture is not', () => {
  const line = headingAlong([180, 28], [240, 42])
  assert.equal(turnedDown(line, headingAlong([240, 42], [320, 60])), false)
  const steep = headingAlong([180, 10], [200, 30])
  assert.equal(turnedDown(steep, headingAlong([200, 30], [230, 60])), false)
})

test('coming up from a menu to a name and going back down is a turn, but brushing its edge is not', () => {
  const up = headingAlong([400, 120], [280, 50])
  const down = headingAlong([270, 28], [274, 60])
  assert.equal(turnedDown(up, down, true), true)
  assert.equal(turnedDown(up, down, false), false)
  // Along the bar and low on the name is still going to it.
  assert.equal(turnedDown(headingAlong([190, 44], [270, 44]), down, false), true)
})

test('a turn made in the last few pixels of a name is still read', () => {
  const trail = makeTrail()
  ;[[260, 44], [274, 44], [274, 47], [274, 50], [275, 51]].forEach(([x, y]) => trail.add(x, y))
  const into = headingAlong([240, 44], [260, 44])
  assert.equal(turnedDown(into, trail.heading(LEAVING), false), true)
  assert.equal(turnedDown(into, trail.heading(), false), false)
})

test('a slow shallow line down is told from moving along the names', () => {
  const line = (slope) => { const trail = makeTrail(); for (let x = 0; x <= 60; x += 2) trail.add(200 + x, 28 + Math.round(x * slope)); return trail.heading(DRIFT) }
  assert.equal(driftingDown(line(0.11)), true)
  assert.equal(driftingDown(line(0)), false)
  assert.equal(driftingDown(line(-0.2)), false)
  assert.equal(driftingDown(null), false)
})

test('too little travel is no heading', () => {
  assert.equal(headingAlong([10, 10], [12, 11]), null)
  assert.equal(turnedDown(null, { dx: 0, dy: 20 }), false)
})

test('a menu picture is fetched at the size it is shown', () => {
  assert.match(stripOf('palette', 1), /-256\.avif$/)
  assert.match(stripOf('palette', 1.25), /-256\.avif$/)
  assert.match(stripOf('palette', 1.5), /-480\.avif$/)
  assert.match(stripOf('palette', 3), /-480\.avif$/)
  const files = new Set(readdirSync('public/tool-art'))
  const ids = [...files].filter((f) => f.endsWith('-256.avif')).map((f) => f.slice(0, -9))
  assert.equal(ids.length, 19)
  for (const id of ids) {
    const still = stillOf(id)
    const wanted = [stripOf(id, 1), stripOf(id, 2), still.src, ...still.srcSet.split(', ').map((s) => s.split(' ')[0])]
    for (const url of wanted) assert.ok(files.has(url.replace('/tool-art/', '')), `${url} is missing`)
    assert.ok(statSync(`public/tool-art/${id}-256.avif`).size < 200_000, `${id}: the small strip is heavy`)
    // The width and height of the still, from the WebP header.
    const head = readFileSync(`public/tool-art/${id}-256-rest.webp`).subarray(0, 30)
    assert.equal(head.toString('latin1', 8, 12), 'WEBP')
  }
})
