import test from 'node:test'
import assert from 'node:assert/strict'
import { rememberExport, takeExportReturn } from '../../src/utils/exportReturn.js'

const store = new Map()
globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }

test('Back to the page Export was open on gives the kit once', () => {
  rememberExport('/create/palette', '38-foundry', 1000)
  assert.equal(takeExportReturn('/create/palette', false, 2000), '', 'a plain visit does not open it')
  assert.equal(takeExportReturn('/create/type', true, 2000), '', 'another page does not open it')
  assert.equal(takeExportReturn('/create/palette', true, 2000), '38-foundry')
  assert.equal(takeExportReturn('/create/palette', true, 2000), '')
})

test('after half an hour, and with storage broken, Back just shows the page', () => {
  rememberExport('/create/palette', '38-foundry', 0)
  assert.equal(takeExportReturn('/create/palette', true, 31 * 60_000), '')
  store.set('uil4b.exportReturn', '{')
  assert.equal(takeExportReturn('/create/palette', true, 0), '')
})
