import test from 'node:test'
import assert from 'node:assert/strict'
import { TYPE_WORKING_DEFAULTS as D, readTypeWorking, writeTypeWorking } from '../../src/utils/typeWorking.js'
import { DRAFT_KEYS } from '../../src/utils/keptValues.js'

const store = new Map()
globalThis.window = { sessionStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) } }
const LISTS = { ratioIds: ['1.2', '1.25', 'custom'], roundings: ['none', 'px'] }
const mine = { ...D, mobileBase: 17, mobileRatioId: '1.25', up: 6, fluid: false, rounding: 'px' }

test('settings come back for the same project, and never for another', () => {
  writeTypeWorking('p1', mine)
  assert.deepEqual(readTypeWorking('p1', LISTS), mine)
  assert.deepEqual(readTypeWorking('p2', LISTS), D)
  assert.deepEqual(readTypeWorking('', LISTS), D)
})

test('with everything at its default nothing is kept', () => {
  writeTypeWorking('', mine)
  writeTypeWorking('', D)
  assert.equal(store.has(DRAFT_KEYS.typeScale), false)
})

test('a value the page cannot use falls back on its own', () => {
  store.set(DRAFT_KEYS.typeScale, JSON.stringify({ project: '', ...mine, mobileBase: 900, mobileRatioId: 'gone', up: 2.5, rounding: 'gone' }))
  assert.deepEqual(readTypeWorking('', LISTS), { ...D, fluid: false })
  for (const broken of ['5', '"x"', 'true', '[]']) {
    store.set(DRAFT_KEYS.typeScale, broken)
    assert.deepEqual(readTypeWorking('', LISTS), D)
  }
  store.set(DRAFT_KEYS.typeScale, 'not json')
  assert.deepEqual(readTypeWorking('', LISTS), D)
})
