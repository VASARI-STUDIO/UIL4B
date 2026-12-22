// A share link the tool cannot read says so instead of opening something else.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { brokenShareLink } from '../../src/pages/brokenShareLink.js'
import { decodeGradientParams } from '../../src/data/gradientGallery.js'

test('unreadable palette and gradient links are broken', () => {
  for (const q of ['?c=zzz', '?c=123', '?c=', '?c=4338E0']) assert.equal(brokenShareLink('/create/palette', q), 'palette', q)
  for (const q of ['?gs=garbage', '?g=garbage', '?gs=']) assert.equal(brokenShareLink('/create/gradient/', q), 'gradient', q)
})

test('good links and plain visits are left alone', () => {
  assert.equal(brokenShareLink('/create/palette', ''), null)
  assert.equal(brokenShareLink('/create/palette', '?c=4338E0,7C6CF0'), null)
  assert.equal(brokenShareLink('/create/palette', '?utm_source=x'), null)
  assert.equal(brokenShareLink('/create/gradient', '?gs=4338E0-0_7C6CF0-100&gt=linear'), null)
  assert.equal(brokenShareLink('/create/tint', '?c=zzz'), null)
})

test('a gradient link is broken exactly when the generator cannot decode it', () => {
  const stop = '4338E0-0'
  for (const gs of ['', stop, `${stop}_`, `${stop}_7c6cf0-100`, `${stop}_7C6CF0-1000`, `${stop}_#7C6CF0-100`,
    Array(12).fill(stop).join('_') + '_zzz', `${Array(11).fill(stop).join('_')}_zzz`]) {
    const params = new URLSearchParams({ gs })
    assert.equal(brokenShareLink('/create/gradient', `?${params}`) === null, decodeGradientParams(params) !== null, gs)
  }
})

test('the tool page shows the broken-link message', () => {
  const src = readFileSync(new URL('../../src/pages/CreateTool.jsx', import.meta.url), 'utf8')
  assert.match(src, /<BrokenShareLink kind=\{broken\}/)
})

test('the British spelling of the semantic colour address redirects', () => {
  const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8')
  assert.match(app, /path="\/create\/semantic-colour" element=\{<LegacyRedirect to="\/create\/semantic-color" \/>\}/)
})
