// EXP-56: no kit splits a word mid-way. Builds every page (wide and A4) of all four kits for brands whose names hold a very long word,
// walks each page's text, and fails where the word shows up only as pieces. Also pins the shared helpers in fit.js.
//
// MUTATION: in 08_v2_book/lib/brand/fit.js `wrap`, put back the per-character split of a word wider than the box (the old `for (const ch of w)`
// loop) -> the page walk goes red for 45-uil4b slides; or in 43_daybook/pages4.js b5 put back `.slice(0, 10)` -> red for Daybook misuse.
import test from 'node:test'
import assert from 'node:assert/strict'
import { walk, LONG_NAMES, splitWordsOnPage, textNodes } from '../../scripts/kit-split-words.mjs'
import { wrap, fitWord, fitName, widestWord, measure } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/fit.js'

for (const name of LONG_NAMES) {
  test(`no page of any kit splits a word: ${name}`, async () => {
    const found = await walk(name)
    assert.deepEqual(found, [], found.map((f) => `${f.kit} ${f.size} ${f.page}: ${f.bad.join(', ')}`).join('\n'))
  })
}
test('the walker sees a split word (it is not blind)', () => {
  assert.deepEqual(splitWordsOnPage('<div>Internatio</div><br><div>nalisation</div>', 'Internationalisation').length, 2)
  assert.deepEqual(splitWordsOnPage('<div>Internationalisation</div><div>Rum Tours</div>', 'Internationalisation Rum Tours'), [])
  assert.deepEqual(textNodes('<style>a{}</style><p>One<br>Two</p>'), ['One', 'Two'])
})
test('wrap never splits a word; one wider than the box sits whole on its own row', () => {
  const font = null, w = 100
  const rows = wrap('go Internationalisation now', font, 20, w)
  assert.deepEqual(rows.join(' ').split(' '), ['go', 'Internationalisation', 'now'])
  assert.ok(rows.some((r) => r === 'Internationalisation'))
})
test('fitWord steps down until the widest word fits, and stops at the floor', () => {
  const s = fitWord('Wollongong Electrical', null, 150, 40, { floor: 12 })
  assert.ok(s < 40 && s >= 12 && widestWord('Wollongong Electrical', null, s) <= 150)
  assert.equal(fitWord('Pneumonoultramicroscopicsilicovolcanoconiosis', null, 50, 40, { floor: 12 }), 12)
  assert.equal(fitWord('Plain Co', null, 500, 40), 40)
})
test('fitName skips sizes where a word would not fit whole', () => {
  const r = fitName('Internationalisation', null, 200, [40, 32, 24, 16], { maxLines: 2 })
  assert.ok(r.lines.length === 1 && measure(r.lines[0], null, r.size) <= 200)
  assert.equal(fitName('Internationalisation', null, 20, [40, 16]).fits, false)
})
