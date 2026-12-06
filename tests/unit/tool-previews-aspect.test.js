import test from 'node:test'
import assert from 'node:assert/strict'
import { physicalSize, destinationState } from '../../src/components/tool-previews/aspect/model.js'

test('physical copy follows current dimensions and PPI, rejecting invalid metadata', () => {
  assert.equal(physicalSize({ width: 2480, height: 3508 }, 300), '209.97 × 297.01 mm at 300 PPI')
  assert.equal(physicalSize({ width: 1240, height: 3508 }, 300), '104.99 × 297.01 mm at 300 PPI')
  for (const ppi of [0, '', -1, Infinity, 'bad']) assert.equal(physicalSize({ width: 2480, height: 3508 }, ppi), null)
})
test('destination switches preserve edited inputs including invalid values', () => {
  const edited = { rw: '1234', rh: '900', known: '1234', side: 'both', ppi: '' }
  const first = destinationState({}, 'print', 'video', edited, { w: 2480, h: 3508, ppi: 300 })
  assert.equal(first.next.rh, '3508')
  const back = destinationState(first.saved, 'video', 'print', first.next, {})
  assert.deepEqual(back.next, edited)
  assert.equal(back.saved.print.ppi, '300')
})
