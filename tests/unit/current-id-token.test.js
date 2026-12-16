import test from 'node:test'
import assert from 'node:assert/strict'
import { currentIdToken } from '../../src/utils/authRestore.js'

// A fake auth whose saved session comes back only after the SDK has loaded,
// the way Firebase restores it from IndexedDB.
function fakeAuth(savedUser) {
  let restore
  const ready = new Promise((resolve) => { restore = resolve })
  const auth = {
    currentUser: null,
    authStateReady: () => ready,
  }
  setTimeout(() => { auth.currentUser = savedUser; restore() }, 5)
  return auth
}

test('a signed-in browser gets its token even when it asks before the session is restored', async () => {
  const auth = fakeAuth({ getIdToken: async () => 'token-123' })
  assert.equal(auth.currentUser, null, 'the SDK has loaded but the session is not back yet')
  assert.equal(await currentIdToken(async () => ({ auth })), 'token-123')
})

test('a signed-out browser gets null once the restore settles', async () => {
  const auth = fakeAuth(null)
  assert.equal(await currentIdToken(async () => ({ auth })), null)
})
