// Apple's emoji art is a display-only preview: one module names its source and its
// switch, and nothing that exports, copies or serves a file can reach it.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { APPLE_EMOJI_PREVIEWS_ON, APPLE_EMOJI_DATASOURCE_VERSION, appleEmojiImageUrl } from '../../src/data/appleEmojiPreview.js'
import { EMOJI_STYLE_SETS } from '../../src/utils/emojiStyleNames.js'
import { serveGlyphExport } from '../../api/_lib/library/glyphExport.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const BASE = `https://cdn.jsdelivr.net/npm/emoji-datasource-apple@${APPLE_EMOJI_DATASOURCE_VERSION}/img/apple/64/`

test('the Apple previews are on, and the image source is the pinned jsDelivr datasource', () => {
  assert.equal(APPLE_EMOJI_PREVIEWS_ON, true)
  assert.match(APPLE_EMOJI_DATASOURCE_VERSION, /^\d+\.\d+\.\d+$/, 'the version is pinned, never a range or "latest"')
})

test('appleEmojiImageUrl names the file by lower-case code points', () => {
  assert.equal(appleEmojiImageUrl('\u{1F44B}'), `${BASE}1f44b.png`)
  assert.equal(appleEmojiImageUrl('\u{1F44B}\u{1F3FD}'), `${BASE}1f44b-1f3fd.png`)
  assert.equal(appleEmojiImageUrl('\u{1F9D1}‍\u{1F4BB}'), `${BASE}1f9d1-200d-1f4bb.png`)
  assert.equal(appleEmojiImageUrl('\u{1F1FA}\u{1F1F8}'), `${BASE}1f1fa-1f1f8.png`)
})

test('a lone text-default symbol gets its emoji selector, as the datasource names it', () => {
  assert.equal(appleEmojiImageUrl('❤'), `${BASE}2764-fe0f.png`)
  assert.equal(appleEmojiImageUrl('❤️'), `${BASE}2764-fe0f.png`)
  assert.equal(appleEmojiImageUrl('©'), `${BASE}00a9-fe0f.png`)
})

test('no emoji, no URL', () => {
  for (const v of ['', undefined, null, 42]) assert.equal(appleEmojiImageUrl(v), '')
})

test('Apple is not one of the export sets: the allowlist is the four open sets', () => {
  assert.deepEqual(EMOJI_STYLE_SETS.map((s) => s.prefix).sort(), ['fluent-emoji', 'noto', 'openmoji', 'twemoji'])
  assert.ok(!EMOJI_STYLE_SETS.some((s) => /apple/i.test(`${s.prefix} ${s.label} ${s.platform || ''}`)))
})

test('the export route refuses an Apple set and never fetches for it', async () => {
  for (const prefix of ['apple', 'apple-emoji', 'emoji-datasource-apple']) {
    const res = { statusCode: null, body: null, headers: {}, setHeader() {}, status(c) { res.statusCode = c; return res }, json(b) { res.body = b; return res } }
    await serveGlyphExport(
      { method: 'POST', headers: { authorization: 'Bearer good-token' }, query: { export: 'glyph' }, body: { kind: 'emoji', prefix, name: 'waving-hand', format: 'png' } },
      res,
      {
        verifyIdToken: async () => ({ uid: 'pro-1', email: 'pro@example.com', email_verified: true }),
        readUser: async () => ({ lifetimeEntitlement: { active: true } }),
        fetchImpl: async () => assert.fail('an Apple request must never reach an upstream'),
      },
    )
    assert.equal(res.statusCode, 400, prefix)
  }
})

test('only the Styles row imports the Apple module: no export, copy or server file can reach it', () => {
  const importers = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(m?js|jsx)$/.test(entry.name) && /appleEmojiPreview/.test(fs.readFileSync(full, 'utf8'))) importers.push(path.relative(root, full).replace(/\\/g, '/'))
    }
  }
  walk(path.join(root, 'src'))
  walk(path.join(root, 'api'))
  assert.deepEqual(importers.sort(), ['src/components/library/EmojiStyles.jsx', 'src/data/appleEmojiPreview.js'])
})
