// Every word a v2 kit page draws sits in an element with a slot id (data-slot) or is marked as the book's own working (data-fixed).
//  1. NO UNSLOTTED TEXT: every page of every kit, in both shapes (the kit's sample brand, a project's brand) and both sizes, has no text node
//     with words outside a data-slot / data-fixed element.
//     MUTATION: delete one `id: '...',` from a t() call in a page file under api/_lib/exportThemes/fonts/v2/03_themes; the test names that page and the text.
//  2. THE FINDER: it reports bare text and leaves slotted, fixed and number-only text alone (so a green run in 1 means something).
//     MUTATION: make unslotted() in scripts/kit-slot-registry.mjs return [] and the first check fails.
//  3. IDS: a slot id is "<page>.<name>" (or a shared "all.<name>"); a page names its slots once each.
//     MUTATION: in slotOf (08_v2_book/lib/blocks.js) drop the numbering of a repeat and two elements on one page share an id.
import test from 'node:test'
import assert from 'node:assert/strict'
import { KITS, SIZES, SHAPES, renderKitPages } from '../../scripts/kit-render-pages.mjs'
import { readFileSync } from 'node:fs'
import { unslotted } from '../../scripts/kit-slot-registry.mjs'
import { SAMPLE_WORDS, SHARED_FILE, sharedIds, sharedText } from '../../scripts/kit-slot-share.mjs'

test('the finder reports bare text only', () => {
  assert.equal(unslotted('<section><div class="t">Hello there</div></section>').length, 1)
  assert.equal(unslotted('<section><div class="t" data-slot="cover.title">Hello there</div></section>').length, 0)
  assert.equal(unslotted('<section><div class="t" data-fixed>Hello there</div></section>').length, 0)
  assert.equal(unslotted('<section><div class="t">12 / 40 #FF00AA 16px</div></section>').length, 0)
  assert.equal(unslotted('<section><div data-slot="a.b"><span><b>Nested words</b></span></div></section>').length, 0)
})

for (const kit of KITS) {
  test(`${kit}: no text without a slot id, every page, both shapes and sizes`, async () => {
    const bad = []
    for (const shape of SHAPES) for (const size of SIZES) for (const p of await renderKitPages(kit, shape, size)) {
      for (const u of unslotted(p.html)) bad.push(`${shape}/${size}/${p.id}: ${u.text.slice(0, 50)}`)
      const ids = [...p.html.matchAll(/ data-slot="([^"]*)"/g)].map((m) => m[1]).filter((id) => !id.startsWith('all.'))
      const dup = ids.filter((id, i) => ids.indexOf(id) !== i)
      assert.deepEqual(dup, [], `${kit}/${shape}/${size}/${p.id}: a slot id used twice`)
      for (const id of ids) assert.match(id, /^[a-z0-9-]+\.[A-Za-z0-9_-]+$/, `${kit}/${p.id}: slot id shape`)
    }
    assert.deepEqual([...new Set(bad)].slice(0, 20), [])
  })
}

// A slot's id comes from its place in the page, never from the words drawn: a person whose own words read like a kit's sample text gets the same ids.
//  4. MUTATION: put a text-keyed share back in slotOf (08_v2_book/lib/blocks.js), e.g. return 'all.open' when the drawn text is 'Open'; the project named "Open" gets different ids.
//  5. MUTATION: change a sample word in a kit page without refreshing scripts/kit-slot-shared.json (node scripts/kit-slot-share.mjs); the check fails.
const slotIds = (pages) => pages.map((p) => `${p.id}: ${[...p.html.matchAll(/ data-slot="([^"]*)"/g)].map((m) => m[1]).join(' ')}`)
for (const kit of KITS) {
  test(`${kit}: a project whose own words equal the sample text draws the same slot ids`, async () => {
    // The control has the same length and spacing with no letter or digit of a sample word, so only the words differ.
    for (const size of SIZES) for (const word of Object.keys(SAMPLE_WORDS)) {
      // a date-shaped tagline is read as a date by the engine and drops the description, so a date is compared with another date (and kept out of the name)
      const isDate = /^\d\d [A-Z][a-z]{2}$/.test(word)
      const control = isDate ? '14 Oct' : word.replace(/[A-Za-z]/g, 'x').replace(/\d/g, '7')
      const as = (w) => (isDate ? { name: 'Plain Co', line: w } : { name: w, line: w })
      const base = slotIds(await renderKitPages(kit, 'project', size, as(control)))
      const mine = slotIds(await renderKitPages(kit, 'project', size, as(word)))
      assert.deepEqual(mine, base, `${kit}/${size}: a project's own "${word}" changed a slot id`)
    }
  })
}

test('the shared-slot table is current', async () => {
  assert.equal(readFileSync(SHARED_FILE, 'utf8').replace(/\r\n/g, '\n'), sharedText(await sharedIds()), 'run node scripts/kit-slot-share.mjs')
})
