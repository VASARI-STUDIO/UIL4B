import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  filterGalleryListTypefaces, filterPickableTypefaces, importWeights, isGalleryListTypeface,
} from '../../src/utils/fontGallery.js'
import { buildFontImportUrl } from '../../src/utils/fontImport.js'

const catalogue = JSON.parse(readFileSync(new URL('../../public/data/font-catalogue.json', import.meta.url), 'utf8')).fonts
const byName = (name) => catalogue.find((f) => f.family === name)

test('text families that ship math and symbols subsets stay in the gallery and the picker', () => {
  for (const name of ['Open Sans', 'Roboto', 'Lora', 'Google Sans']) {
    const font = byName(name)
    assert.ok(font, `${name} is in the catalogue`)
    assert.equal(isGalleryListTypeface(font), true, `${name} in the gallery`)
    assert.equal(filterPickableTypefaces([font]).length, 1, `${name} in the picker`)
  }
})

test('real symbol, maths, music and emoji families are still left out', () => {
  for (const name of ['Noto Sans Symbols', 'Noto Sans Symbols 2', 'Noto Sans Math', 'STIX Two Math', 'Noto Music', 'Noto Color Emoji', 'Noto Sans SignWriting']) {
    const font = byName(name)
    assert.ok(font, `${name} is in the catalogue`)
    assert.equal(isGalleryListTypeface(font), false, name)
    assert.equal(filterPickableTypefaces([font]).length, 0, name)
  }
})

test('a family with only math or symbols subsets and no latin is a symbol set', () => {
  const font = { family: 'Some Glyphs', category: 'sans-serif', subsets: ['symbols'] }
  assert.equal(isGalleryListTypeface(font), false)
})

test('the gallery list keeps far more of the catalogue than before', () => {
  assert.ok(filterGalleryListTypefaces(catalogue).length >= catalogue.length - 40)
})

test('the copied import carries every weight, not the first four', () => {
  const inter = byName('Inter')
  assert.deepEqual(importWeights(inter), [100, 200, 300, 400, 500, 600, 700, 800, 900])
  assert.match(buildFontImportUrl([{ family: 'Inter', weights: importWeights(inter) }]), /wght@100;200;300;400;500;600;700;800;900/)
  const lora = byName('Lora')
  assert.deepEqual(importWeights(lora), lora.variants)
  assert.ok(importWeights(lora).includes(700))
  assert.deepEqual(importWeights({ family: 'X' }), [400])
})
