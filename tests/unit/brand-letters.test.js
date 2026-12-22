// A brand name keeps the letters every export font can draw, and nothing that could carry markup or hide text.
//
// MUTATIONS (each turns the test named red):
//   1. brandLetters() keeps every letter (`kept.has(ch) || /\p{L}/u.test(ch)`)  -> "a font that lacks a kept letter..." and "letters no font has..."
//   2. brandLetters() drops the NFC step                                         -> "accents survive however they are typed"
//   3. brandLetters() keeps "<" or a direction mark                             -> "markup, control, direction..."
//   4. projectSlug / slugOf without plainLetters                                -> "file names use plain letters"
//   5. brandFromProject names a repeated colour "Alternative n"                  -> "a repeated colour name is numbered"
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import opentype from 'opentype.js'
import { brandLetters, drawable, plainLetters } from '../../src/utils/brandLetters.js'
import { projectSlug } from '../../src/utils/exportFileName.js'
import { projectToBrand, wordmarkOf } from '../../api/_lib/exportThemes/brandFromProject.js'

const FONTS = 'api/_lib/exportThemes/fonts'
const KEPT = [...Array(0x250 - 0xC0)].map((_, i) => String.fromCodePoint(0xC0 + i)).filter((c) => brandLetters(c).text === c)

test('accents survive however they are typed', () => {
  assert.equal(wordmarkOf('Crème & Söhne'), 'Crème & Söhne')
  assert.equal(wordmarkOf('Cre\u0300me & So\u0308hne'), 'Crème & Söhne')
  assert.equal(wordmarkOf('Łódź Świt'), 'Łódź Świt')
  assert.equal(wordmarkOf('Straße Ærø'), 'Straße Ærø')
  assert.equal(wordmarkOf('Dylan’s – Shop'), "Dylan's - Shop")
})

test('letters no font has become their plain letter, and other scripts are dropped', () => {
  assert.equal(wordmarkOf('Việt Nam'), 'Viêt Nam'.normalize('NFD').replace(/\p{M}/gu, ''))
  assert.equal(wordmarkOf('Þór'), 'Thór')
  assert.deepEqual(brandLetters('Kōhī 珈琲'), { text: 'Kohi ', dropped: ['珈', '琲'] })
  assert.equal(wordmarkOf('珈琲'), 'Your brand')
})

test('markup, control, direction and invisible characters are never kept', () => {
  const bad = '<>"`{}\\/;:=()\u0000\u0007\u001b\u200b\u200d\u200e\u200f\u202a\u202e\u2066\u2069\ufeff\u00ad\u2028'
  assert.equal(brandLetters(bad).text, '')
  assert.equal(wordmarkOf('\u202eAc<b>me</b>'), 'Acbmeb')
  assert.equal(wordmarkOf('../Émile'), 'Émile')
  assert.ok(wordmarkOf('É'.repeat(5000)).length <= 40)
})

test('a font that lacks a kept letter draws the plain one, never an empty box', () => {
  assert.ok(KEPT.length > 100)
  for (const file of readdirSync(FONTS).filter((f) => f.endsWith('.ttf'))) {
    const b = readFileSync(join(FONTS, file))
    const font = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
    const lacks = KEPT.filter((c) => !font.charToGlyphIndex(c))
    assert.ok(lacks.length === 0 || file.startsWith('GoudyBookletter1911'), `${file} lacks ${lacks.join('')}`)
    for (const c of lacks) assert.ok([...drawable(font, c)].every((x) => font.charToGlyphIndex(x)), `${file}: ${c}`)
  }
})

test('file names use plain letters', () => {
  assert.equal(projectSlug('Crème & Söhne Café'), 'creme-sohne-cafe')
  assert.equal(projectSlug('Łódź Straße'), 'lodz-strasse')
  assert.equal(plainLetters('Ærø'), 'aero')
  assert.equal(projectToBrand({ design: { palette: { colors: ['#2F6B4F'] } }, projectName: 'Crème & Söhne' }).slug, 'p-creme-sohne')
})

test('a repeated colour name is numbered, never "Alternative"', () => {
  const near = ['#2F6B4F', '#1B1F1C', '#F4F1EA', '#C8553D', '#E9C46A', '#6B4F8A', '#1A3897', '#0AA6D3', '#1A2292']
  const names = projectToBrand({ design: { palette: { colors: near } }, projectName: 'Plain Co' }).colours.map((c) => c.name)
  assert.equal(new Set(names).size, names.length)
  assert.ok(!names.some((n) => /^Alternative/.test(n)), names.join(', '))
  assert.ok(names.some((n) => / 2$/.test(n)), names.join(', '))
})

test('a long name ends after a whole word', () => {
  assert.equal(wordmarkOf('The Northern Rivers Community Garden and Kitchen'), 'The Northern Rivers Community Garden and')
  assert.equal(wordmarkOf('Harbour & Hinterland Furniture Restoration, Ballina'), 'Harbour & Hinterland Furniture')
  assert.equal(wordmarkOf('A'.repeat(60)), 'A'.repeat(40))
  assert.equal(wordmarkOf('Exactly Forty Letters Long Brand Name Ok'), 'Exactly Forty Letters Long Brand Name Ok')
})
