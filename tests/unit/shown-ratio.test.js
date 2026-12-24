// A ratio is cut to its decimals, never rounded up to a limit it misses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cutRatio, shownRatio } from '../../src/utils/shownRatio.js'
import { contrastRatio } from '../../src/utils/colors.js'
import { createUiSystem } from '../../src/utils/uiSystem.js'
import { badgeText } from '../../src/utils/gradientText.js'

test('a ratio just under a limit never reads as the limit', () => {
  assert.equal(shownRatio(4.4999), '4.49')
  assert.equal(shownRatio(4.46, 1), '4.4')
  assert.equal(shownRatio(2.9967), '2.99')
  assert.equal(cutRatio(4.5), 4.5)
  assert.equal(shownRatio(21), '21.00')
})

test('the gradient badge agrees with its own word', () => {
  assert.equal(badgeText({ ratio: 4.46, low: true }), 'Text 4.4:1 · low')
})

test('the colour system stores no ratio above the measured one', () => {
  let seen = 0
  const look = (node) => {
    if (!node || typeof node !== 'object') return
    if (node.fill?.hex && node.foreground?.hex && Number.isFinite(node.ratio)) {
      seen += 1
      assert.ok(node.ratio <= contrastRatio(node.fill.hex, node.foreground.hex) + 1e-9, node.name)
    }
    Object.values(node).forEach(look)
  }
  for (const seed of ['#3366FF', '#C97B4A', '#767676', '#0EA5A0']) look(createUiSystem(seed))
  assert.ok(seen > 20)
})
