// The palette card's codes never run into each other, however many colours there are.
// MUTATION: return 26 from codeSize; twenty colours overlap.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { codeSize, PALETTE_CARD } from '../../src/utils/paletteCard.js'

test('codes are 26px when there is room, and shrink to their column when there is not', () => {
  const widest = 118 // a seven-letter code at 26px
  assert.equal(codeSize(PALETTE_CARD.width / 5, widest), 26)
  for (const n of [10, 12, 16, 20]) {
    const column = PALETTE_CARD.width / n, size = codeSize(column, widest)
    assert.ok(size > 0 && (widest * size) / 26 <= column - 12 + 0.001, `${n} colours: ${size}px`)
  }
})
