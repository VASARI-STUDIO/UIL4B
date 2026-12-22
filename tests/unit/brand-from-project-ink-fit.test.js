// A dark mid-tone primary (Kerbside's teal #0A7562) is out of reach of any darker ink: the ink reads 3.5 to 1 on it, the canvas 4.4 to 1.
// The ink fit used to lighten the ink for it, then darken it again for the next colour, and ended mid-grey. Fixed values, worked by hand:
//   ink #001913, step 950 of the primary's ramp (3.25 to 1 on the primary), white 5.62 to 1 on the primary.
//   1. FIT ON never lightens the ink: it stays #001913.
//      Break: put `out = reach(out, [g], 4.5)` back in fitInk (api/_lib/exportThemes/brandFromProject.js).
//   2. FIT OFF leaves the ink as the palette gave it.
//   3. TEXT ON THE PRIMARY comes out at 4.5 to 1 or more (readableOn picks white, 5.62).
import test from 'node:test'
import assert from 'node:assert/strict'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'
import { readableOn, ratio } from '../../api/_lib/exportThemes/engine/color.js'

const COLOURS = ['#0A7562', '#033C31', '#4A9FBC', '#D9E6E1']
const design = { palette: { base: COLOURS[0], harmony: 'auto', colors: COLOURS } }
const hexOf = (brand, id) => brand.colours.find((c) => c.id === id).hex

test('with the ink fit on, a dark mid-tone primary never lightens the ink', () => {
  const brand = projectToBrand({ projectName: 'Kerbside', design, fit: true })
  assert.equal(hexOf(brand, 'primary'), '#0A7562')
  assert.equal(hexOf(brand, 'ink'), '#001913')
})

test('with the ink fit off, the ink is the one the palette gave', () => {
  const brand = projectToBrand({ projectName: 'Kerbside', design, fit: false })
  assert.equal(hexOf(brand, 'ink'), '#001913')
})

test('text on the dark mid-tone primary is white at 4.5 to 1 or more', () => {
  const on = readableOn('#0A7562', ['#050A09', '#FFFFFF'])
  assert.equal(on, '#FFFFFF')
  assert.ok(ratio(on, '#0A7562') >= 4.5, `got ${ratio(on, '#0A7562')}`)
  assert.equal(ratio('#FFFFFF', '#0A7562').toFixed(2), '5.62')
})
