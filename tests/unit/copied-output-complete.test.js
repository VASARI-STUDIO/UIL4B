// What a tool copies is whole and usable, or Copy says what is missing.
//   1. Structured data needs its main facts before it copies.   Break: return null at the top of schemaMissing.
//   2. A copied alt text stays on one row of a sheet.           Break: join the raw cells in tabRows.
//   3. A held or very large typed picture size is explained.    Break: return null at the top of sizeWarning.
//   4. The font import is a stylesheet line, not an address.    Break: return url from fontImportLine.
import test from 'node:test'
import assert from 'node:assert/strict'
import { schemaMissing } from '../../src/utils/schemaMissing.js'
import { csvCell, tabRows } from '../../src/utils/csv.js'
import { sizeWarning } from '../../src/utils/stillEdit.js'
import { buildFontImportUrl, fontImportLine } from '../../src/utils/fontImport.js'

const EMPTY = { name: '', url: '', streetAddress: '', addressLocality: '' }

test('1. structured data names what is missing, and copies once it is there', () => {
  for (const type of ['WebSite', 'Organization', 'LocalBusiness', 'Article']) assert.match(schemaMissing(type, EMPTY, []), /^Add /, type)
  assert.match(schemaMissing('WebSite', { ...EMPTY, name: 'Harbour' }), /web address/)
  assert.equal(schemaMissing('WebSite', { ...EMPTY, name: 'Harbour', url: 'https://harbour.test/' }), null)
  assert.equal(schemaMissing('Organization', { ...EMPTY, name: 'Harbour' }), null)
  assert.equal(schemaMissing('LocalBusiness', { ...EMPTY, name: 'Harbour', addressLocality: 'Sydney' }), null)
  assert.match(schemaMissing('FAQPage', EMPTY, [{ q: 'Open?', a: ' ' }]), /question and its answer/)
  assert.equal(schemaMissing('FAQPage', EMPTY, [{ q: 'Open?', a: 'Yes.' }]), null)
})

test('2. line breaks and tabs in alt text do not split a pasted row', () => {
  const text = tabRows([['a.png', 'A red boat\non calm\twater'], ['b.png', '']])
  assert.deepEqual(text.split('\n').map((r) => r.split('\t')), [['a.png', 'A red boat on calm water'], ['b.png', '']])
  assert.equal(csvCell('A\nB'), '"A\nB"')
})

test('3. a typed size at the limit, past it, or very large is explained', () => {
  assert.equal(sizeWarning({ outW: 0, outH: 0 }, [{ w: 9000, h: 9000 }]), null)
  assert.equal(sizeWarning({ outW: 1200, outH: 0 }, [{ w: 1200, h: 800 }]), null)
  assert.match(sizeWarning({ outW: 16384, outH: 0 }, [{ w: 16384, h: 10923 }]), /16,384 px.*phone/)
  assert.match(sizeWarning({ outW: 16384, outH: 0 }, [{ w: 16384, h: 24576 }]), /smaller size/)
})

test('4. the copied font import works at the top of a stylesheet', () => {
  assert.equal(fontImportLine(buildFontImportUrl([{ family: 'Young Serif', weights: [400] }])), "@import url('https://fonts.googleapis.com/css2?family=Young%20Serif:wght@400&display=swap');")
})
