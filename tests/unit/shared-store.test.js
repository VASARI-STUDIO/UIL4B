// The saved projects are shared by every open tab: a change in one must keep
// what another has written.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sharedStore } from '../../src/utils/sharedStore.js'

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

test('a refused write stays in this tab until another writer replaces the copy', () => {
  const [a, , storage] = twoTabs()
  storage.full = true
  a.update('me', add('one'))
  a.update('me', add('two'))
  assert.deepEqual(ids(a), ['one', 'two'])
  a.forget()
  assert.deepEqual(ids(a), [])
})
