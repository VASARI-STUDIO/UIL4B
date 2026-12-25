// TWO DEVICES, ONE PROJECT: a save changes only the part the person changed.
//
// Each device is its own list and its own record of what the account held, as two open tabs are. The
// account is a Map behind the few Firestore methods the sync code calls; the same scenarios run on the
// real emulator in tests/rules/project-save-parts.test.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import { stampParts, deleteStamp, nextStamp, designTime, mergeProjects, projectListsEqual, writeRemoteProjects, pullRemoteProjects } from '../../src/utils/projectSync.js'
import { twoDevices, OFFLINE, T, base, CHANGES } from '../fixtures/project-devices.js'

const sync = { stampParts, deleteStamp, writeRemoteProjects, pullRemoteProjects, mergeProjects }

function memoryAccount() {
  const docs = new Map()
  const state = { offline: false, beforeCommit: null }
  const net = () => { if (state.offline) throw OFFLINE() }
  const snap = (path) => ({ id: path.split('/').pop(), exists: () => docs.has(path), data: () => structuredClone(docs.get(path)) })
  const put = (path, data, options) => {
    if (!options?.merge) { docs.set(path, structuredClone(data)); return }
    const next = { ...docs.get(path) }
    // As Firestore merges: a map with entries is merged key by key, an empty map replaces.
    for (const [key, value] of Object.entries(data)) {
      const map = value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length
      next[key] = map ? { ...next[key], ...value } : value
    }
    docs.set(path, structuredClone(next))
  }
  const fs = {
    db: {},
    doc: (_db, ...p) => p.join('/'),
    collection: (_db, ...p) => p.join('/'),
    getDoc: async (p) => { net(); return snap(p) },
    getDocs: async (p) => {
      net()
      const rows = [...docs.keys()].filter((k) => k.startsWith(`${p}/`)).map(snap)
      return { size: rows.length, forEach: (f) => rows.forEach(f) }
    },
    setDoc: async (p, d, o) => { net(); put(p, d, o) },
    async runTransaction(_db, body) {
      for (;;) {
        net()
        const read = new Map()
        const writes = []
        const out = await body({
          get: async (p) => { read.set(p, JSON.stringify(docs.get(p))); return snap(p) },
          set: (...w) => { writes.push(w) },
        })
        const race = state.beforeCommit
        state.beforeCommit = null
        await race?.()
        if ([...read].some(([p, was]) => JSON.stringify(docs.get(p)) !== was)) continue
        for (const w of writes) put(...w)
        return out
      }
    },
  }
  return { fs, docs, state }
}
const setup = async (seed) => {
  const account = memoryAccount()
  return { ...account, ...(await twoDevices(account.fs, sync, seed)) }
}

for (const [what, change] of Object.entries(CHANGES)) {
  test(`${what} in an out-of-date tab keeps the account's newer design`, async () => {
    const { a, b, account } = await setup()
    a.edit('NEW', T(2)); await a.push()
    change.make(b, T(3)); await b.push()
    const saved = (await account()).list[0]
    assert.equal(saved.design.v, 'NEW')
    change.check(saved)
    assert.equal(b.list[0].design.v, 'NEW', 'and the tab that saved now shows it')
  })

  test(`${what} never brings back a project deleted on another device`, async () => {
    const { a, b, account } = await setup()
    a.remove(T(2)); await a.push()
    change.make(b, T(3)); await b.push()
    assert.deepEqual((await account()).list, [])
    assert.deepEqual(b.list, [])
    assert.deepEqual(b.removed.map((p) => p.name), [change.name || 'A'], 'and the person is told which one')
    a.list = []; await a.push(); await b.push()
    assert.deepEqual((await account()).list, [], 'later saves leave it deleted')
  })

  test(`${what} made offline is kept, and sent when back`, async () => {
    const { a, b, state, account } = await setup()
    a.edit('NEW', T(2)); await a.push()
    change.make(b, T(3))
    state.offline = true
    const refused = await b.push()
    assert.equal(refused.ok, false)
    assert.equal(refused.reason, 'offline')
    change.check(b.list[0])
    b.reload()
    state.offline = false
    assert.equal((await b.push()).ok, true)
    const saved = (await account()).list[0]
    assert.equal(saved.design.v, 'NEW')
    change.check(saved)
  })
}

test('different parts changed on two devices at once are all kept', async () => {
  const { a, b, state, account } = await setup()
  a.edit('NEW', T(2))
  CHANGES.rename.make(b, T(3))
  // A's save lands between B's read and B's write.
  state.beforeCommit = () => a.push()
  await b.push()
  const saved = (await account()).list[0]
  assert.equal(saved.design.v, 'NEW')
  CHANGES.rename.check(saved)
})

test('a design edit in an out-of-date tab keeps the newer name, icon and colours', async () => {
  const { a, b, account } = await setup()
  CHANGES.rename.make(a, T(2)); CHANGES.icon.make(a, T(2)); CHANGES.colour.make(a, T(2)); await a.push()
  b.edit('B', T(3)); await b.push()
  const saved = (await account()).list[0]
  assert.equal(saved.design.v, 'B')
  for (const part of ['rename', 'icon', 'colour']) CHANGES[part].check(saved)
})

test('two design edits: the later one is kept', async () => {
  const { a, b, account } = await setup()
  a.edit('A', T(3)); await a.push()
  b.edit('B', T(2)); await b.push()
  assert.equal((await account()).list[0].design.v, 'A')
  assert.equal(b.list[0].design.v, 'A')
})

test('a delete in an out-of-date tab does not remove a design edit made after it', async () => {
  const { a, b, account } = await setup()
  b.remove(T(2))
  a.edit('NEW', T(3)); await a.push()
  await b.push()
  assert.equal((await account()).list[0]?.design.v, 'NEW')
  assert.equal(b.list[0]?.design.v, 'NEW')
  assert.equal((await b.push()).written, 0, 'and the answer is final')
})

test('a delete after another device renamed still deletes', async () => {
  const { a, b, account } = await setup()
  CHANGES.rename.make(a, T(3)); await a.push()
  b.remove(T(2)); await b.push()
  assert.deepEqual((await account()).list, [])
})

test('a design edited after a delete elsewhere brings the project back, as before', async () => {
  const { a, b, account } = await setup()
  a.remove(T(2)); await a.push()
  b.edit('NEW', T(3)); await b.push()
  assert.equal((await account()).list[0].design.v, 'NEW')
})

test('a save with nothing deleted here leaves the account’s delete notes alone', async () => {
  const { a, b, docs } = await setup()
  a.remove(T(2)); await a.push()
  CHANGES.rename.make(b, T(3)); await b.push()
  assert.deepEqual(docs.get('users/u/sync/projects').deleted, { p: T(2) })
})

test('an older app version that saves over a stamped project is read by its one time', async () => {
  const { a, b, account, docs } = await setup()
  CHANGES.rename.make(a, T(2)); await a.push()
  // The older version writes its whole copy, moves `updatedAt` and leaves the stamps it does not know.
  const old = { ...a.list[0], design: { v: 'OLDER APP' }, updatedAt: T(4) }
  docs.set('users/u/projects/p', { project: old, updatedAt: T(4), deletedAt: null })
  b.edit('B', T(3)); await b.push()
  assert.equal((await account()).list[0].design.v, 'OLDER APP')
})

test('a project waiting to sync from the older version is still sent', async () => {
  const { b, account } = await setup()
  b.list = [{ ...b.list[0], name: 'Waiting', updatedAt: T(2) }]
  assert.equal((await b.push()).ok, true)
  assert.equal((await account()).list[0].name, 'Waiting')
})

test('with both devices level, nothing is written again', async () => {
  const { a, b } = await setup()
  a.edit('NEW', T(2)); await a.push()
  CHANGES.rename.make(b, T(3)); await b.push()
  assert.equal((await b.push()).written, 0)
  await a.pull()
  assert.equal((await a.push()).written, 0)
  assert.ok(projectListsEqual(a.list, b.list))
})

test('the design keeps its own time when something else changes', () => {
  const renamed = { ...base(), ...stampParts(base(), ['name'], T(3)), name: 'B' }
  assert.equal(designTime(renamed), T(1))
  assert.equal(renamed.updatedAt, T(3))
  assert.equal(designTime({ ...renamed, updatedAt: T(4) }), T(4), 'an older version moved the one time it knows')
})

const identity = (d) => { CHANGES.rename.make(d, T(2)); CHANGES.icon.make(d, T(2)); CHANGES.colour.make(d, T(2)) }
const sameIdentity = (p) => { for (const part of ['rename', 'icon', 'colour']) CHANGES[part].check(p) }

test('a project brought back by a later edit has its name, icon and colours', async () => {
  const { a, b, account } = await setup()
  identity(a); await a.push(); await b.pull()
  a.remove(T(3)); await a.push()
  b.edit('NEW', T(4)); await b.push()
  await a.pull()
  for (const p of [(await account()).list[0], a.list[0], b.list[0]]) { sameIdentity(p); assert.equal(p.design.v, 'NEW') }
  assert.deepEqual(a.notes, {}, 'the answered delete is forgotten')
  assert.equal((await a.push()).written, 0)
  assert.equal((await account()).list.length, 1)
})

test('restoring from the archive on another device keeps everything', async () => {
  const { a, b, account } = await setup()
  identity(a); CHANGES.archive.make(a, T(3)); await a.push(); await b.pull()
  a.edit('NEW', T(4)); await a.push()
  b.change({ archived: false }, ['archived'], T(5)); await b.push()
  const saved = (await account()).list[0]
  assert.equal(saved.archived, false)
  assert.equal(saved.design.v, 'NEW')
  sameIdentity(saved)
})

for (const [clock, off] of [['fast', 1], ['slow', -1]]) {
  test(`a clock an hour ${clock} neither wins nor loses against a change it has seen`, async () => {
    const { a, b, account } = await setup()
    // A's clock is wrong. The two take turns, each having seen the other's last change.
    for (const hour of [4, 4.1, 4.2]) {
      a.edit(`A${hour}`, T(hour + off)); await a.push(); await b.pull()
      assert.equal((await account()).list[0].design.v, `A${hour}`)
      b.edit(`B${hour}`, T(hour + 0.05)); await b.push(); await a.pull()
      assert.equal((await account()).list[0].design.v, `B${hour}`)
      a.change({ name: `A${hour}` }, ['name'], T(hour + 0.06 + off)); await a.push(); await b.pull()
      assert.equal(b.list[0].name, `A${hour}`)
    }
    a.remove(T(4.3 + off)); await a.push(); await b.pull()
    assert.deepEqual((await account()).list, [], 'and a delete deletes')
    assert.deepEqual(b.list, [])
  })
}

test('a change is stamped just after what it was made to when the clock says earlier', () => {
  assert.equal(nextStamp(T(2), T(3)), T(3))
  assert.equal(Date.parse(nextStamp(T(3), T(2))), Date.parse(T(3)) + 1)
  assert.equal(nextStamp(null, T(2)), T(2))
  assert.equal(Date.parse(deleteStamp(base(), T(0))), Date.parse(T(1)) + 1)
  assert.equal(deleteStamp(undefined, T(2)), T(2))
})

test('merging never adds, hides or drops a project', async () => {
  const three = ['p', 'q', 'r'].map((id) => ({ ...base(), id, name: id }))
  const { a, b, account } = await setup(three)
  a.edit('NEW', T(2)); await a.push()
  for (const change of Object.values(CHANGES)) { change.make(b, T(3)); await b.push(); await a.pull(); await a.push() }
  for (const list of [(await account()).list, a.list, b.list]) assert.deepEqual(list.map((p) => p.id).sort(), ['p', 'q', 'r'])
})

test('a push cut off part way is finished by the next one, with nothing sent twice', async () => {
  const { a, state, fs, account } = await setup(['p', 'q', 'r'].map((id) => ({ ...base(), id })))
  a.edit('NEW', T(2))
  state.beforeCommit = () => { state.offline = true }
  assert.equal((await a.push()).ok, false)
  state.offline = false
  a.reload()
  let sets = 0
  const run = fs.runTransaction
  fs.runTransaction = (db, body) => run(db, (tx) => body({ ...tx, set: (...w) => { sets += 1; tx.set(...w) } }))
  assert.equal((await a.push()).written, 2)
  assert.equal(sets, 2)
  assert.deepEqual((await account()).list.map((p) => p.design.v), ['NEW', 'NEW', 'NEW'])
})

test('saves only ever touch the account they are for', async () => {
  const { b, docs, fs } = await setup()
  const other = await twoDevices(fs, sync, [{ ...base(), id: 'theirs' }], 'v')
  const before = JSON.stringify([...docs].filter(([path]) => path.startsWith('users/v/')))
  CHANGES.rename.make(b, T(3)); b.edit('NEW', T(4)); await b.push()
  assert.equal(JSON.stringify([...docs].filter(([path]) => path.startsWith('users/v/'))), before)
  assert.deepEqual((await other.account()).list.map((p) => p.id), ['theirs'])
})
