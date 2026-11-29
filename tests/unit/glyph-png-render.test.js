// The server-side PNG: the renderer loads once, draws a real PNG, bounds its work, and the
// browser half only ever saves PNG bytes the server sent.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { renderPng } from '../../api/_lib/library/glyphPng.js'
import { requestGlyphExport, glyphPngBlob } from '../../src/utils/glyphExport.js'
import { stripJs } from '../helpers/strip-comments.js'

const SQUARE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="64" height="64"><rect x="4" y="4" width="16" height="16" fill="#cc3300"/></svg>'

test('renderPng draws a PNG of the size asked and reuses the loaded renderer', async () => {
  const a = await renderPng(SQUARE, 64)
  const b = await renderPng(SQUARE, 64)
  const bytes = Buffer.from(a.base64, 'base64')
  assert.deepEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [64, 64])
  assert.deepEqual([a.width, a.height], [64, 64])
  assert.equal(b.base64, a.base64)
})

test('renderPng paints the artwork: a filled square is not a blank bitmap', async () => {
  const filled = Buffer.from((await renderPng(SQUARE, 64)).base64, 'base64')
  const blank = Buffer.from((await renderPng('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="64" height="64"></svg>', 64)).base64, 'base64')
  assert.notDeepEqual(filled, blank)
})

test('renderPng returns null for markup it cannot draw and for a bitmap past the size cap', async () => {
  assert.equal(await renderPng('not svg at all', 64), null)
  assert.equal(await renderPng('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 100" width="2048" height="204800"><path d="M0 0h1v100z"/></svg>', 2048), null)
})

test('the wasm file is read by a literal URL the deploy tracer follows, and it exists', () => {
  const code = stripJs(fs.readFileSync(new URL('../../api/_lib/library/glyphPng.js', import.meta.url), 'utf8'))
  const m = /new URL\('([^']*index_bg\.wasm)', import\.meta\.url\)/.exec(code)
  assert.ok(m, 'glyphPng.js must name the wasm with a literal new URL(..., import.meta.url)')
  assert.ok(fs.existsSync(new URL(m[1], new URL('../../api/_lib/library/glyphPng.js', import.meta.url))), `${m[1]} does not exist`)
  const pkg = JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
  assert.match(pkg.dependencies['@resvg/resvg-wasm'], /^\d+\.\d+\.\d+$/, 'the renderer is a runtime dependency pinned to an exact version')
})

test('the browser has no PNG path of its own: it saves server bytes and nothing else', () => {
  const files = ['../../src/pages/IconLibrary.jsx', '../../src/components/library/EmojiDetailDialog.jsx', '../../src/utils/iconDownload.js']
  for (const f of files) {
    const code = stripJs(fs.readFileSync(new URL(f, import.meta.url), 'utf8'))
    // sampleGlyph still reads pixels from a canvas to measure tint; it must never encode one.
    assert.ok(!/toBlob\(|toDataURL\(|convertToBlob\(|svgToPngBlob/.test(code), `${f} draws a PNG in the browser`)
  }
})

const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const signedIn = () => ({ auth: { currentUser: { getIdToken: async () => 'tok' } } })
const answer = (status, body) => async () => ({ status, ok: status >= 200 && status < 300, json: async () => body })

test('requestGlyphExport hands back PNG bytes for a png request, and glyphPngBlob makes a PNG Blob', async () => {
  const made = await requestGlyphExport({ kind: 'icon-png', svg: '<svg/>', px: 16 }, {
    loadAuth: async () => signedIn(),
    fetchImpl: answer(200, { ok: true, kind: 'icon-png', png: PNG_B64, px: 16, width: 16, height: 16 }),
  })
  assert.equal(made.status, 'ok')
  assert.equal(made.svg, undefined)
  const blob = glyphPngBlob(made)
  assert.equal(blob.type, 'image/png')
  assert.equal(blob.size, Buffer.from(PNG_B64, 'base64').length)
})

test('requestGlyphExport refuses a png answer that is not a PNG, or that carries markup instead', async () => {
  for (const reply of [
    { ok: true, kind: 'icon-png', png: 'AAAA' },
    { ok: true, kind: 'icon-png', svg: '<svg/>' },
    { ok: true, kind: 'emoji', png: PNG_B64 },
  ]) {
    const made = await requestGlyphExport({ kind: 'icon-png', svg: '<svg/>', px: 16 }, { loadAuth: async () => signedIn(), fetchImpl: answer(200, reply) })
    assert.equal(made.status, 'error', JSON.stringify(reply).slice(0, 40))
  }
  assert.equal(glyphPngBlob({ png: 'AAAA' }), null)
  assert.equal(glyphPngBlob({ svg: '<svg/>' }), null)
})

test('a Free account has no PNG: the server says 403 and the client reports pro-required with no file', async () => {
  const made = await requestGlyphExport({ kind: 'emoji', prefix: 'noto', name: 'waving-hand', format: 'png' }, {
    loadAuth: async () => signedIn(), fetchImpl: answer(403, { code: 'pro_required' }),
  })
  assert.deepEqual(made, { status: 'pro-required' })
  assert.equal(glyphPngBlob(made), null)
})
