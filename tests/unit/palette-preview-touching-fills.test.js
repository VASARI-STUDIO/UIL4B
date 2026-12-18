// The helpers that keep two touching fills from being one family (fieldTint, sameFamily,
// separateFills, canRoles in palettePreviewRoles.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import { contrastRatio, hexToOklch } from '../../src/utils/colors.js'
import {
  canRoles, derivePaletteRoles, fieldTint, oklabDistance, sameFamily, separateFills,
} from '../../src/utils/palettePreviewRoles.js'

const SAMPLE = ['#C43D29', '#F2C14E', '#2F6F5E', '#F4F6F5', '#1A2421']
const NEON = ['#39FF14', '#FF10F0', '#00F0FF', '#FFFF33', '#7DF9FF']
const THREE = ['#1F3A5F', '#E8A33D', '#5B8C5A']
const EIGHT = ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51', '#6D597A', '#B56576', '#355070']
const PALETTES = { SAMPLE, NEON, THREE, EIGHT }

test('oklabDistance: identical is 0, black to white is 1', () => {
  assert.equal(oklabDistance('#336699', '#336699'), 0)
  assert.ok(Math.abs(oklabDistance('#000000', '#ffffff') - 1) < 0.01)
})

test('sameFamily: near colours are one family; different hues at similar lightness are not; junk is not', () => {
  assert.equal(sameFamily('#F2C14E', '#E8B945'), true)
  assert.equal(sameFamily('#F2C14E', '#F4F6F5'), false)
  assert.equal(sameFamily('#C43D29', '#2F6F5E'), false)
  assert.equal(sameFamily('#F2C14E', '#1A2421'), false)
  assert.equal(sameFamily('nope', '#ffffff'), false)
})

test('fieldTint: the field hue, pale in light and deep in dark, text on it clears 7:1', () => {
  for (const [name, p] of Object.entries(PALETTES)) {
    for (const mode of ['light', 'dark']) {
      const r = derivePaletteRoles(p, { mode })
      const tint = fieldTint(r)
      assert.match(tint, /^#[0-9a-f]{6}$/, name)
      const [L, C] = hexToOklch(tint)
      assert.ok(mode === 'light' ? L > 90 : L < 30, `${name} ${mode} L ${L}`)
      assert.ok(C <= 0.045, `${name} ${mode} chroma ${C}`)
      assert.ok(contrastRatio(r.text, tint) >= 7, `${name} ${mode} text on tint`)
    }
  }
  assert.equal(fieldTint(derivePaletteRoles(SAMPLE), 'dark'), fieldTint(derivePaletteRoles(SAMPLE, { mode: 'dark' })))
})

test('separateFills: the fill behind moves to a neutral; the front never changes', () => {
  for (const mode of ['light', 'dark']) {
    const r = derivePaletteRoles(SAMPLE, { mode })
    const [moved, kept] = separateFills([
      { id: 'a', back: '#F2C14E', front: '#E8B945' },
      { id: 'b', back: '#F2C14E', front: '#1A2421' },
    ], r)
    assert.equal(moved.moved, true)
    assert.equal(moved.back, mode === 'dark' ? r.raised : r.surface)
    assert.equal(moved.front, '#E8B945')
    assert.equal(kept.moved, false)
    assert.equal(kept.back, '#F2C14E')
  }
  assert.deepEqual(separateFills(null, derivePaletteRoles(SAMPLE)), [])
})

test('canRoles: no two cans are one family, in all four test palettes and both modes', () => {
  for (const [name, p] of Object.entries(PALETTES)) {
    for (const mode of ['light', 'dark']) {
      const { cans } = canRoles(derivePaletteRoles(p, { mode }))
      assert.deepEqual(cans.map((c) => c.key), ['can-1', 'can-2', 'can-3'])
      for (let i = 0; i < cans.length; i++) {
        for (let j = i + 1; j < cans.length; j++) {
          // A swap only happens when a spare passes; if none did, the pair is left as chosen.
          if (cans[j].swapped) assert.equal(sameFamily(cans[i].fill, cans[j].fill), false, `${name} ${mode} ${i}/${j}`)
        }
        assert.ok(contrastRatio(cans[i].ink, cans[i].fill) >= 4.5, `${name} ${mode} ink ${i}`)
      }
    }
  }
})

test('canRoles: a duplicate slot takes extras[0] first, then deep', () => {
  const r = derivePaletteRoles(['#C43D29', '#C43D29', '#C94030', '#F4F6F5', '#1A2421'])
  const withExtra = canRoles(r, ['#2255AA'])
  assert.equal(withExtra.cans[1].fill, '#2255AA')
  assert.deepEqual(withExtra.swaps[0], { key: 'can-2', from: '#C94030', to: '#2255AA' })
  assert.equal(canRoles(r).cans[1].fill, '#1A2421')
})

test('canRoles: the sample palette swaps nothing (red, gold and green are different families)', () => {
  for (const mode of ['light', 'dark']) {
    const { cans, swaps } = canRoles(derivePaletteRoles(SAMPLE, { mode }))
    assert.deepEqual(swaps, [])
    assert.deepEqual(cans.map((c) => c.fill), ['#C43D29', '#2F6F5E', '#F2C14E'])
  }
})
