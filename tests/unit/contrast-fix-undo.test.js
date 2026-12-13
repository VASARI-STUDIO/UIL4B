// undoFixOnPalette: what Undo does after "Apply to palette". The browser spec
// (tests/user-sim/474-contrast-apply-undo.spec.js) drives the toast; this file
// holds the cases a page cannot reach cheaply: a later edit and the order of undos.
import test from 'node:test'
import assert from 'node:assert/strict'
import { applyFixToPalette, undoFixOnPalette } from '../../src/utils/contrastFixes.js'

const BOARD = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220']
const palette = () => ({ base: BOARD[0], harmony: 'auto', locked: [], colors: [...BOARD], baseColors: [...BOARD], extraColors: [] })

const apply = (current, index, hex) => {
  const res = applyFixToPalette(current, index, hex)
  assert.ok(res, 'the fix applies')
  return { next: res.palette, change: { before: current, after: res.palette, index, hex } }
}

test('undo right after an apply restores the board exactly', () => {
  const start = palette()
  const { next, change } = apply(start, 1, '#B45309')
  const back = undoFixOnPalette(next, change)
  assert.deepEqual(back.colors, start.colors)
  assert.deepEqual(back.baseColors, start.baseColors)
  assert.equal(back.base, start.base)
})

test('undoing the newest of two fixes keeps the earlier one', () => {
  const one = apply(palette(), 1, '#B45309')
  const two = apply(one.next, 2, '#0B5E57')
  const back = undoFixOnPalette(two.next, two.change)
  assert.equal(back.colors[1], '#B45309')
  assert.equal(back.colors[2], BOARD[2])
})

test('undoing the older fix after a newer one goes back for its column only', () => {
  const one = apply(palette(), 1, '#B45309')
  const two = apply(one.next, 2, '#0B5E57')
  const back = undoFixOnPalette(two.next, one.change)
  assert.equal(back.colors[1], BOARD[1])
  assert.equal(back.colors[2], '#0B5E57')
})

test('a later edit to the fixed colour stops the undo', () => {
  const { next, change } = apply(palette(), 1, '#B45309')
  const edited = { ...next, colors: next.colors.map((c, i) => (i === 1 ? '#123456' : c)) }
  assert.equal(undoFixOnPalette(edited, change), null)
})

test('a fix on the first column puts the base colour back too', () => {
  const start = palette()
  const { next, change } = apply(start, 0, '#1E40AF')
  assert.equal(next.base, '#1E40AF')
  const two = apply(next, 3, '#E5E5DD')
  const back = undoFixOnPalette(two.next, change)
  assert.equal(back.base, BOARD[0])
  assert.equal(back.colors[0], BOARD[0])
})
