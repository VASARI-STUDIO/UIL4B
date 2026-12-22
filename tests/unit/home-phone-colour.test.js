import test from 'node:test'
import assert from 'node:assert/strict'
import { contrastRatio } from '../../src/utils/colors.js'
import {
  MARK_MIN, TEXT_MIN, markOn, mixPalette, onColour, randomPalette, readable,
} from '../../src/components/home/phone/phoneColour.js'
import { OPENING_PALETTE } from '../../src/components/home/phone/phoneCopy.js'

// A fixed seed, so a failure repeats.
function seeded(seed) {
  let a = seed
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// The lowest text and mark contrast over many palettes, kept colours included:
// each draw keeps a random set from the one before.
function lowestContrast(runs = 2000) {
  const rand = seeded(695)
  let pal = [...OPENING_PALETTE]
  let text = 99
  let mark = 99
  for (let i = 0; i < runs; i += 1) {
    pal = mixPalette(pal, pal.map(() => rand() < 0.3), randomPalette(rand() * 360))
    for (const c of pal) text = Math.min(text, contrastRatio(c, onColour(c)))
    mark = Math.min(mark, contrastRatio(markOn(pal), pal[0]))
  }
  return { text, mark }
}

test('text on every colour and the large mark stay readable over 2,000 palettes', () => {
  const low = lowestContrast()
  assert.ok(low.text >= TEXT_MIN, `text ${low.text}`)
  assert.ok(low.mark >= MARK_MIN, `mark ${low.mark}`)
})

test('a colour neither white nor ink reads on is moved until one does', () => {
  const stuck = '#777777'
  assert.ok(contrastRatio(stuck, onColour(stuck)) < TEXT_MIN, 'pick another starting colour')
  const moved = readable(stuck)
  assert.ok(contrastRatio(moved, onColour(moved)) >= TEXT_MIN)
})

test('the opening colours are shown as they are', () => {
  assert.deepEqual(OPENING_PALETTE.map(readable), [...OPENING_PALETTE])
})

test('a kept colour stays through a mix', () => {
  const next = mixPalette(OPENING_PALETTE, [false, true, false, false, false], randomPalette(120))
  assert.equal(next[1], OPENING_PALETTE[1])
  assert.notEqual(next[0], OPENING_PALETTE[0])
})
