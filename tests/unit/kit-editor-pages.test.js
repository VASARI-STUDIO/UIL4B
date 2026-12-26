// The Pages tab's and the strip's arithmetic, and the one path from a drag to the store.
// MUTATIONS (each must fail the test named after it):
//   - pagesModel moveTarget(): count the dragged row's own centre (drop the `i !== from`)     -> "a drag lands where the pointer is"
//   - pagesModel moveTarget(): clamp to 0 instead of 1                                       -> "the cover keeps place one"
//   - pagesModel keyTarget(): drop the `from < 1` guard                                      -> "Alt+Up never moves a page above the cover"
//   - pagesModel fullIndexFor(): return the index in `fullAll` instead of the list without the page -> "the store index counts pages the rows do not list"
//   - pagesModel centreLeft(): drop the clamp                                                -> "the strip centres the current page and never over-scrolls"
//   - pagesModel zoomShift(): drop the clamp                                                 -> "the phone zoom never shows past the page's edge"
//   - useEditor movePageTo is the only path; store.movePage must be called with fullIndexFor's index  -> "a drag over a book with a left-out page lands in the right place"
import test from 'node:test'
import assert from 'node:assert/strict'
import { centreLeft, fullIndexFor, keyTarget, moveTarget, needsWords, reorder, rowState, zoomShift } from '../../src/utils/kitEdits/pagesModel.js'
import { createKitEditStore } from '../../src/utils/kitEdits/store.js'
import { editedPages } from '../../src/utils/kitEdits/pageCounts.js'

const mids = [20, 70, 120, 170, 220]

test('a drag lands where the pointer is', () => {
  assert.equal(moveTarget(mids, 1, 200), 3)
  assert.equal(moveTarget(mids, 3, 60), 1)
  assert.equal(moveTarget(mids, 2, 120), 2)
})
test('the cover keeps place one', () => {
  assert.equal(moveTarget(mids, 3, -50), 1)
  assert.equal(moveTarget(mids, 1, 999), 4)
})
test('Alt+Up never moves a page above the cover', () => {
  assert.equal(keyTarget(1, -1, 5), 1)
  assert.equal(keyTarget(0, 1, 5), 0)
  assert.equal(keyTarget(4, 1, 5), 4)
  assert.equal(keyTarget(2, 1, 5), 3)
})
test('reorder moves one item', () => {
  assert.deepEqual(reorder(['a', 'b', 'c', 'd'], 3, 1), ['a', 'd', 'b', 'c'])
})
test('the store index counts pages the rows do not list', () => {
  // the kit has cover, about, voice (left out), palette; the rows are cover, about, palette. Palette goes after about.
  const full = ['cover', 'about', 'voice', 'palette']
  assert.equal(fullIndexFor(full, 'palette', 'about'), 2)
  assert.equal(fullIndexFor(full, 'about', 'cover'), 1)
  assert.deepEqual(needsWords(full, ['cover', 'about', 'palette']), ['voice'])
})
test('the strip centres the current page and never over-scrolls', () => {
  assert.equal(centreLeft(500, 112, 600, 2000), 256)
  assert.equal(centreLeft(10, 112, 600, 2000), 0)
  assert.equal(centreLeft(1950, 112, 600, 2000), 1400)
})
test("the phone zoom never shows past the page's edge", () => {
  const mid = zoomShift({ x: 200, y: 100, w: 40, h: 10 }, 358, 201, 2)
  assert.deepEqual(mid, { x: 179 - 220 * 2, y: 100.5 - 105 * 2 })
  assert.deepEqual(zoomShift({ x: 0, y: 0, w: 10, h: 10 }, 358, 201, 2), { x: 0, y: 0 })
  assert.deepEqual(zoomShift({ x: 350, y: 195, w: 8, h: 6 }, 358, 201, 2), { x: -358, y: -201 })
})
test('a row has one state word', () => {
  assert.equal(rowState({ edited: true, moving: 'moving to 3' }), 'moving to 3')
  assert.equal(rowState({ off: true, edited: true }), 'Off')
  assert.equal(rowState({ needs: true }), 'Needs words')
  assert.equal(rowState({}), '')
})

test('a drag over a book with a left-out page lands in the right place', async () => {
  const reg = { kit: '45-uil4b', pages: ['cover', 'about', 'voice', 'palette', 'logo'], slots: {} }
  const store = createKitEditStore({ projectId: 'p1', storage: null, getSlots: () => reg, preload: async () => reg })
  await store.prepare('45-uil4b')
  const rows = ['cover', 'about', 'palette', 'logo'] // voice is left out of the person's book
  const next = reorder(rows, 2, 1) // palette dragged to row 1: cover, palette, about, logo
  const full = editedPages(reg.pages, store.editsFor('45-uil4b')).all
  assert.ok(store.movePage('45-uil4b', 'palette', fullIndexFor(full, 'palette', next[0])))
  const after = editedPages(reg.pages, store.editsFor('45-uil4b')).all.filter((x) => rows.includes(x))
  assert.deepEqual(after, ['cover', 'palette', 'about', 'logo'])
})
