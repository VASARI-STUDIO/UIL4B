// EXP-56 (round 2): the default sample brand (UI L4B: its name, tagline and lead) never shows a word of its own text in pieces and never
// draws it past its box or the page, on any page of any kit, wide or A4. Round 1 only walked long made-up names; Fieldwork's outdoors
// poster still ran "everywhere." past the page's right margin in the shipped sample ("Build the kit once. Use it everywhere.").
// The walkers live in scripts/kit-split-words.mjs (one implementation, also run by `node scripts/kit-split-words.mjs --sample`).
//
// MUTATION: check out origin/main's 08_v2_book/lib/brand/fit.js and 42_fieldwork/pages.js (or put the per-character split back into `wrap`)
//   -> the "pieces" case goes red for Fieldwork ("everywhe | re"); give the Fieldwork outdoors poster in pages5.js its old width
//   (to the page edge, not the content margin) -> the "past its box" case goes red.
import test from 'node:test'
import assert from 'node:assert/strict'
import { brokenWords, walkSample, overflowSample } from '../../scripts/kit-split-words.mjs'
import { KITS } from '../../scripts/kit-zip-trees.mjs'

test('the detector sees a word broken across rows, and leaves whole words alone', () => {
  const words = ['everywhere']
  assert.deepEqual(brokenWords('<div>Use it everyw</div><br><div>here.</div>', words), ['everyw | here (of everywhere)'])
  assert.deepEqual(brokenWords('<div>Use it every-</div><div>where</div>', words), ['every | where (of everywhere)'])
  assert.deepEqual(brokenWords('<div>Use it</div><div>everywhere.</div><div>Where?</div>', words), [])
})
for (const kit of KITS) {
  test(`${kit}: no page, wide or A4, shows a word of the sample brand's name, tagline or lead in pieces`, async () => {
    const found = await walkSample([kit])
    assert.deepEqual(found, [], found.map((f) => `${f.kit} ${f.size} ${f.page}: ${f.bad.join(', ')}`).join('\n'))
  })
  test(`${kit}: no page, wide or A4, draws text past its own box or the page`, async (t) => {
    const found = await overflowSample([kit])
    if (found === null) return t.skip('Playwright Chromium is not installed here; run it where it is')
    assert.deepEqual(found, [], found.map((f) => `${f.kit} ${f.size} ${f.page}: ${f.bad.join('; ')}`).join('\n'))
  })
}
