// The saved-project document against firestore.rules as it is in the repository.
//
//   npm run test:rules
import test, { after, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, runTransaction } from 'firebase/firestore'

let testEnv
before(async () => {
  testEnv = await initializeTestEnvironment({
    // Its own project id: files run side by side and load their rules per project.
    projectId: 'demo-uil4b-save-parts',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})
after(async () => { await testEnv?.cleanup() })
beforeEach(async () => { await testEnv.clearFirestore() })

const dbFor = (uid) => testEnv.authenticatedContext(uid).firestore()
const AT = '2026-09-01T00:00:00.000Z'
const record = (pad = 0) => ({
  project: {
    id: 'p1', name: 'Autumn Rebrand', archived: false, icon: 'moon', savedColors: [{ hex: '#112233' }],
    design: { brandLogo: 'A'.repeat(pad) },
    createdAt: AT, updatedAt: AT, nameAt: AT, archivedAt: AT, designAt: AT, iconAt: AT, colorsAt: AT,
  },
  updatedAt: AT, deletedAt: null, _updatedAt: 1,
})

test('a project with a time for each part can be written, plainly and in a transaction', async () => {
  const db = dbFor('alice')
  const ref = doc(db, 'users', 'alice', 'projects', 'p1')
  await assertSucceeds(setDoc(ref, record()))
  await assertSucceeds(runTransaction(db, async (tx) => { await tx.get(ref); tx.set(ref, record()) }))
  assert.equal((await getDoc(ref)).data().project.designAt, AT)
})

test('the largest project the app sends still fits with them', async () => {
  const ref = doc(dbFor('alice'), 'users', 'alice', 'projects', 'p1')
  await assertSucceeds(setDoc(ref, record(900 * 1024 - 600)))
})

test('another account can neither read nor write it', async () => {
  await setDoc(doc(dbFor('alice'), 'users', 'alice', 'projects', 'p1'), record())
  const theirs = doc(dbFor('bob'), 'users', 'alice', 'projects', 'p1')
  await assertFails(getDoc(theirs))
  await assertFails(setDoc(theirs, record()))
})
