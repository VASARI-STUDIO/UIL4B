// The "Liked" filter on the Palette and Gradient libraries.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('both libraries offer a Liked filter', () => {
  for (const page of ['src/pages/PaletteGallery.jsx', 'src/pages/GradientGallery.jsx']) {
    assert.match(read(page), /\{ id: 'liked', label: 'Liked' \}/, page)
  }
})

test('a like is stored, read back and undone', async () => {
  const { flipLike, loadLikes } = await import('../../src/utils/likes.js')
  const data = new Map()
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
  flipLike('k', 'a', storage)
  flipLike('k', 'b', storage)
  flipLike('k', 'a', storage)
  const likes = loadLikes('k', storage)
  assert.deepEqual([...likes], ['b'])
})

test('the public matchers keep only liked rows, without reading colours', async () => {
  const { palettePublicMatch, gradientPublicMatch } = await import('../../src/utils/galleryCounts.js')
  const ids = new Set(['b'])
  for (const match of [palettePublicMatch({ ids }), gradientPublicMatch({ ids })]) {
    assert.equal(match({ id: 'a' }), false)
    assert.equal(match({ id: 'b' }), true)
  }
})

test('the count line says "liked"', async () => {
  const { filterNoun } = await import('../../src/utils/galleryFilterNoun.js')
  assert.equal(filterNoun('palettes', { collection: 'liked' }, 2), 'liked palettes')
  assert.equal(filterNoun('gradients', { collection: 'liked', type: 'Radial' }, 1), 'liked radial gradient')
})

test('likes are account data, so they follow the person', async () => {
  const { ACCOUNT_KEY_NAMES } = await import('../../src/utils/accountSync.js')
  const { PALETTE_LIKES_KEY, GRADIENT_LIKES_KEY } = await import('../../src/utils/likes.js')
  for (const key of [PALETTE_LIKES_KEY, GRADIENT_LIKES_KEY]) assert.ok(ACCOUNT_KEY_NAMES.includes(key))
})

test('an open preview holds the liked list still in both libraries', () => {
  for (const [page, grid] of [['PaletteGallery', 'PaletteGalleryGrid'], ['GradientGallery', 'GradientGalleryGrid']]) {
    const src = read(`src/pages/${page}.jsx`)
    assert.match(src, /\[likes, holdLikes\] = useHeldLikes\(/, page)
    const uses = src.match(new RegExp(`<${grid}\\b[^>]*>`, 'g'))
    assert.ok(uses.every((use) => use.includes('onPreview={holdLikes}')), page)
    const tile = read(`src/components/discover/${grid}.jsx`)
    assert.match(tile, /onPreview\?\.\(true\)\s+return \(\) => onPreview\?\.\(false\)/, grid)
  }
})
