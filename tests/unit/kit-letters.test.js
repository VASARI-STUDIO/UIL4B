// A brand name keeps the letters every export font can draw, and nothing that could carry markup or hide text.
//
// MUTATIONS (each turns the test named red):
//   1. brandLetters() keeps every letter (`kept.has(ch) || /\p{L}/u.test(ch)`)  -> "every web font..." and "letters no font has..."
//   2. brandLetters() drops the NFC step                                         -> "accents survive however they are typed"
//   3. brandLetters() keeps "<" or a direction mark                             -> "markup, control, direction..."
//   4. projectSlug / slugOf without plainLetters                                -> "file names use plain letters"
//      or fileWord cuts at the letter                                          -> "a file name ends after a whole word"
//   5. brandFromProject names a repeated colour "Alternative n"                  -> "a repeated colour name is numbered"
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import { brandLetters, drawable, fileWord, plainLetters } from '../../src/config/kitLetters.js'
import { projectSlug } from '../../src/utils/exportFileName.js'
import { projectToBrand, wordmarkOf } from '../../api/_lib/exportThemes/brandFromProject.js'
import { loadEngine, renderThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { IDENTITY_NAME_MAX } from '../../src/utils/kitIdentity.js'

const FONTS = 'api/_lib/exportThemes/fonts'
const KEPT = [...Array(0x250 - 0xC0)].map((_, i) => String.fromCodePoint(0xC0 + i)).filter((c) => brandLetters(c).text === c)

test('accents survive however they are typed', () => {
  assert.equal(wordmarkOf('Crème & Söhne'), 'Crème & Söhne')
  assert.equal(wordmarkOf('Cre\u0300me & So\u0308hne'), 'Crème & Söhne')
  assert.equal(wordmarkOf('Œuvre Ångström'), 'Œuvre Ångström')
  assert.equal(wordmarkOf('Straße Ærø'), 'Straße Ærø')
  assert.equal(wordmarkOf('Harper’s – Shop'), "Harper's - Shop")
})

test('letters no font has become their plain letter, and other scripts are dropped', () => {
  assert.equal(wordmarkOf('Việt Nam'), 'Viêt Nam'.normalize('NFD').replace(/\p{M}/gu, ''))
  assert.equal(wordmarkOf('Þór'), 'Thór')
  assert.equal(wordmarkOf('Łódź Świętość'), 'Lódz Swietosc')
  assert.equal(wordmarkOf('Đại İstanbul'), 'Dai Istanbul')
  assert.deepEqual(brandLetters('Kōhī 珈琲'), { text: 'Kohi ', dropped: ['珈', '琲'] })
  assert.equal(wordmarkOf('珈琲'), 'Your brand')
})

test('markup, control, direction and invisible characters are never kept', () => {
  const bad = '<>"`{}\\/;:=()\u0000\u0007\u001b\u200b\u200d\u200e\u200f\u202a\u202e\u2066\u2069\ufeff\u00ad\u2028'
  assert.equal(brandLetters(bad).text, '')
  assert.equal(wordmarkOf('\u202eAc<b>me</b>'), 'Acbmeb')
  assert.equal(wordmarkOf('../Émile'), 'Émile')
  assert.ok(wordmarkOf('É'.repeat(5000)).length <= 80)
})

// The characters a .woff2 file can draw: its cmap table, read after undoing the file's one brotli stream (the cmap is stored as it is).
const TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca']
function lettersOf(file) {
  const b = readFileSync(file)
  let at = 48
  const base128 = () => { let v = 0; for (;;) { const c = b[at++]; v = v * 128 + (c & 127); if (!(c & 128)) return v } }
  const tables = Array.from({ length: b.readUInt16BE(12) }, () => {
    const flags = b[at++], known = flags & 63
    const tag = known === 63 ? b.toString('latin1', at, (at += 4)) : TAGS[known]
    let size = base128()
    // glyf and loca are stored transformed at version 0, every other table when its version is not 0
    if (tag === 'glyf' || tag === 'loca' ? flags >> 6 === 0 : flags >> 6) size = base128()
    return { tag, size }
  })
  const raw = brotliDecompressSync(b.subarray(at, at + b.readUInt32BE(20)))
  let start = 0
  for (const t of tables) { if (t.tag === 'cmap') break; start += t.size }
  const cmap = raw.subarray(start), found = new Set()
  for (let i = 0; i < cmap.readUInt16BE(2); i += 1) {
    const o = cmap.readUInt32BE(8 + i * 8)
    if (cmap.readUInt16BE(o) !== 4) continue
    const n = cmap.readUInt16BE(o + 6) / 2
    for (let k = 0; k < n; k += 1) {
      const end = cmap.readUInt16BE(o + 14 + k * 2), first = cmap.readUInt16BE(o + 16 + (n + k) * 2)
      const delta = cmap.readUInt16BE(o + 16 + (2 * n + k) * 2), ro = o + 16 + (3 * n + k) * 2, off = cmap.readUInt16BE(ro)
      for (let c = first; c <= end && c < 0xFFFF; c += 1) {
        const g = off ? cmap.readUInt16BE(ro + off + (c - first) * 2) : (c + delta) & 0xFFFF
        if (g) found.add(c)
      }
    }
  }
  return found
}

test('every web font the pages use has every kept letter', () => {
  const files = readdirSync(FONTS).filter((f) => f.endsWith('.woff2'))
  assert.ok(KEPT.length > 60 && files.length > 100)
  for (const file of files) {
    const has = lettersOf(join(FONTS, file))
    assert.ok(has.has(65) && !has.has(0x4E00), `${file} was read`)
    assert.deepEqual(KEPT.filter((c) => !has.has(c.codePointAt(0))), [], file)
  }
})

test('a font that lacks a letter draws the plain one, never an empty box', () => {
  const font = { charToGlyphIndex: (c) => (/^[A-Za-z]$/.test(c) ? 1 : 0) }
  assert.equal([...'Łódź Æß'].filter((c) => c !== ' ').map((c) => drawable(font, c)).join(''), 'LodzAEss')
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

test('a name of up to 80 letters is whole; a longer one ends after a whole word', () => {
  for (const name of ['The Northern Rivers Community Garden and Kitchen', 'Brûlée & Crème Étoilée Pâtisserie Française de Montréal Ltée', 'Donaudampfschifffahrtsgesellschaft Wien']) assert.equal(wordmarkOf(name), name)
  assert.equal(wordmarkOf('Word '.repeat(30)), 'Word '.repeat(16).trim())
  assert.equal(wordmarkOf('A'.repeat(100)), 'A'.repeat(80))
  assert.ok(IDENTITY_NAME_MAX <= 80, 'the name field stops where the kits do, so nothing typed is cut later')
})

test('a file name ends after a whole word, the same in the zip, its folders and the app', async () => {
  const name = 'Brûlée & Crème Étoilée Pâtisserie Française de Montréal Ltée'
  assert.equal(fileWord(name), 'brulee-creme-etoilee-patisserie')
  assert.equal(projectSlug(name), fileWord(name))
  assert.equal(fileWord('A'.repeat(60)), 'a'.repeat(40))
  assert.equal(fileWord('珈琲'), '')
  const { name: zip } = await renderThemeExport({ theme: '45-uil4b', row: 'slides', format: 'html', design: { palette: { colors: ['#2F6B4F'] } }, projectName: name })
  assert.match(zip, /^brulee-creme-etoilee-patisserie-brand-guidelines-/)
})

test('every file in a kit is named with the plain letters of the brand name', async () => {
  const E = await loadEngine()
  const { exportManifest } = await import('../../api/_lib/exportThemes/fonts/v2/03_themes/45_uil4b/pages9.js')
  const { slug } = await import('../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/site/facts.js')
  const { name } = E.projectToBrand({ design: { palette: { colors: ['#2F6B4F'] } }, projectName: 'Crème & Søhne' })
  assert.equal(slug(name), 'creme-sohne')
  const said = JSON.stringify(exportManifest({ brand: { name }, fonts: { files: [] } }))
  assert.match(said, /creme-sohne/)
  assert.doesNotMatch(said, /cr-me|s-hne/)
})
