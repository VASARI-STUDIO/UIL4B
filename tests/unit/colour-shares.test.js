// The share of the page each colour holds when the project gives none (brandFromProject.js colourShares).
//
// MUTATIONS (each turns the tests named red):
//   1. weight() gives 'action' 1 instead of 2          -> "the primary holds twice what each other colour does"
//   2. the ground is not pinned to 0.4                 -> "the ground (Subtle) holds 40% and the shares sum to 1"
//   3. a 'label' colour gets weight 1                  -> "a label colour holds the 3% floor"
import test from 'node:test'
import assert from 'node:assert/strict'
import { colourShares } from '../../api/_lib/exportThemes/brandFromProject.js'

const sum = (a) => Math.round(a.reduce((x, y) => x + y, 0) * 1000) / 1000

test('the ground (Subtle) holds 40% and the shares sum to 1', () => {
  const s = colourShares(['action', 'text', 'panel', 'ground', 'highlight', 'label', 'alternative', 'alternative'])
  // The ground absorbs the 3-decimal rounding left over (here 0.402), so it is 40% to within 0.002, not exactly 0.4.
  // Compared in thousandths so floating-point error in the subtraction cannot decide it.
  assert.ok(Math.round(Math.abs(s[3] - 0.4) * 1000) <= 2, `ground share ${s[3]}`)
  assert.equal(sum(s), 1)
})

test('the primary holds twice what each other colour does, and the others are equal', () => {
  const s = colourShares(['action', 'text', 'panel', 'ground', 'highlight'])
  assert.equal(s[1], s[2])
  assert.equal(s[2], s[4])
  assert.ok(Math.abs(s[0] - 2 * s[1]) < 0.002)
  assert.ok(s[0] > s[1])
})

test('a label colour holds the 3% floor', () => {
  const s = colourShares(['action', 'ground', 'label'])
  assert.equal(s[2], 0.03)
  assert.equal(sum(s), 1)
})

test('no colour holds a zero share', () => {
  for (const roles of [['action', 'ground', 'label'], ['action', 'text', 'panel', 'ground', 'highlight', 'label', 'alternative', 'alternative'], ['action', 'text', 'panel']]) {
    colourShares(roles).forEach((x, i) => assert.ok(x > 0, `${roles[i]} holds ${x}`))
  }
})

test('with no ground the colours still sum to 1, primary larger', () => {
  const s = colourShares(['action', 'text', 'panel'])
  assert.equal(sum(s), 1)
  assert.ok(s[0] > s[1] && s[1] === s[2])
})
