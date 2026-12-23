import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { memoryStore, standInForBlockedStorage } from '../../src/utils/storageStandIn.js'
import { handlePreloadError } from '../../src/utils/lazyRoute.js'

const blocked = () => {
  const win = {}
  for (const name of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(win, name, { configurable: true, get() { throw new Error('Access is denied') } })
  }
  return win
}

test('blocked storage is replaced by a store that works for the visit', () => {
  const win = blocked()
  assert.deepEqual(standInForBlockedStorage(win), ['localStorage', 'sessionStorage'])
  win.localStorage.setItem('a', 1)
  assert.equal(win.localStorage.getItem('a'), '1')
  assert.equal(win.sessionStorage.getItem('a'), null)
  assert.equal(win.localStorage.length, 1)
  assert.equal(win.localStorage.key(0), 'a')
  win.localStorage.removeItem('a')
  assert.equal(win.localStorage.length, 0)
})

test('storage that works is left alone', () => {
  const real = memoryStore()
  const win = { localStorage: real, sessionStorage: real }
  assert.deepEqual(standInForBlockedStorage(win), [])
  assert.equal(win.localStorage, real)
})

test('main.jsx sets it up first, and never reloads on a store that forgets', () => {
  const main = readFileSync(new URL('../../src/main.jsx', import.meta.url), 'utf8')
  assert.match(main.split('\n')[0], /storageStandIn/)
  assert.match(main, /storage = sessionIsTemporary \? null : window\.sessionStorage/)
  let reloads = 0
  handlePreloadError({ preventDefault() {} }, { online: true, storage: null, now: 1e12, reload: () => { reloads += 1 } })
  assert.equal(reloads, 0)
})
