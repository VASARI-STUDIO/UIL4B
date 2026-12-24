import test from 'node:test'
import assert from 'node:assert/strict'
import { rowTrim } from '../../src/components/tool-previews/semantic/useRowEdge.js'

test('the opening view of a scene ends between two rows', () => {
  assert.equal(rowTrim([{ top: 10, bottom: 30 }, { top: 90, bottom: 110 }], 100), 11)
  // Trimming one row must not cut through the row beside it.
  assert.equal(rowTrim([{ top: 90, bottom: 110 }, { top: 70, bottom: 95 }], 100), 31)
  assert.equal(rowTrim([{ top: 10, bottom: 30 }], 100), 0)
})
test('a row taller than the most it may trim is left alone', () => {
  assert.equal(rowTrim([{ top: 20, bottom: 300 }], 100), 0)
})
