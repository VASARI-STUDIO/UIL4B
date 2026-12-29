// The Kettlebird cans are one silver photograph each, repainted in the palette's colours (canPaint.js).
// The pixels here are made by hand, so each rule is tested on its own: printed metal takes the colour, the lid
// keeps its silver, light still falls on the colour, the name takes the ink, and an empty pixel stays empty.
// To see it fail: in paintCan, drop `* (1 - printed)` from the photo's share, or return `photo`.
import test from 'node:test'
import assert from 'node:assert/strict'
import { CANS, CREAM, DARK, canInk, paintCan, readable } from '../../src/components/tool-previews/palette/kettlebird/canPaint.js'

const px = (r, g, b, a = 255) => Uint8ClampedArray.from([r, g, b, a])
const flatGrey = Math.round(CANS.wing.ref * 255)
const one = (fill, { grey = flatGrey, print = 255, name = 0, alpha = 255 } = {}) =>
  [...paintCan('wing', fill, { photo: px(grey, grey, grey, alpha), print: px(print, print, print), name: px(name, name, name), soft: px(128, 128, 128) })]
const near = (got, want, by, what) => got.slice(0, 3).forEach((v, i) => assert.ok(Math.abs(v - want[i]) <= by, `${what}: ${got} is not near ${want}`))

test('flat printed metal comes out as the palette colour', () => {
  near(one('#FF5A36'), [0xff, 0x5a, 0x36], 3, 'orange')
  near(one('#2A5EE6'), [0x2a, 0x5e, 0xe6], 3, 'blue')
})

test('light still falls on it: a dark pixel is darker and a highlight lighter than the flat colour', () => {
  const sum = (p) => p[0] + p[1] + p[2]
  assert.ok(sum(one('#2A5EE6', { grey: 60 })) < sum(one('#2A5EE6')) - 100)
  assert.ok(sum(one('#2A5EE6', { grey: 240 })) > sum(one('#2A5EE6')) + 60)
})

test('the lid and base are never repainted, and an empty pixel stays empty', () => {
  near(one('#FF5A36', { grey: 180, print: 0 }), [180, 180, 180], 1, 'metal')
  assert.deepEqual(one('#FF5A36', { alpha: 0 }), [0, 0, 0, 0])
})

test('the name is cream on a strong colour and near-black on a pale or grey can', () => {
  for (const fill of ['#FF5A36', '#2A5EE6', '#1A2421']) assert.equal(canInk(fill), CREAM, fill)
  for (const fill of ['#F6C945', '#FFB59E', '#8B9098', '#F4F6F5']) assert.equal(canInk(fill), DARK, fill)
  near(one('#F6C945', { name: 255 }), [16, 16, 16], 10, 'the name on yellow')
})

test('pixels that cannot be a can are refused, so the drawn can stands in', () => {
  const w = 30, h = 60
  const can = new Uint8ClampedArray(w * h * 4)
  for (let y = 3; y < h - 3; y++) for (let x = 6; x < w - 6; x++) can[(y * w + x) * 4 + 3] = 255
  assert.equal(readable(can, w, h), true)
  assert.equal(readable(new Uint8ClampedArray(w * h * 4).fill(255), w, h), false)
  assert.equal(readable(new Uint8ClampedArray(w * h * 4), w, h), false)
})
