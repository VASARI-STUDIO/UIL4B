import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { PRESETS } from '../../src/data/gradientPresets.js'
import { layoutStage, percentFromPointer, pressOnLine, settleOrder, stageGeometry, stopName, turnedAngle } from '../../src/utils/gradientStage.js'

const P = [0,7,25,50,60,93,100]
// Places taken from the design's own drawing, in picture pixels.
const CASES = [{"type":"Linear","W":1084,"H":728,"phone":false,"angle":0,"centre":{"x":50,"y":50},"at":[[542,692],[542,677],[542,546],[542,364],[542,291.2],[542,51],[542,36]]},
  {"type":"Linear","W":1084,"H":728,"phone":false,"angle":45,"centre":{"x":50,"y":50},"at":[[39.3,700],[98.8,700],[315.5,590.5],[542,364],[632.6,273.4],[985.2,28],[1044.7,28]]},
  {"type":"Linear","W":1084,"H":728,"phone":false,"angle":90,"centre":{"x":50,"y":50},"at":[[36,364],[75.9,364],[271,364],[542,364],[650.4,364],[1008.1,364],[1048,364]]},
  {"type":"Linear","W":1084,"H":728,"phone":false,"angle":160,"centre":{"x":50,"y":50},"at":[[51.4,28],[139,28],[451.8,116.2],[542,364],[578.1,463.1],[945,700],[1032.6,700]]},
  {"type":"Linear","W":1084,"H":728,"phone":false,"angle":233,"centre":{"x":50,"y":50},"at":[[1046,28],[990.8,28],[802.3,167.8],[542,364],[437.9,442.5],[93.2,700],[38,700]]},
  {"type":"Radial","W":1084,"H":728,"phone":false,"angle":0,"centre":{"x":50,"y":50},"at":[[542,364],[579.9,389.5],[677.5,455],[813,546],[867.2,582.4],[1054.8,696.6],[1018.5,684]]},
  {"type":"Radial","W":1084,"H":728,"phone":false,"angle":0,"centre":{"x":62,"y":38},"at":[[672.1,276.6],[625,308.2],[504.1,389.5],[336,502.3],[268.8,547.5],[47,696.4],[65.5,684]]},
  {"type":"Conic","W":1084,"H":728,"phone":false,"angle":0,"centre":{"x":50,"y":50},"at":[[542,116.5],[647.4,140],[789.5,364],[542,611.5],[396.5,564.2],[436.6,140],[542,116.5]]},
  {"type":"Conic","W":1084,"H":728,"phone":false,"angle":220,"centre":{"x":30,"y":70},"at":[[166.1,699.2],[100.5,613.4],[135.6,350.5],[484.3,320],[565.4,449.7],[262,748.9],[166.1,699.2]]},
  {"type":"Linear","W":390,"H":368,"phone":true,"angle":0,"centre":{"x":50,"y":50},"at":[[195,341],[195,341],[195,276],[195,184],[195,147.2],[195,27],[195,27]]},
  {"type":"Linear","W":390,"H":368,"phone":true,"angle":45,"centre":{"x":50,"y":50},"at":[[29.1,346],[31.1,346],[100.3,278.8],[195,184],[232.9,146.1],[358.9,22],[360.9,22]]},
  {"type":"Linear","W":390,"H":368,"phone":true,"angle":90,"centre":{"x":50,"y":50},"at":[[27,184],[27.3,184],[97.5,184],[195,184],[234,184],[362.7,184],[363,184]]},
  {"type":"Linear","W":390,"H":368,"phone":true,"angle":160,"centre":{"x":50,"y":50},"at":[[36.6,22],[37.6,22],[154,71.4],[195,184],[211.4,229],[352.4,346],[353.4,346]]},
  {"type":"Linear","W":390,"H":368,"phone":true,"angle":233,"centre":{"x":50,"y":50},"at":[[368,30.3],[368,32.8],[301.4,103.8],[195,184],[152.4,216.1],[22,335.2],[22,337.7]]},
  {"type":"Radial","W":390,"H":368,"phone":true,"angle":0,"centre":{"x":50,"y":50},"at":[[195,184],[208.7,196.9],[243.8,230],[292.5,276],[312,294.4],[354,334],[354,334]]},
  {"type":"Radial","W":390,"H":368,"phone":true,"angle":0,"centre":{"x":62,"y":38},"at":[[241.8,139.8],[224.9,155.8],[181.4,196.9],[120.9,253.9],[96.7,276.7],[36,334],[36,334]]},
  {"type":"Conic","W":390,"H":368,"phone":true,"angle":0,"centre":{"x":50,"y":50},"at":[[195,51.5],[251.4,64.1],[327.5,184],[195,316.5],[117.1,291.2],[138.6,64.1],[195,51.5]]},
  {"type":"Conic","W":390,"H":368,"phone":true,"angle":220,"centre":{"x":30,"y":70},"at":[[31.8,359.1],[-3.3,313.2],[15.5,172.4],[202.2,156.1],[245.5,225.6],[83.2,385.7],[31.8,359.1]]},
  {"type":"Linear","W":768,"H":460,"phone":false,"angle":0,"centre":{"x":50,"y":50},"at":[[384,424],[384,424],[384,345],[384,230],[384,184],[384,36],[384,36]]},
  {"type":"Linear","W":768,"H":460,"phone":false,"angle":45,"centre":{"x":50,"y":50},"at":[[39.3,432],[58,432],[230.5,383.5],[384,230],[445.4,168.6],[710,28],[728.7,28]]},
  {"type":"Linear","W":768,"H":460,"phone":false,"angle":90,"centre":{"x":50,"y":50},"at":[[36,230],[53.8,230],[192,230],[384,230],[460.8,230],[714.2,230],[732,230]]},
  {"type":"Linear","W":768,"H":460,"phone":false,"angle":160,"centre":{"x":50,"y":50},"at":[[51.4,28],[65.3,28],[324.6,66.7],[384,230],[407.8,295.3],[702.7,432],[716.6,432]]},
  {"type":"Linear","W":768,"H":460,"phone":false,"angle":233,"centre":{"x":50,"y":50},"at":[[730,28],[711.1,28],[561.7,96.1],[384,230],[312.9,283.6],[56.9,432],[38,432]]},
  {"type":"Radial","W":768,"H":460,"phone":false,"angle":0,"centre":{"x":50,"y":50},"at":[[384,230],[410.9,246.1],[480,287.5],[576,345],[614.4,368],[694.5,416],[694.5,416]]},
  {"type":"Radial","W":768,"H":460,"phone":false,"angle":0,"centre":{"x":62,"y":38},"at":[[476.2,174.8],[442.8,194.8],[357.1,246.1],[238.1,317.4],[190.5,345.9],[73.5,416],[73.5,416]]},
  {"type":"Conic","W":768,"H":460,"phone":false,"angle":0,"centre":{"x":50,"y":50},"at":[[384,73.6],[450.6,88.5],[540.4,230],[384,386.4],[292.1,356.5],[317.4,88.5],[384,73.6]]},
  {"type":"Conic","W":768,"H":460,"phone":false,"angle":220,"centre":{"x":30,"y":70},"at":[[129.9,441.8],[88.4,387.6],[110.6,221.5],[330.9,202.2],[382.2,284.2],[190.4,473.2],[129.9,441.8]]}]

const geometryOf = (c) => stageGeometry({ type: c.type, width: c.W, height: c.H, angle: c.angle, centre: c.centre, phone: c.phone })
const named = (c) => `${c.type} ${c.angle} ${c.centre.x},${c.centre.y} ${c.W}x${c.H}`

describe('gradient stage geometry', () => {
  for (const c of CASES) {
    it(`places stops as drawn: ${named(c)}`, () => {
      const g = geometryOf(c)
      P.forEach((p, i) => {
        const [x, y] = g.at(p)
        assert.ok(Math.abs(x - c.at[i][0]) <= 0.5 && Math.abs(y - c.at[i][1]) <= 0.5, `${p}%: ${x},${y} against ${c.at[i]}`)
      })
    })

    // A radial stop that slid round its ring reads back the same.
    it(`reads a stop back from where it sits: ${named(c)}`, () => {
      const g = geometryOf(c)
      for (const p of [25, 50, 60]) {
        const [x, y] = g.at(p)
        assert.equal(percentFromPointer(g, x, y), p)
      }
    })
  }

  it('adds only on the line, and snaps a turn to 15 degrees', () => {
    const g = stageGeometry({ type: 'Linear', width: 600, height: 400, angle: 90 })
    assert.equal(pressOnLine(g, 300, 204), 50)
    assert.equal(pressOnLine(g, 300, 240), null)
    assert.equal(turnedAngle(160, 0, 8, true), 165)
    assert.equal(turnedAngle(350, 0, 20), 10)
  })

  it('steps discs at one place apart and keeps the tag on the picture', () => {
    const stops = [0, 50, 50, 100].map((position) => ({ position }))
    const view = layoutStage({ type: 'Linear', width: 600, height: 400, angle: 90, centre: { x: 50, y: 50 }, stops, active: 1, multi: false, points: [] })
    const [, a, b] = view.discs
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 32)
    assert.ok(view.tag.x - view.tag.hw >= 8)
    assert.ok(view.tag.x + view.tag.hw <= 592)
  })

  it('settles the list into position order, and says nothing when it already is', () => {
    const stops = [{ position: 70 }, { position: 10 }]
    assert.deepEqual(settleOrder(stops, 0), { stops: [stops[1], stops[0]], active: 1 })
    assert.equal(settleOrder([stops[1], stops[0]], 0), null)
  })
})

it('a stop is named by its palette role, or by its place when it has none', () => {
  const stops = [0, 40, 70, 100].map((position) => ({ color: '#111111', position }))
  assert.equal(stopName({ label: 'Custom', custom: true }, stops, 0), 'Start, stop 1')
  assert.equal(stopName({ label: 'Custom', custom: true }, stops, 2), 'Mid 2, stop 3')
  assert.equal(stopName({ label: 'Primary 500', custom: false }, stops, 1), 'Primary 500, stop 2')
})

describe('the handles of the radial presets', () => {
  // BREAK: take the clamp off the radial start in placeDiscs.
  for (const p of PRESETS.filter((x) => x.type === 'Radial')) {
    it(`${p.n} keeps its centre handle whole on a phone and a computer`, () => {
      for (const [width, height, phone] of [[390, 328, true], [320, 230, true], [1084, 728, false]]) {
        const { discs } = layoutStage({ type: 'Radial', width, height, phone, angle: p.angle, centre: p.centre, stops: p.stops, active: 0, multi: false, points: [] })
        assert.ok(discs[0].x >= 22 && discs[0].x <= width - 22 && discs[0].y >= 22 && discs[0].y <= height - 22, JSON.stringify(discs[0]))
      }
    })
  }
})
