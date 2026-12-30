// Which line rows an icon offers, and the close-up the Pro prompt draws. The pixel reading itself runs in a
// browser (180-icon-line-style-tiles.spec.js); these are the sums around it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { busiestSpot, changedPixels, changesAnything, closeUp, sameFrame } from '../../src/utils/iconLineEffect.js'

test('a pixel counts only when its opacity moves by more than 96', () => {
  assert.deepEqual(changedPixels([0, 0, 255, 10], [96, 97, 0, 10]), [1, 2])
})

test('under 24 changed pixels reads as nothing to change', () => {
  assert.equal(changesAnything(new Array(23).fill(0)), false)
  assert.equal(changesAnything(new Array(24).fill(0)), true)
})

test('the busiest spot is the middle of the biggest cluster, not of everything', () => {
  const px = 192
  const block = (x0, y0, n) => Array.from({ length: n * n }, (_, i) => (y0 + Math.floor(i / n)) * px + x0 + (i % n))
  const spot = busiestSpot([...block(160, 160, 11), ...block(8, 8, 3)], px)
  assert.ok(Math.abs(spot.x - 165 / px) < 1e-9 && Math.abs(spot.y - 165 / px) < 1e-9, JSON.stringify(spot))
  assert.equal(busiestSpot([], px), null)
})

test('a close-up shows half of the icon around the spot, in the icon’s own units', () => {
  assert.equal(closeUp('<svg viewBox="0 0 24 24"/>', { x: 0.5, y: 0.25 }), '<svg viewBox="6 0 12 12"/>')
  assert.equal(closeUp('<svg viewBox="0 0 256 256"/>', { x: 0.5, y: 0.5 }), '<svg viewBox="64 64 128 128"/>')
  assert.equal(closeUp('<svg/>', { x: 0.5, y: 0.5 }), '<svg/>')
  assert.equal(closeUp('<svg viewBox="0 0 24 24"/>', null), '<svg viewBox="0 0 24 24"/>')
})

test('two drawings are compared in one frame', () => {
  assert.equal(sameFrame('<svg viewBox="-1 -1 26 26"/>', '<svg viewBox="0 0 24 24"/>'), '<svg viewBox="0 0 24 24"/>')
})
