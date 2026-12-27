// The Gradient tool's way into the library: under the presets, an All gradients
// chip and one chip a mood lead to the gradient library. It is the only way in.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { LIBRARY_GRADIENT_ROWS } from '../../src/data/gradientLibrary.js'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8').replace(/\r\n/g, '\n')

test('the presets carry one link to the whole gradient library', () => {
  const src = read('src/components/tool/GradientPresetPanel.jsx')
  assert.match(src, /Browse by mood/)
  assert.equal([...src.matchAll(/to="\/discover\/gradients"/g)].length, 1)
  assert.match(src, /<Link [^>]*to="\/discover\/gradients" aria-label="Browse all gradients">All gradients<\/Link>/)
  assert.doesNotMatch(read('src/pages/GradientGenerator.jsx'), /to="\/discover\/gradients"/)
})

test('each taste chip is a link to the library filtered by its own, distinct mood', () => {
  const src = read('src/pages/GradientGenerator.jsx')
  assert.match(read('src/components/tool/GradientPresetPanel.jsx'), /to=\{`\/discover\/gradients\?mood=\$\{mood\}`\}/)
  const list = src.match(/const EXPLORE_MOODS = \[([^\]]*)\]/)
  assert.ok(list, 'EXPLORE_MOODS is a list of mood names')
  const moods = [...list[1].matchAll(/'(\w+)'/g)].map((m) => m[1])
  assert.equal(moods.length, 6)
  assert.equal(new Set(moods).size, 6, 'six different moods')
  for (const mood of moods) {
    assert.ok(LIBRARY_GRADIENT_ROWS.some((g) => Array.isArray(g.stops) && g.tags.includes(mood)), `a full row carries ${mood}`)
  }
})

test('a chip is painted from the rows the tier can open, never from a named row', () => {
  const src = read('src/pages/GradientGenerator.jsx')
  assert.match(src, /openGradientRows\(LIBRARY_GRADIENT_ROWS, /)
  const list = src.match(/const EXPLORE_MOODS = \[[^\]]*\]/)[0]
  for (const g of LIBRARY_GRADIENT_ROWS) assert.ok(!list.includes(g.id), `EXPLORE_MOODS does not name ${g.id}`)
})

test('the library reads the mood from ?mood= and ignores an unknown one', () => {
  const gallery = read('src/pages/GradientGallery.jsx')
  assert.match(gallery, /searchParams\.get\('mood'\)/)
  // Source text only: it proves the unknown-mood fallback is still written, not
  // that it runs. Spec 152 ("?mood=dark ...") drives the real filter.
  assert.match(gallery, /GRADIENT_TAGS\.includes\(urlMood\) \? urlMood : 'all'/)
})

test('phones and computers show the same presets, with the moods this viewer can open', () => {
  const src = read('src/pages/GradientGenerator.jsx')
  const uses = [...src.matchAll(/<GradientPresetPanel [^\n]*/g)].map((m) => m[0])
  assert.equal(uses.length, 2)
  for (const use of uses) {
    assert.match(use, /mine=\{palettePresets\} starters=\{PRESETS\}/)
    assert.match(use, /moods=\{exploreTaste\.map\(\(g\) => g\.mood\)\}/)
  }
})

test('the panel copy keeps to the surface vocabulary', () => {
  const panel = read('src/components/tool/GradientPresetPanel.jsx')
  assert.match(panel, /<h2>Presets<\/h2>/)
  assert.doesNotMatch(panel, /workspace/i)
})
