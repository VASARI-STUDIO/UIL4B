import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveScale } from '../../src/components/tool-previews/type-scale/model.js'

const steps = [
  { exp: 3, name: '2xl', px: 48, mobilePx: 24, lead: 1.2, track: -0.01, role: 'heading', weight: 700 },
  { exp: 0, name: 'base', px: 20, mobilePx: 16, lead: 1.5, track: 0, role: 'body', weight: 400 },
]
test('fluid scenes evaluate the logical viewport, independent of the fitted host', () => {
  assert.equal(resolveScale(steps, true, 1440).steps[0].previewPx, 48)
  assert.equal(resolveScale(steps, true, 390).steps[0].previewPx, 24.34)
  assert.equal(resolveScale(steps, true, 960).steps[0].previewPx, 37.18)
  assert.equal(resolveScale(steps, true, 960).steps[0].lineHeight, 44.6)
  assert.equal(steps[0].previewPx, undefined)
})
test('fixed scenes follow the exported 1440px media query', () => {
  assert.equal(resolveScale(steps, false, 960).steps[0].previewPx, 24)
  assert.equal(resolveScale(steps, false, 1439).steps[0].previewPx, 24)
  assert.equal(resolveScale(steps, false, 1440).steps[0].previewPx, 48)
})
test('few steps disclose missing roles and extreme sizes are never fitted', () => {
  assert.deepEqual(resolveScale(steps, true, 960).missing, [2, -1])
  const huge = [{ ...steps[0], px: 787320, mobilePx: 48 }]
  assert.equal(resolveScale(huge, true, 1440).steps[0].previewPx, 787320)
  assert.equal(resolveScale(steps, true, 390).steps[0].weight, 700)
  assert.equal(resolveScale(steps, true, 390).steps[0].track, -0.01)
})
