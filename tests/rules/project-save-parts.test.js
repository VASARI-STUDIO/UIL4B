// The saved-project document against firestore.rules as it is in the repository.
//
//   npm run test:rules
import test, { after, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, collection, getDoc, getDocs, setDoc, runTransaction } from 'firebase/firestore'
import * as sync from '../../src/utils/projectSync.js'
import { twoDevices, beforeCovers, T, base, CHANGES } from '../fixtures/project-devices.js'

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

// The two-device scenarios, through the real sync code and real transactions.
const fsFor = (uid) => ({ db: dbFor(uid), doc, collection, getDoc, getDocs, setDoc, runTransaction })

for (const [what, change] of Object.entries(CHANGES)) {
  test(`${what} in an out-of-date tab keeps the newer design, and never brings back a deleted project`, async () => {
    const { a, b, account } = await twoDevices(fsFor('alice'), sync, undefined, 'alice')
    a.edit('NEW', T(2)); await a.push()
    change.make(b, T(3))
    assert.equal((await b.push()).ok, true)
    const saved = (await account()).list[0]
    assert.equal(saved.design.v, 'NEW')
    change.check(saved)
    assert.equal(b.list[0].design.v, 'NEW')

    a.remove(T(4)); await a.push()
    change.make(b, T(5)); await b.push()
    assert.deepEqual((await account()).list, [])
    assert.equal(b.removed.length, 1)
  })
}

test('two devices saving different parts at the same moment keep both', async () => {
  const { a, b, account } = await twoDevices(fsFor('alice'), sync, undefined, 'alice')
  a.edit('NEW', T(2))
  CHANGES.rename.make(b, T(3)); CHANGES.icon.make(b, T(3)); CHANGES.colour.make(b, T(3))
  const sent = await Promise.all([a.push(), b.push()])
  assert.deepEqual(sent.map((r) => r.ok), [true, true])
  const saved = (await account()).list[0]
  assert.equal(saved.design.v, 'NEW')
  for (const part of ['rename', 'icon', 'colour']) CHANGES[part].check(saved)
})

test('a save adds to the account’s delete notes and never clears them', async () => {
  const { a, b, account } = await twoDevices(fsFor('alice'), sync, [base(), { ...base(), id: 'q' }], 'alice')
  a.notes = { q: T(2) }; a.list = a.list.filter((p) => p.id === 'p'); await a.push()
  CHANGES.rename.make(b, T(3)); await b.push()
  const notes = (await getDoc(doc(dbFor('alice'), 'users', 'alice', 'sync', 'projects'))).data().deleted
  assert.deepEqual(notes, { q: T(2) })
  assert.deepEqual((await account()).list.map((p) => p.id), ['p'])
})

test('a save sent after the account has changed writes nothing anywhere', async () => {
  const { b } = await twoDevices(fsFor('alice'), sync, undefined, 'alice')
  CHANGES.rename.make(b, T(3))
  const result = await sync.writeRemoteProjects(fsFor('bob'), 'alice', { list: b.list, stored: b.stored })
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'permission-denied')
  assert.equal((await getDoc(doc(dbFor('alice'), 'users', 'alice', 'projects', 'p'))).data().project.name, 'A')
  assert.equal((await getDocs(collection(dbFor('bob'), 'users', 'bob', 'projects'))).size, 0)
})

/* Covers, between two devices: the choice is its own part, like the icon. */
const older = beforeCovers(readFileSync('src/utils/projectSync.js', 'utf8'))
const COVER = (d, cover, at) => d.change({ cover, coverAt: at })

for (const first of ['a', 'b']) {
  test(`two devices that each pick a cover settle on the later pick, ${first} saving first`, async () => {
    const { a, b, account } = await twoDevices(fsFor('alice'), sync, undefined, 'alice')
    COVER(a, 'letter', T(2)); COVER(b, 'fields', T(3))
    for (const d of first === 'a' ? [a, b] : [b, a]) await d.push()
    await a.pull(); await b.pull()
    assert.deepEqual([a.list[0].cover, b.list[0].cover, (await account()).list[0].cover], ['fields', 'fields', 'fields'])
  })
}

// An older app knows nothing of covers, so its copy has none and what it saves has none. Its work must
// stand, and the cover must return when the device that chose it next opens: the app reads, then saves.
for (const seen of [true, false]) {
  test(`an app from before covers saves its work, ${seen ? 'after' : 'without'} reading the cover: the work stands and the cover returns`, async () => {
    const { a, b, third, account } = await twoDevices(fsFor('alice'), sync, undefined, 'alice', await older)
    COVER(a, 'fields', T(2)); await a.push()
    if (seen) await b.pull()
    b.edit('NEWER', T(3)); await b.push()
    await a.pull()
    assert.deepEqual([a.list[0].design.v, a.list[0].cover], ['NEWER', 'fields'], 'the device that chose it never stops showing it')
    await a.push()
    await third.pull(); await b.pull()
    for (const copy of [(await account()).list[0], third.list[0]]) assert.deepEqual([copy.design.v, copy.cover], ['NEWER', 'fields'])
    assert.equal(b.list[0].design.v, 'NEWER')
  })
}

test('a cover chosen after that older app changed the design does not undo the design', async () => {
  const { a, b, account } = await twoDevices(fsFor('alice'), sync, undefined, 'alice', await older)
  b.edit('NEWER', T(2)); await b.push()
  COVER(a, 'fields', T(3)); await a.push()
  const saved = (await account()).list[0]
  assert.deepEqual([saved.design.v, saved.cover, a.list[0].design.v], ['NEWER', 'fields', 'NEWER'])
})

test('a cover chosen offline is kept, and reaches the account with the other device’s work when back', async () => {
  const { a, b, account } = await twoDevices(fsFor('alice'), sync, undefined, 'alice')
  a.edit('NEW', T(2)); await a.push()
  // Offline, nothing is sent: the choice sits in this device's own copy, which a reload reads back.
  COVER(b, 'fields', T(3)); b.reload()
  assert.equal(b.list[0].cover, 'fields', 'kept on the device')
  await b.push(); await b.pull(); await a.pull()
  for (const copy of [(await account()).list[0], a.list[0], b.list[0]]) assert.deepEqual([copy.design.v, copy.cover], ['NEW', 'fields'])
})
