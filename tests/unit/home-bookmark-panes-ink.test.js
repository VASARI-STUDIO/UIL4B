// The bookmarks window's sample cards sit on a panel that follows the page theme, so their words
// must too. A fixed pale ink read in dark and vanished in light.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../../src/components/home/BookmarkPanes.jsx', import.meta.url), 'utf8')

test('no words in the bookmarks window are set in a fixed pale ink', () => {
  assert.doesNotMatch(src, /\bcolor: '#EFEEEA'/i)
  assert.doesNotMatch(src, /rgba\(\s*239\s*,\s*238\s*,\s*234/)
  assert.match(src, /rgba\(var\(--hm-ink-rgb\)/)
})
