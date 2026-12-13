// previousBoard: repeated Undo walks back through the log instead of bouncing
// between the two newest boards.
import test from 'node:test'
import assert from 'node:assert/strict'
import { previousBoard } from '../../src/utils/paletteUndo.js'

const sig = (b) => b.colors.join(',')
const board = (...colors) => ({ colors })

test('with the current board at the top of the log, the next one down is returned', () => {
  const log = [board('C'), board('B'), board('A')]
  assert.deepEqual(previousBoard(log, board('C'), sig), board('B'))
})

test('pressing Undo again goes one further back, not back to where it was', () => {
  const log = [board('C'), board('B'), board('A')]
  assert.deepEqual(previousBoard(log, board('B'), sig), board('A'))
  assert.equal(previousBoard(log, board('A'), sig), null)
})

test('a board not yet logged goes back to the newest logged one', () => {
  const log = [board('B'), board('A')]
  assert.deepEqual(previousBoard(log, board('X'), sig), board('B'))
})

test('an empty or missing log has nothing to go back to', () => {
  assert.equal(previousBoard([], board('A'), sig), null)
  assert.equal(previousBoard(undefined, board('A'), sig), null)
})
