// A person's own palette reaches the Type Scale preview only with Pro. Everyone else sees the sample colours,
// whatever they chose before and wherever the palette came from.
import test from 'node:test'
import assert from 'node:assert/strict'
import { previewColours, SAMPLE_COLOURS } from '../../src/components/tool-previews/type-scale/previewColours.js'

const palette = ['#0F4C5C', '#E36414', '#9A031E']

test('without Pro, or before the plan is known, the scene gets the sample colours', () => {
  for (const isPro of [false, undefined, null]) {
    for (const choice of ['own', 'sample', undefined]) {
      const got = previewColours({ palette, isPro, choice })
      assert.deepEqual(got.colours, SAMPLE_COLOURS)
      assert.equal(got.showOwn, false)
    }
  }
})

test('a Pro member gets their own colours, and the sample when they choose it', () => {
  assert.deepEqual(previewColours({ palette, isPro: true, choice: 'own' }).colours, palette)
  assert.deepEqual(previewColours({ palette, isPro: true, choice: 'sample' }).colours, SAMPLE_COLOURS)
})

test('a Pro member with fewer than two real colours gets the sample', () => {
  for (const p of [undefined, [], [''], ['#0F4C5C'], ['#0F4C5C', 'red', '#12']]) {
    const got = previewColours({ palette: p, isPro: true, choice: 'own' })
    assert.equal(got.has, false)
    assert.deepEqual(got.colours, SAMPLE_COLOURS)
  }
})
