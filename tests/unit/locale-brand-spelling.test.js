// VISIBLE COPY SAYS "UI L4B", WITH A SPACE.
//
// Every locale file is read as data and each string VALUE is checked. Keys,
// code and URLs are not locale values, so "UIL4B" in those would not trip this.
// The unspaced "UIL4B" stays only where a screen reader needs it said as one
// word (aria-label, sr-only), and none of that lives in the locale files.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const DIR = 'src/locales'
const FILES = readdirSync(DIR).filter((f) => f.endsWith('.json'))

function* values(node, trail = '') {
  if (typeof node === 'string') yield [trail, node]
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) yield* values(v, trail ? `${trail}.${k}` : k)
  }
}

test('the locale folder has locale files to check', () => {
  assert.ok(FILES.length >= 10, `expected the ten locale files, found ${FILES.length}`)
})

for (const file of FILES) {
  test(`${file} has no visible "UIL4B" in any value`, () => {
    const json = JSON.parse(readFileSync(path.join(DIR, file), 'utf8'))
    const hits = [...values(json)].filter(([, v]) => /UIL4B/.test(v)).map(([k]) => k)
    assert.deepEqual(hits, [], `write "UI L4B" in: ${hits.join(', ')}`)
  })
}

test('the checker can see a hit: a value spelt "UIL4B" is caught', () => {
  const hits = [...values({ a: { b: 'Log in to UIL4B' }, c: 'UI L4B' })]
    .filter(([, v]) => /UIL4B/.test(v))
  assert.deepEqual(hits, [['a.b', 'Log in to UIL4B']])
})

// ── The same rule for the copy that does not live in the locale files ───────
// Page titles and descriptions, the HTML shell's meta tags, the web manifest and the footer are read as text. Comments are
// dropped first (they may name a design file), then the few forms that are not visible copy are allowed: URLs and hostnames
// (uil4b.com), environment variables and test hooks (UIL4B_ / __UIL4B_), and file names (UIL4B-...).
import { read, stripComments } from './helpers/source-text.js'

const UNSPACED = /UIL4B/i
const ALLOWED = /(?:https?:\/\/\S*|\buil4b\.com|__UIL4B_\w*|\bUIL4B_\w+|\bUIL4B-[\w-]+|\.uil4b\b)/gi
const withoutAllowed = (text) => text.replace(ALLOWED, '')
const stripHtmlComments = (text) => text.replace(/<!--[\s\S]*?-->/g, '')

const VISIBLE_SOURCES = [
  ['src/data/routeMetaMap.js', (s) => stripComments(s)],
  ['src/data/routeMetaGated.js', (s) => stripComments(s)],
  ['src/components/spectrum/SpectrumFooter.jsx', (s) => stripComments(s)],
  ['src/components/SpectrumNav.jsx', (s) => stripComments(s)],
  ['index.html', stripHtmlComments],
  ['public/site.webmanifest', (s) => s],
]

for (const [file, strip] of VISIBLE_SOURCES) {
  test(`${file} has no unspaced "UIL4B" in its visible copy`, () => {
    const text = withoutAllowed(strip(read(file)))
    const hits = text.split('\n').filter((l) => UNSPACED.test(l)).map((l) => l.trim().slice(0, 80))
    assert.deepEqual(hits, [], `write "UI L4B" in: ${hits.join(' | ')}`)
  })
}

test('the web manifest names the app "UI L4B" in name and short_name', () => {
  const manifest = JSON.parse(read('public/site.webmanifest'))
  assert.equal(manifest.name, 'UI L4B')
  assert.equal(manifest.short_name, 'UI L4B')
})

test('the home title and the title template carry the spaced name', () => {
  const meta = read('src/data/routeMetaMap.js')
  assert.match(meta, /HOME_TITLE = 'UI L4B: /)
  assert.match(read('src/App.jsx'), /'Design Toolkit \| UI L4B'/)
})

test('the allow-list lets a URL through and still catches visible copy', () => {
  assert.equal(UNSPACED.test(withoutAllowed('see https://www.uil4b.com/plans and uil4b.com')), false)
  assert.equal(UNSPACED.test(withoutAllowed('window.__UIL4B_ROLL_SEED__')), false)
  assert.equal(UNSPACED.test(withoutAllowed('<title>UIL4B | Plans</title>')), true)
})
