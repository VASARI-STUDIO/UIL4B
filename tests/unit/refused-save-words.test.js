// What a person reads when the browser refuses to store a change.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { syncFailureMessage } from '../../src/utils/projectSync.js'

test('a refused sync does not suggest signing out while only this tab holds the changes', () => {
  const held = syncFailureMessage('permission-denied', null, { held: true })
  assert.doesNotMatch(held, /signing out/i)
  assert.match(held, /Keep this tab open/)
  assert.match(syncFailureMessage('permission-denied', null), /Signing out and back in/)
})
