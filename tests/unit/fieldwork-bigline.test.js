// Fieldwork's big line (billboard and poster headline) never splits a word across rows. When the widest word does not fit,
// the size steps down; at the floor the word overflows whole, unless it is over 24 letters: then it is broken at the width.
//
// MUTATION: in 42_fieldwork/pages.js bigLine, remove the `widest(text, sz) <= w` test -> the long-word tests go red (rows hold word pieces).
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadEngine, siteBrand } from '../../api/_lib/exportThemeRoute.js'
import { v2Theme } from '../../api/_lib/exportThemes/v2/index.js'
import { bigLine } from '../../api/_lib/exportThemes/fonts/v2/03_themes/42_fieldwork/pages.js'
import { measure, faceFor } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/fit.js'
import { DESIGN } from '../../scripts/kit-zip-trees.mjs'

const E = await loadEngine(), brand = siteBrand(E.projectToBrand({ design: DESIGN, projectName: 'Plain Co' }))
const theme = await v2Theme('42-fieldwork', brand, DESIGN)
const df = faceFor(theme, 'display')
// the billboard's own numbers: wide page, bw 760, text box tw - 16, max 62, min 24, four rows
const W = Math.round(760 * 0.52) - 16, OPTS = { max: Math.round(760 * 0.082), min: 24, maxLines: 4 }
const wordsOf = (t) => t.split(/\s+/).filter(Boolean)

for (const text of ['Design systems that travel everywhere', 'Internationalisation', 'Wollongong Electrical', 'Plain Co']) {
  test(`bigLine never splits a word: ${text}`, () => {
    const r = bigLine(theme, text, null, W, OPTS)
    assert.ok(r.size >= OPTS.min && r.size <= OPTS.max)
    assert.ok(r.rows.length <= OPTS.maxLines)
    assert.deepEqual(r.rows.join(' ').split(' '), wordsOf(text), 'the rows hold exactly the input words, whole')
    for (const row of r.rows) assert.ok(measure(row, df, r.size) <= W, `row "${row}" fits at ${r.size}`)
  })
}
test('at the floor a word of up to 24 letters stays whole and overflows its row; it is not cut', () => {
  const word = 'Donaudampfschifffahrt'
  const r = bigLine(theme, word, null, 60, OPTS)
  assert.equal(r.size, OPTS.min)
  assert.deepEqual(r.rows, [word])
})
test('at the floor a longer word is broken at the width with every letter kept, so it never runs off the page', () => {
  const word = 'Pneumonoultramicroscopicsilicovolcanoconiosis'
  const r = bigLine(theme, word, null, W, OPTS)
  assert.equal(r.rows.join(''), word)
  for (const row of r.rows) assert.ok(measure(row, df, r.size) <= W, `row "${row}" fits at ${r.size}`)
})
test('too many rows at the floor are cut to maxLines with one ellipsis', () => {
  const r = bigLine(theme, 'one two three four five six seven eight nine ten eleven twelve', null, 60, { max: 30, min: 24, maxLines: 2 })
  assert.equal(r.rows.length, 2)
  assert.ok(r.rows[1].endsWith('…'))
})
