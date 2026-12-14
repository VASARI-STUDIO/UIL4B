// THE COMMUNITY BAND: IT PRINTS NO FIGURE, AND SAYS WHERE SHARED WORK WILL SHOW.
//
// The band used to carry placeholder counts (people, exports, saves). None was
// measured, so they were removed along with the module that held them. What is
// left is three ways in, three empty dashed slots and a "Share yours." card.
// A count may come back only when it is measured; these tests keep the band
// honest until then.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { assertStripperWorks, read, stripComments } from './helpers/source-text.js'

const SRC = {
  proof: stripComments(read('src/components/home/HomeProof.jsx')),
  css: read('src/styles/pages/home-proof.css').replace(/\/\*[\s\S]*?\*\//g, ''),
}

test('the stripper still works, so every source read below can be trusted', () => {
  assertStripperWorks(assert)
})

test('the placeholder figure module is gone and the band does not read it', () => {
  assert.equal(fs.existsSync('src/components/home/proofStats.js'), false, 'proofStats.js is back')
  assert.doesNotMatch(SRC.proof, /proofStats|PROOF_ROWS|STATS/, 'HomeProof.jsx reads the removed figure module')
})

test('the band prints no figure: no digit in its copy, and none of the old counts', () => {
  // Class names are not copy, so look only at JSX text and the way labels.
  const copy = [...SRC.proof.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).join(' ')
    + ' ' + [...SRC.proof.matchAll(/label: '([^']*)'/g)].map((m) => m[1]).join(' ')
  assert.ok(copy.length > 150, 'the copy scan found almost nothing, so the check below proves nothing')
  assert.doesNotMatch(copy.replace(/UI L4B/g, ''), /\d/, `a number is printed in the community band: ${copy}`)
  for (const old of ['186', '540', 'people have opened', 'tools in place of']) {
    assert.ok(!SRC.proof.includes(old), `the old figure "${old}" is back in HomeProof.jsx`)
  }
})

test('the section is headed by one h2 that takes focus, under the #proof anchor', () => {
  assert.match(SRC.proof, /<section id="proof"[^>]*aria-labelledby="proof-h"/)
  assert.equal([...SRC.proof.matchAll(/<h2\b/g)].length, 1)
  assert.match(SRC.proof, /<h2 id="proof-h"[^>]*tabIndex=\{-1\}>An active community\.<\/h2>/)
})

test('there are three ways in, to the community, Discover and feedback, in a list that keeps its role', () => {
  assert.match(SRC.proof, /<ul role="list" className="hp-ways">/)
  const to = [...SRC.proof.matchAll(/\{ to: '([^']+)'/g)].map((m) => m[1])
  assert.deepEqual(to, ['/community', '/discover', '/feedback'])
  assert.match(SRC.proof, /WAYS\.map/)
})

test('three empty slots are drawn hidden from assistive tech, beside the Share yours. card', () => {
  assert.match(SRC.proof, /<div className="hp-slots" aria-hidden="true">/)
  assert.match(SRC.proof, /\[0, 1, 2\]\.map/)
  assert.match(SRC.proof, /className="hp-slot"/)
  assert.match(SRC.proof, /<p className="hp-share-h">Share yours\.<\/p>/)
  assert.match(SRC.proof, /<Link className="hp-pill" to="\/community">Share your work<\/Link>/)
  // The slots are dashed outlines, not filled samples.
  assert.match(SRC.css, /\.hp-slot\s*\{[^}]*border:\s*1px dashed/)
})

test('the band says where it is made and loads no data or timer', () => {
  assert.match(SRC.proof, /made in Brisbane by a small team/)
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
