// EXP-01(a): when the book PDF is on (KIT_BOOK_PDF=1) and cannot be made, one warning says why, the zip ships without the PDF, and
// neither the page's Downloads list nor the README names a PDF that is not in the zip.
//
// MUTATIONS: bookPdf.js `fail` returning null without console.warn -> the two warning tests go red.
//   brandData.js buildKitSite passing `book: true` to appFiles regardless of extra -> "README names no book folder" goes red.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { bookPdf } from '../../api/_lib/exportThemes/v2/bookPdf.js'
import { buildKit, zipEntries } from '../../scripts/kit-zip-trees.mjs'
import { inflateRawSync } from 'node:zlib'

const withEnv = async (v, fn) => { const old = process.env.KIT_BOOK_PDF; process.env.KIT_BOOK_PDF = v; try { return await fn() } finally { if (old === undefined) delete process.env.KIT_BOOK_PDF; else process.env.KIT_BOOK_PDF = old } }

test('no Chromium installed: null, and one warning that names the reason', async () => {
  const warn = mock.method(console, 'warn', () => {})
  try {
    const out = await withEnv('1', () => bookPdf('<p>x</p>', { load: async () => null }))
    assert.equal(out, null)
    assert.equal(warn.mock.callCount(), 1)
    assert.match(String(warn.mock.calls[0].arguments[0]), /brand book PDF was left out.*playwright/)
  } finally { warn.mock.restore() }
})
test('the browser fails to start: null, and one warning with the error', async () => {
  const warn = mock.method(console, 'warn', () => {})
  const pw = { chromium: { launch: async () => { throw new Error('Executable does not exist at /nowhere') } } }
  try {
    const out = await withEnv('1', () => bookPdf('<p>x</p>', { load: async (n) => (n.startsWith('playwright') ? pw : null) }))
    assert.equal(out, null)
    assert.equal(warn.mock.callCount(), 1)
    assert.match(String(warn.mock.calls[0].arguments[0]), /Executable does not exist/)
  } finally { warn.mock.restore() }
})
test('off (no KIT_BOOK_PDF): null and no warning', async () => {
  const warn = mock.method(console, 'warn', () => {})
  try {
    assert.equal(await withEnv('0', () => bookPdf('<p>x</p>', { load: async () => null })), null)
    assert.equal(warn.mock.callCount(), 0)
  } finally { warn.mock.restore() }
})
test('a zip built without the PDF lists no book PDF in the page or the README', async () => {
  const buf = (await buildKit('45-uil4b')).zip, files = {}
  for (const e of zipEntries(buf)) {
    if (e.name.endsWith('/')) continue
    const nl = buf.readUInt16LE(e.off + 26), xl = buf.readUInt16LE(e.off + 28), st = e.off + 30 + nl + xl
    files[e.name.split('/').slice(1).join('/')] = inflateRawSync(buf.subarray(st, st + e.comp))
  }
  assert.ok(!Object.keys(files).some((n) => /^book\//.test(n)))
  const data = JSON.parse(files['index.html'].toString('utf8').match(/<script type="application\/json" id="brand">([\s\S]*?)<\/script>/)[1].replace(/\\u003c/gi, '<'))
  assert.ok(!data.files.some((g) => /brand book/i.test(g.group) || g.links.some((l) => /^book\//.test(l.href))))
  assert.ok(!/book\/|brand book/i.test(files['README.txt'].toString('utf8')), 'README names no book folder')
})
