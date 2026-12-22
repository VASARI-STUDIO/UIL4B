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
