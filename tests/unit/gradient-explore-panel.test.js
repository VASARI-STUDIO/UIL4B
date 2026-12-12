// The gradient library's ?mood= link target. The editor page no longer carries a
// mood-chip panel, so only the library side of that link is pinned here.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8').replace(/\r\n/g, '\n')

test('the library reads the mood from ?mood= and ignores an unknown one', () => {
  const gallery = read('src/pages/GradientGallery.jsx')
  assert.match(gallery, /searchParams\.get\('mood'\)/)
  // Source text only: it proves the unknown-mood fallback is still written, not
  // that it runs. Spec 152 ("?mood=dark ...") drives the real filter.
  assert.match(gallery, /GRADIENT_TAGS\.includes\(urlMood\) \? urlMood : 'all'/)
})

test('the editor page has no mood-chip panel and links to the library from its Save menu', () => {
  const page = read('src/pages/GradientUseFirst.jsx') + read('src/components/gradient/Panel.jsx')
  assert.doesNotMatch(page, /EXPLORE_MOODS|Explore the library|\?mood=/)
  assert.match(read('src/components/gradient/SaveShare.jsx'), /to: '\/discover\/gradients'/)
})
