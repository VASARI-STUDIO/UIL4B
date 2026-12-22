// The strip and Pages tab pictures, the parts with no DOM.
// MUTATIONS (each must fail the test named after it):
//   - nextBook(): start `seen` from {} on every redraw (drop `...same?.seen`)  -> "a page taken out keeps the last picture drawn of it"
//   - nextBook(): return prev when the key differs (`const same = prev`)        -> "another kit or size starts again"
//   - thumbDoc(): drop the `!CSP_META.test(html)` check                         -> "a document with no policy gets no picture"
//   - thumbDoc(): pass `one: 1` to wallLayout                                   -> "the document shows one page and no script of ours"
import test from 'node:test'
import assert from 'node:assert/strict'
import { nextBook, thumbDoc } from '../../src/utils/kitEdits/thumbs.js'

const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'">`
const doc = (tag) => `<!doctype html><head>${CSP}</head><body>${tag}</body>`
const size = { w: 1280, h: 720 }

test('a page taken out keeps the last picture drawn of it', () => {
  const one = nextBook(null, 'k|wide', { html: doc('a'), count: 2, ids: ['cover', 'about'] })
  const two = nextBook(one, 'k|wide', { html: doc('b'), count: 1, ids: ['cover'] })
  assert.deepEqual(two.seen.cover, { html: doc('b'), count: 1, n: 1 })
  assert.deepEqual(two.seen.about, { html: doc('a'), count: 2, n: 2 })
  assert.equal(nextBook(two, 'k|wide', { status: 'loading' }), two)
})

test('another kit or size starts again', () => {
  const one = nextBook(null, 'k|wide', { html: doc('a'), count: 1, ids: ['cover'] })
  assert.equal(nextBook(one, 'k|a4-portrait', null), null)
  assert.deepEqual(Object.keys(nextBook(one, 'other|wide', { html: doc('b'), count: 1, ids: ['about'] }).seen), ['about'])
})

test('a document with no policy gets no picture', () => {
  assert.equal(thumbDoc({ html: '<head></head><body></body>', count: 1, n: 1 }, size, 112), '')
  assert.equal(thumbDoc(undefined, size, 112), '')
})

test('the document shows one page and no script of ours', () => {
  const out = thumbDoc({ html: doc('x'), count: 3, n: 2 }, size, 112)
  assert.ok(out.includes(CSP))
  assert.ok(!out.includes('<script'))
  assert.match(out, /section\.pg\[data-n="2"\]\{left:0px/)
  assert.match(out, /section\.pg\[data-n="1"\]\{display:none\}/)
})
