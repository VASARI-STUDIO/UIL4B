// THE FIGURES BAR: FOUR COUNTS OF THE PRODUCT, EACH ONE COUNTED AGAIN HERE.
//
// The bar once carried placeholder counts of people, exports and projects that nothing measured. It may only print what
// can be counted from the files the product ships, so each figure below is recounted from its source, and a figure about
// customers fails.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ICON_PACK_COUNTS } from '../../src/data/iconPackCounts.generated.js'
import { LIBRARY_TOTALS } from '../../src/data/libraryTotals.js'
import { PROOF_ROWS } from '../../src/components/home/proofStats.js'
import { filterGalleryListTypefaces } from '../../src/utils/fontGallery.js'
import { TOOL_COUNT } from '../../src/components/spectrum/spectrumFacts.js'
import { assertStripperWorks, read, stripComments } from './helpers/source-text.js'

const SRC = {
  proof: stripComments(read('src/components/home/HomeProof.jsx')),
  css: read('src/styles/pages/home-proof.css').replace(/\/\*[\s\S]*?\*\//g, ''),
}

test('the stripper still works, so every source read below can be trusted', () => {
  assertStripperWorks(assert)
})

test('each figure is a fresh count of what ships', () => {
  const icons = Object.values(ICON_PACK_COUNTS).reduce((sum, [n]) => sum + n, 0)
  // What the Font Gallery lists, not the whole catalogue: it leaves the icon, symbol and barcode sets out.
  const fonts = filterGalleryListTypefaces(JSON.parse(read('public/data/font-catalogue.json')).fonts).length
  // Mutation: change any number in iconPackCounts.js or fontCount.js, or swap two rows.
  assert.deepEqual(PROOF_ROWS.map((r) => r.n), [icons, fonts, LIBRARY_TOTALS.palettes + LIBRARY_TOTALS.gradients, TOOL_COUNT])
  // Some sets have no count, so the total is never printed beside a number of sets.
  // Mutation: add "in 51 sets" to the first label.
  for (const { label } of PROOF_ROWS) assert.doesNotMatch(label, /\d/, label)
})

test('no figure is about customers, and none is typed into the band', () => {
  for (const { n, label } of PROOF_ROWS) {
    assert.doesNotMatch(label, /people|users|designers|customers|teams|studios|exported|saved|projects/i, label)
    assert.ok(![186, 540, 72].includes(n), `${n} was a made-up figure`)
  }
  // Mutation: print a number in HomeProof.jsx instead of a row from proofStats.js.
  const copy = [...SRC.proof.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).join(' ')
  assert.ok(copy.includes('Brisbane'), 'the copy scan found nothing, so the check below proves nothing')
  assert.doesNotMatch(copy, /\d/)
})

test('the section is headed by one h2 that takes focus, under the #proof anchor', () => {
  assert.match(SRC.proof, /<section id="proof"[^>]*aria-labelledby="proof-h"/)
  assert.equal([...SRC.proof.matchAll(/<h2\b/g)].length, 1)
  assert.match(SRC.proof, /<h2 id="proof-h"[^>]*tabIndex=\{-1\}>Built in Brisbane\. Here’s what’s inside\.<\/h2>/)
})

test('the four figures are one list that keeps its role, the figure before its words', () => {
  assert.equal(PROOF_ROWS.length, 4)
  assert.match(SRC.proof, /<ul role="list" className="hp-l">/)
  assert.match(SRC.proof, /<strong>\{row\.n\.toLocaleString\('en-AU'\)\}<\/strong> \{row\.label\}/)
})

test('the footer still leads to Community, Discover and feedback, which the band no longer links', () => {
  const footer = read('src/components/spectrum/SpectrumFooter.jsx') + read('src/components/spectrum/FooterFold.jsx')
  for (const to of ['/community', '/discover', '/feedback']) assert.ok(footer.includes(to), `the footer has no link to ${to}`)
})

test('the band loads no data and runs no timer', () => {
  assert.ok(!/useEffect|useState|fetch\(|firebase|IntersectionObserver|requestAnimationFrame|setInterval|setTimeout|addEventListener/i.test(SRC.proof),
    'HomeProof.jsx loads data or runs a timer; the band is static')
})

test('the band reads the theme-aware --hm-* tokens, so it follows light mode', () => {
  assert.match(SRC.css, /\.hp\s*\{[^}]*background:\s*var\(--hm-ground\)/)
  assert.match(SRC.css, /\.hp\s*\{[^}]*color:\s*var\(--hm-ink\)/)
  assert.doesNotMatch(SRC.css, /#[0-9a-f]{3,8}\b/i, 'a hard-coded hex colour is in home-proof.css')
})

test('no rule draws a line above or below the section', () => {
  const TOKENS = read('src/styles/pages/home-tokens.css').replace(/\/\*[\s\S]*?\*\//g, '')
  const PLANS = read('src/styles/pages/home-plans.css').replace(/\/\*[\s\S]*?\*\//g, '')
  const block = (css, sel) => (css.match(new RegExp(`${sel.replace(/[.#]/g, '\\$&')}\\s*\\{([^}]*)\\}`)) || [])[1] || ''
  // Mutation: put `border-top` (or a shadow, outline or background rule) back on `.hp`.
  const hp = block(SRC.css, '.hp')
  assert.ok(hp.length > 0, 'the .hp block was not found')
  assert.doesNotMatch(hp, /(^|[;{\s])(border[a-z-]*|box-shadow|outline)\s*:/)
  // Mutation: restore the shared top rule on `#plans` in home-tokens.css, or a border on `.hpl`.
  assert.doesNotMatch(TOKENS, /#plans[^{]*\{[^}]*(^|[;{\s])border[a-z-]*\s*:/)
  assert.doesNotMatch(TOKENS, /\.sp-proof/)
  assert.doesNotMatch(TOKENS, /--hm-hairline/)
  assert.doesNotMatch(block(PLANS, '.hpl'), /(^|[;{\s])border[a-z-]*\s*:/)
  // The pixel the old top rule took stays as padding, so neither section changes height.
  assert.match(hp, /padding-top:\s*calc\(var\(--section-y-compact\) \+ 1px\)/)
  assert.match(block(PLANS, '.hpl'), /padding-top:\s*calc\(var\(--section-y\) \+ 1px\)/)
})

test('the compact section token is the only vertical space', () => {
  assert.match(SRC.css, /\.hp\s*\{[^}]*padding:\s*var\(--section-y-compact\)\s+var\(--gutter-x\)/)
})
