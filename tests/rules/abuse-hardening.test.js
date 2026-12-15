// Emulator tests for the abuse-hardening rules, run against the real
// firestore.rules and storage.rules:
//
//   npm run test:rules
//
//   1. analytics-daily: a signed-in client may only write today's counters
//      (UTC date, a day either side), only grow them, and add at most 1000 to
//      the two totals in one write. Past days are admin-only.
//   2. community-submissions: the `uid_` id prefix is reserved for the account
//      it names.
//   3. community-media: no SVG (or any other script-carrying type).
//
// Every refusal sits beside an allowed write that differs by the one thing
// under test, so a rules file that refuses everything cannot turn this green.
import test, { after, before, beforeEach } from 'node:test'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, getDoc, deleteField } from 'firebase/firestore'
import { ref, uploadBytes } from 'firebase/storage'

const FIRESTORE_RULES = fileURLToPath(new URL('../../firestore.rules', import.meta.url))
const STORAGE_RULES = fileURLToPath(new URL('../../storage.rules', import.meta.url))
const ALICE = 'alice-uid'
const BOB = 'bob-uid'

let fsEnv
let stEnv

before(async () => {
  fsEnv = await initializeTestEnvironment({
    projectId: 'demo-uil4b-abuse',
    firestore: { rules: await readFile(FIRESTORE_RULES, 'utf8') },
  })
  stEnv = await initializeTestEnvironment({
    projectId: 'demo-uil4b-abuse-storage',
    storage: { rules: await readFile(STORAGE_RULES, 'utf8') },
  })
})
after(async () => { await fsEnv?.cleanup(); await stEnv?.cleanup() })
beforeEach(async () => { await fsEnv.clearFirestore(); await stEnv.clearStorage() })

const aliceDb = () => fsEnv.authenticatedContext(ALICE).firestore()
const adminDb = () => fsEnv.authenticatedContext('admin-uid', { admin: true }).firestore()
const anonDb = () => fsEnv.unauthenticatedContext().firestore()
async function seed(path, data) {
  await fsEnv.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), ...path), data) })
}

// ── 1 · analytics-daily ─────────────────────────────────────────────────────
const dayOffset = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
const TODAY = dayOffset(0)
const dayDoc = (db, id) => doc(db, 'analytics-daily', id)

test('analytics: today, yesterday and tomorrow (a visitor in another time zone) can be written', async () => {
  for (const id of [dayOffset(-1), TODAY, dayOffset(1)]) {
    await assertSucceeds(setDoc(dayDoc(aliceDb(), id), { day: id, views: 1, view__home: 1 }, { merge: true }))
  }
})

test('analytics: a past day cannot be created or overwritten by a signed-in client, and an admin can still', async () => {
  const old = dayOffset(-30)
  await assertFails(setDoc(dayDoc(aliceDb(), old), { day: old, views: 1 }))
  await assertFails(setDoc(dayDoc(aliceDb(), dayOffset(-3)), { day: dayOffset(-3), views: 1 }, { merge: true }))
  await assertFails(setDoc(dayDoc(aliceDb(), dayOffset(30)), { day: dayOffset(30), views: 1 }))
  await seed(['analytics-daily', old], { day: old, views: 7, view__home: 3 })
  // Even a harmless-looking increment on a past day is refused.
  await assertFails(setDoc(dayDoc(aliceDb(), old), { day: old, views: 8 }, { merge: true }))
  await assertSucceeds(setDoc(dayDoc(adminDb(), old), { day: old, views: 0, view__home: deleteField() }, { merge: true }))
})

test('analytics: the two totals cannot jump by more than 1000 in one write', async () => {
  await assertFails(setDoc(dayDoc(aliceDb(), TODAY), { day: TODAY, views: 1000000 }))
  await assertFails(setDoc(dayDoc(aliceDb(), TODAY), { day: TODAY, 'icon-copies': 5000 }))
  await assertFails(setDoc(dayDoc(aliceDb(), TODAY), { day: TODAY, views: 'lots' }))
  await assertSucceeds(setDoc(dayDoc(aliceDb(), TODAY), { day: TODAY, views: 1000 }))
  // From a stored 1000: +1000 is the most one write can add.
  await assertFails(setDoc(dayDoc(aliceDb(), TODAY), { day: TODAY, views: 2001 }, { merge: true }))
  await assertSucceeds(setDoc(dayDoc(aliceDb(), TODAY), { day: TODAY, views: 2000 }, { merge: true }))
})

test('analytics: today\'s counters still cannot be lowered or removed by a non-admin', async () => {
  await seed(['analytics-daily', TODAY], { day: TODAY, views: 5, view__home: 4 })
  await assertFails(setDoc(dayDoc(aliceDb(), TODAY), { day: TODAY, views: 0 }, { merge: true }))
  await assertFails(setDoc(dayDoc(aliceDb(), TODAY), { day: TODAY, view__home: deleteField() }, { merge: true }))
  await assertSucceeds(setDoc(dayDoc(aliceDb(), TODAY), { day: TODAY, views: 6, view__home: 5 }, { merge: true }))
  await assertFails(setDoc(dayDoc(anonDb(), TODAY), { day: TODAY, views: 7 }, { merge: true }))
})

test('analytics: reading is still admin-only', async () => {
  await seed(['analytics-daily', TODAY], { day: TODAY, views: 5 })
  await assertSucceeds(getDoc(dayDoc(adminDb(), TODAY)))
  await assertFails(getDoc(dayDoc(aliceDb(), TODAY)))
})

// ── 2 · community-submissions uid_ prefix ───────────────────────────────────
const record = (uid) => ({
  kind: 'palette', name: 'Night', authorUid: uid, authorName: 'X', status: 'pending',
  payload: { colors: ['#0F172A', '#38BDF8'] }, createdAt: '2026-09-01T00:00:00.000Z',
})
const sub = (db, id) => doc(db, 'community-submissions', id)

test('submissions: a `uid_` id is only writable by the account it names', async () => {
  await assertFails(setDoc(sub(aliceDb(), `uid_${BOB}`), record(ALICE)))
  await assertFails(setDoc(sub(aliceDb(), 'uid_anything'), record(ALICE)))
  await assertSucceeds(setDoc(sub(aliceDb(), `uid_${ALICE}`), record(ALICE)))
  // An ordinary id is untouched.
  await assertSucceeds(setDoc(sub(aliceDb(), 'Zk3abc'), record(ALICE)))
  await assertSucceeds(setDoc(sub(aliceDb(), 'my_uid_note'), record(ALICE)))
})

// ── 3 · community-media: no SVG ─────────────────────────────────────────────
const BYTES = new Uint8Array([60, 115, 118, 103, 62])
const put = (name, contentType, uid = ALICE) =>
  uploadBytes(ref(stEnv.authenticatedContext(uid).storage(), `community-media/${uid}/${name}`), BYTES, { contentType })

test('storage: SVG is refused where the same bytes as a raster image are accepted', async () => {
  await assertFails(put('a.svg', 'image/svg+xml'))
  await assertFails(put('c.html', 'text/html'))
  for (const type of ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']) {
    await assertSucceeds(put(`ok-${type.replace('/', '-')}`, type))
  }
})

test('storage: only mp4 and webm video is accepted, so QuickTime is refused', async () => {
  await assertFails(put('q.mov', 'video/quicktime'))
  await assertFails(put('x.avi', 'video/x-msvideo'))
  await assertSucceeds(put('ok.mp4', 'video/mp4'))
})
