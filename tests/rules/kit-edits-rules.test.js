// users/{uid}/projects/{projectId}/kitEdits/{kitId}: a project's edits to one guideline kit.
//
//   npm run test:rules
//
// Seen to fail:
//   OWNER.    MUTATION: change `allow read: if isOwner()` in the kitEdits match to `if request.auth != null`; a stranger reads.
//   FIELDS.   MUTATION: drop `d.keys().hasOnly([...])`; the extra-field write succeeds.
//   VERSION.  MUTATION: drop `d.v == 1` or `d.kit == kitId`.
//   REV.      MUTATION: in `allow update` replace `resource.data.rev + 1` with `resource.data.rev + 5`; the stale and skipped writes pass.
//   CLOCK.    MUTATION: drop `d.updatedAt == request.time`; a made-up time passes.
//   SIZE.     MUTATION: drop the `size() <= 400` or `<= 200` bounds.
//   KITS.     MUTATION: drop the `kitId in [...]` line from kitEditsShapeOk(); a record for an unknown kit id is written.
import test, { after, before, beforeEach } from 'node:test'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'

const RULES_PATH = fileURLToPath(new URL('../../firestore.rules', import.meta.url))
const ALICE = 'alice-uid', BOB = 'bob-uid'
let testEnv

before(async () => {
  testEnv = await initializeTestEnvironment({ projectId: 'demo-uil4b-kit-edits', firestore: { rules: await readFile(RULES_PATH, 'utf8') } })
})
after(async () => { await testEnv?.cleanup() })
beforeEach(async () => { await testEnv.clearFirestore() })

const ref = (uid, kit = '45-uil4b', ctx) => doc((ctx || testEnv.authenticatedContext(uid)).firestore(), `users/${ALICE}/projects/p1/kitEdits/${kit}`)
const record = (over = {}) => ({ v: 1, kit: '45-uil4b', rev: 1, updatedAt: serverTimestamp(), text: { 'cover.title': 'Hello' }, pages: { order: ['cover'], off: [] }, assets: { logo: {}, images: {} }, ...over })

test('the owner creates a record at rev 1 and reads it back', async () => {
  await assertSucceeds(setDoc(ref(ALICE), record()))
  await assertSucceeds(getDoc(ref(ALICE)))
})

test('nobody else reads or writes it, signed in or not', async () => {
  await assertSucceeds(setDoc(ref(ALICE), record()))
  await assertFails(getDoc(ref(BOB)))
  await assertFails(setDoc(ref(BOB), record({ rev: 2 })))
  await assertFails(getDoc(ref(null, '45-uil4b', testEnv.unauthenticatedContext())))
  await assertFails(setDoc(ref(null, '45-uil4b', testEnv.unauthenticatedContext()), record()))
})

test('only the fields of the schema, with v 1 and kit equal to the document id', async () => {
  await assertFails(setDoc(ref(ALICE), record({ extra: 1 })))
  const { text, ...noText } = record()
  await assertFails(setDoc(ref(ALICE), noText))
  await assertFails(setDoc(ref(ALICE), record({ v: 2 })))
  await assertFails(setDoc(ref(ALICE), record({ kit: '38-foundry' })))
  await assertFails(setDoc(ref(ALICE), record({ text: 'x' })))
  await assertFails(setDoc(ref(ALICE), record({ pages: { order: [], off: [], extra: [] } })))
  await assertSucceeds(setDoc(ref(ALICE), record({ layout: {} })))
})

test('rev is 1 on create and one more on every update', async () => {
  await assertFails(setDoc(ref(ALICE), record({ rev: 2 })))
  await assertSucceeds(setDoc(ref(ALICE), record()))
  await assertFails(setDoc(ref(ALICE), record({ rev: 1 })))
  await assertFails(setDoc(ref(ALICE), record({ rev: 3 })))
  await assertSucceeds(setDoc(ref(ALICE), record({ rev: 2 })))
  await assertFails(setDoc(ref(ALICE), record({ rev: 2 })))
})

test('updatedAt is the server clock', async () => {
  await assertFails(setDoc(ref(ALICE), record({ updatedAt: '2026-12-18T04:12:00Z' })))
  await assertFails(setDoc(ref(ALICE), record({ updatedAt: new Date() })))
})

test('a record is bounded: 400 text slots, 200 page ids a list', async () => {
  const slots = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`s.${i}`, 'x']))
  await assertSucceeds(setDoc(ref(ALICE), record({ text: slots(400) })))
  await assertFails(setDoc(ref(ALICE), record({ rev: 2, text: slots(401) })))
  const ids = (n) => Array.from({ length: n }, (_, i) => `p${i}`)
  await assertSucceeds(setDoc(ref(ALICE), record({ rev: 2, pages: { order: ids(200), off: [] } })))
  await assertFails(setDoc(ref(ALICE), record({ rev: 3, pages: { order: ids(201), off: [] } })))
  await assertFails(setDoc(ref(ALICE), record({ rev: 3, pages: { order: [], off: ids(201) } })))
})

test('the kit id is one of the four kits', async () => {
  for (const kit of ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']) await assertSucceeds(setDoc(ref(ALICE, kit), record({ kit })))
  for (const kit of ['99-other', '45-uil4b-x', '']) await assertFails(setDoc(ref(ALICE, kit || 'x'), record({ kit: kit || 'x' })))
})
