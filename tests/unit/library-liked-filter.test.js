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
  const { flipLike, loadLikes, likedOnly } = await import('../../src/utils/likes.js')
  const data = new Map()
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
  flipLike('k', 'a', storage)
  flipLike('k', 'b', storage)
  flipLike('k', 'a', storage)
  const likes = loadLikes('k', storage)
  assert.deepEqual([...likes], ['b'])
  const match = likedOnly(likes, () => null)
  assert.equal(match({ id: 'a' }), false)
  // A liked row that cannot say whether it matches stays unknown.
  assert.equal(match({ id: 'b' }), null)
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
