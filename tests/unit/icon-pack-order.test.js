import test from 'node:test'
import assert from 'node:assert/strict'
import { browseOrder, concatenatePackLists, monoFirst, orderIconsByPack } from '../../src/utils/iconPackOrder.js'

test('monoFirst puts coloured-pack hits after the single-colour hits and keeps each side in order', () => {
  const icons = ['fx:a', 'm1:a', 'fx:b', 'm2:a', 'm1:b'].map(id => ({ id, pack: id.split(':')[0] }))
  const out = monoFirst(icons, (p) => p === 'fx').map(icon => icon.id)
  assert.deepEqual(out, ['m1:a', 'm2:a', 'm1:b', 'fx:a', 'fx:b'])
  assert.equal(icons.length, 5)
})

test('uneven pack lists stay contiguous in their defined order', () => {
  const lists = [['a:ad', 'a:ae', 'a:af'], ['b:ad'], ['c:ad', 'c:ae']]
  assert.deepEqual(concatenatePackLists(lists), ['a:ad', 'a:ae', 'a:af', 'b:ad', 'c:ad', 'c:ae'])
  assert.deepEqual(lists[0], ['a:ad', 'a:ae', 'a:af'])
})

test('search groups packs while retaining relevance within each pack', () => {
  const icons = ['c:us', 'a:us', 'b:gb', 'a:gb', 'c:gb'].map(id => ({ id, pack: id.split(':')[0] }))
  const original = [...icons]
  assert.deepEqual(orderIconsByPack(icons, ['a', 'b', 'c']).map(icon => icon.id),
    ['a:us', 'a:gb', 'b:gb', 'c:us', 'c:gb'])
  assert.deepEqual(icons, original)
})

test('a per-pack allowance retains every pack when the first pack exceeds the total allowance', () => {
  const lists = [Array.from({ length: 100 }, (_, i) => `a:${i}`), ['b:ad'], ['c:ad', 'c:ae']]
  const totalCap = 6
  const icons = concatenatePackLists(lists, Math.floor(totalCap / lists.length))
  assert.deepEqual(icons, ['a:0', 'a:1', 'b:ad', 'c:ad', 'c:ae'])
  assert.ok(icons.length <= totalCap)
})

// HOW TO SEE EACH FAIL (src/utils/iconPackOrder.js): return `icons` from browseOrder -> the first;
// drop the source or the sort check -> the second.
const tiles = ['ph:acorn', 'tabler:ad-filled', 'lucide:anchor', 'solar:bag-bold', 'solar:bag-linear', 'tabler:ad'].map((id) => ({ id, pack: id.split(':')[0], name: id.split(':')[1] }))
const EDITABLE = ['lucide:anchor', 'solar:bag-linear', 'tabler:ad']

test('a browse at Best match opens on the icons whose lines can be edited, each side in its own order', () => {
  for (const source of ['all', 'pack', 'group']) {
    assert.deepEqual(browseOrder(tiles, 'recommended', source).map((t) => t.id), [...EDITABLE, 'ph:acorn', 'tabler:ad-filled', 'solar:bag-bold'])
  }
})

test('a search, saved icons and every other sort keep the list they were given', () => {
  for (const source of ['search', 'custom']) assert.equal(browseOrder(tiles, 'recommended', source), tiles)
  for (const sort of ['az', 'za', 'pack']) assert.equal(browseOrder(tiles, sort, 'all'), tiles)
})
