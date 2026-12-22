// gutterShrink and hairline (lowtide/sheetEdge.js) are the arithmetic behind the poster and post's frame on the stage:
// how far a sheet shrinks to leave a 16 px gutter, and the logical width of a line that draws 1 px on screen.
// Expected values are worked by hand. To see it fail: change the `2 * gutter` in gutterShrink to `gutter` and run again.
import test from 'node:test'
import assert from 'node:assert/strict'
import { gutterShrink, hairline, GUTTER } from '../../src/components/tool-previews/palette/lowtide/sheetEdge.js'

test('the gutter is 16 px', () => assert.equal(GUTTER, 16))

test('gutterShrink: a sheet that fits with room to spare is not shrunk', () => {
  assert.equal(gutterShrink(300, 400, 800, 900), 1)
})

test('gutterShrink: a sheet flush to the stage width shrinks to leave 16 px each side', () => {
  // (500 - 32) / 500 = 0.936
  assert.equal(gutterShrink(500, 300, 500, 900), 0.936)
})

test('gutterShrink: the tighter side decides', () => {
  // width: (1000 - 32) / 800 = 1.21 -> 1; height: (600 - 32) / 568 = 1.0 -> 1
  assert.equal(gutterShrink(800, 568, 1000, 600), 1)
  // height: (600 - 32) / 800 = 0.71; width: (1000 - 32) / 400 = 2.42 -> 0.71
  assert.equal(gutterShrink(400, 800, 1000, 600), 0.71)
})

test('gutterShrink: a sheet exactly as big as the stage shrinks by the gutter on the short side', () => {
  // (400 - 32) / 400 = 0.92 on the width; (900 - 32) / 900 = 0.9644 on the height
  assert.equal(gutterShrink(400, 900, 400, 900), 0.92)
})

test('gutterShrink: a custom gutter is honoured', () => {
  // (200 - 20) / 200 = 0.9
  assert.equal(gutterShrink(200, 100, 200, 500, 10), 0.9)
})

test('gutterShrink: rounds to four places', () => {
  // (1000 - 32) / 1190 = 0.81344...
  assert.equal(gutterShrink(1190, 100, 1000, 900), 0.8134)
})

test('gutterShrink: unknown or empty sizes leave the sheet alone', () => {
  assert.equal(gutterShrink(0, 100, 500, 500), 1)
  assert.equal(gutterShrink(100, NaN, 500, 500), 1)
  assert.equal(gutterShrink(100, 100, 0, 500), 1)
  assert.equal(gutterShrink(100, 100, 500, undefined), 1)
})

test('gutterShrink: a stage narrower than the two gutters leaves the sheet alone, never a zero or negative shrink', () => {
  assert.equal(gutterShrink(300, 300, 30, 900), 1)
  assert.equal(gutterShrink(300, 300, 32, 900), 1)
})

test('hairline: a line at full scale is 1px', () => {
  assert.equal(hairline(1), '1px')
})

test('hairline: a scene scaled to a third needs a line three times as wide to draw 1 px', () => {
  assert.equal(hairline(0.5), '2px')
  assert.equal(hairline(0.25), '4px')
  assert.equal(hairline(1 / 3), '3px')
})

test('hairline: rounds to three places', () => {
  // 1 / 0.31 = 3.2258...
  assert.equal(hairline(0.31), '3.226px')
})

test('hairline: a scale of 1 or more, or an unusable one, falls back to 1px', () => {
  for (const s of [1.5, 0, -0.3, NaN, undefined, null, 'x']) assert.equal(hairline(s), '1px', String(s))
})

test('hairline: a numeric string is read as a number', () => {
  assert.equal(hairline('0.5'), '2px')
})
