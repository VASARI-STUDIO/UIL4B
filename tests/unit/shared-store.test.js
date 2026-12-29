// The saved projects are shared by every open tab: a change in one must keep
// what another has written.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sharedStore, deleteWithTombstone, changeExisting } from '../../src/utils/sharedStore.js'

const memory = () => {
  const held = new Map()
  return {
    full: false,
    getItem: (k) => (held.has(k) ? held.get(k) : null),
    setItem(k, v) {
      if (this.full) throw new Error('QuotaExceededError')
      held.set(k, v)
    },
    removeItem: (k) => held.delete(k),
  }
}
const twoTabs = () => {
  const storage = memory()
  return [sharedStore('p', () => storage), sharedStore('p', () => storage), storage]
}
const add = (id) => (list = []) => [...list, { id }]
const ids = (store) => (store.read().me || []).map((p) => p.id)

test('a save in the second tab keeps the one saved in the first', () => {
  const [a, b] = twoTabs()
  b.read()
  a.update('me', add('one'))
  b.update('me', add('two'))
  assert.deepEqual(ids(a), ['one', 'two'])
})

test('a project deleted in one tab is not written back by another', () => {
  const [a, b] = twoTabs()
  a.update('me', add('one'))
  b.read()
  a.update('me', (list) => list.filter((p) => p.id !== 'one'))
  b.update('me', add('two'))
  assert.deepEqual(ids(b), ['two'])
})

test('another account’s entry is left as it was', () => {
  const [a, b] = twoTabs()
  a.update('other', add('theirs'))
  b.update('me', add('mine'))
  assert.deepEqual(a.read().other, [{ id: 'theirs' }])
})

test('a refused write survives another tab’s save, and is written at the next one', () => {
  const [a, b, storage] = twoTabs()
  a.update('me', add('kept'))
  a.update('me', add('old'))
  storage.full = true
  a.update('me', add('mine'))
  a.update('me', (list) => list.map((p) => (p.id === 'kept' ? { ...p, name: 'Renamed' } : p)))
  a.update('me', (list) => list.filter((p) => p.id !== 'old'))
  storage.full = false
  b.update('me', add('theirs'))
  assert.deepEqual(ids(a), ['kept', 'theirs', 'mine'])
  assert.equal(a.read().me[0].name, 'Renamed')
  a.flush()
  assert.deepEqual(ids(b), ['kept', 'theirs', 'mine'])
})

test('a held edit does not bring back a project another tab deleted', () => {
  const [a, b, storage] = twoTabs()
  a.update('me', add('one'))
  storage.full = true
  a.update('me', (list) => list.map((p) => ({ ...p, name: 'Renamed' })))
  storage.full = false
  b.update('me', () => [])
  assert.deepEqual(ids(a), [])
})

test('a refused write that may not be held changes nothing', () => {
  const [a, , storage] = twoTabs()
  storage.full = true
  assert.equal(a.update('me', add('one'), { keepRefused: false }), null)
  assert.deepEqual(ids(a), [])
})

test('a delete is noted before the project leaves the list', () => {
  const storage = memory()
  const written = []
  const setItem = storage.setItem.bind(storage)
  storage.setItem = (k, v) => { written.push(k); setItem(k, v) }
  const list = sharedStore('list', () => storage)
  const notes = sharedStore('notes', () => storage)
  list.update('me', add('one'))
  written.length = 0
  deleteWithTombstone(list, notes, 'me', 'one', (mine) => ({ ...mine, one: 'now' }))
  assert.deepEqual(written, ['notes', 'list'])
  assert.deepEqual(ids(list), [])
})

test('updating a project another tab deleted is a failure', () => {
  const [a, b] = twoTabs()
  a.update('me', add('one'))
  b.update('me', () => [])
  assert.equal(changeExisting(a, 'me', 'one', (p) => ({ ...p, name: 'x' })), null)
  assert.deepEqual(ids(a), [])
})

// Changes storage refused are laid over newer copies by the rules two devices are merged by.
const at = (day) => `2026-09-0${day}T00:00:00.000Z`
/** Tab `a` holds `change` (refused); tab `b` then makes `other`. */
const clash = (start, change, other) => {
  const [a, b, storage] = twoTabs()
  a.update('me', () => start)
  storage.full = true
  a.update('me', change)
  storage.full = false
  b.update('me', other)
  return a.read().me
}
const edit = (patch) => (list) => list.map((p) => ({ ...p, ...patch }))
const one = { id: 'one', name: 'One', updatedAt: at(1) }

test('held saved colours are combined with the other tab’s, by hex', () => {
  const [p] = clash([one],
    edit({ savedColors: [{ hex: '#aa0000' }], colorsAt: at(2) }),
    edit({ savedColors: [{ hex: '#AA0000' }, { hex: '#00BB00' }], colorsAt: at(3) }))
  assert.deepEqual(p.savedColors.map((c) => c.hex.toUpperCase()), ['#AA0000', '#00BB00'])
  assert.equal(p.colorsAt, at(3))
})

test('a held icon does not replace one chosen later, and a later one survives a newer edit', () => {
  const [older] = clash([one], edit({ icon: 'mine', iconAt: at(2) }), edit({ icon: 'theirs', iconAt: at(3) }))
  assert.equal(older.icon, 'theirs')
  const [newer] = clash([one], edit({ icon: 'mine', iconAt: at(4) }), edit({ name: 'Edited', updatedAt: at(3) }))
  assert.deepEqual([newer.icon, newer.name], ['mine', 'Edited'])
})

test('a cover picked in one tab and an edit made in another are both kept', () => {
  const [picked] = clash([one], edit({ cover: 'fields', coverAt: at(2) }), edit({ name: 'Edited', updatedAt: at(3) }))
  assert.deepEqual([picked.name, picked.cover, picked.coverAt], ['Edited', 'fields', at(2)])
  const [later] = clash([one], edit({ cover: 'fields', coverAt: at(2) }), edit({ cover: 'letter', coverAt: at(3) }))
  assert.equal(later.cover, 'letter')
})

test('a held new project does not replace a newer copy of itself', () => {
  const held = { id: 'two', name: 'Mine', updatedAt: at(2) }
  const list = clash([], () => [held], () => [{ ...held, name: 'Newer', updatedAt: at(3) }])
  assert.deepEqual(list.map((p) => p.name), ['Newer'])
})

test('a held record with a newer delete noted against it is dropped', () => {
  const storage = memory()
  const notes = sharedStore('notes', () => storage)
  const list = sharedStore('list', () => storage, { tombstones: (account) => notes.read()[account] })
  storage.full = true
  list.update('me', () => [{ id: 'gone', updatedAt: at(1) }, { id: 'edited', updatedAt: at(5) }])
  storage.full = false
  notes.update('me', () => ({ gone: at(3), edited: at(3) }))
  assert.deepEqual(list.read().me.map((p) => p.id), ['edited'])
})
