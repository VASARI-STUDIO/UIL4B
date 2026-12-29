// TWO DEVICES, ONE PROJECT: a save changes only the part the person changed.
//
// Each device is its own list and its own record of what the account held, as two open tabs are. The
// account is a Map behind the few Firestore methods the sync code calls; the same scenarios run on the
// real emulator in tests/rules/project-save-parts.test.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { layFields, migrateToPerProject, stampParts, deleteStamp, nextStamp, designTime, mergeProjects, projectListsEqual, writeRemoteProjects, pullRemoteProjects } from '../../src/utils/projectSync.js'
import { twoDevices, beforeCovers, OFFLINE, T, base, CHANGES } from '../fixtures/project-devices.js'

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
  assert.equal(nextStamp(T(3), T(3)), new Date(Date.parse(T(3)) + 1).toISOString(), 'edits in the same moment stay next to the clock')
  const after = (stamp, seen) => {
    const gap = Date.parse(stamp) - Date.parse(seen)
    assert.ok(gap >= 1 && gap <= 1000, `${gap} ms after`)
  }
  after(nextStamp(T(3), T(2)), T(3))
  assert.equal(nextStamp(null, T(2)), T(2))
  after(deleteStamp(base(), T(0)), T(1))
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

test('a colour saved offline still reaches the account after a later colour from another device', async () => {
  const { a, b, account } = await setup()
  a.change({ savedColors: [{ hex: '#AAAAAA' }], colorsAt: T(3) })
  b.change({ savedColors: [{ hex: '#BBBBBB' }], colorsAt: T(4) })
  await b.push()
  await a.pull()
  await a.push()
  const [held] = (await account()).list
  assert.deepEqual(held.savedColors.map((c) => c.hex).sort(), ['#AAAAAA', '#BBBBBB'])
  assert.equal((await a.push()).written, 0, 'and it is sent once')
})

test('an edit saved by an older app version with its clock behind is shown, and outlives a rename', async () => {
  const { a, b, docs, account } = await setup()
  a.edit('A', T(5))
  await a.push()
  // The older version keeps the part times it doesn't know and writes only its own clock.
  const olderTab = async (v, at) => {
    const row = docs.get('users/u/projects/p')
    docs.set('users/u/projects/p', { ...row, updatedAt: at, project: { ...row.project, design: { v }, updatedAt: at } })
    await a.pull()
    await b.pull()
    assert.deepEqual([a.list[0].design.v, b.list[0].design.v], [v, v])
  }
  await olderTab('OLDER TAB 1', T(4.5))
  await olderTab('OLDER TAB 2', T(4.7))
  await olderTab('OLDER TAB', T(4.701))
  b.change({ name: 'B' }, ['name'], T(6))
  await b.push()
  const [held] = (await account()).list
  assert.deepEqual([held.name, held.design.v], ['B', 'OLDER TAB'])
})

test('a change this browser could not store takes only its own part and time onto a newer copy', () => {
  const was = { ...base(), ...stampParts(base(), ['name'], T(1)) }
  const fresh = { ...was, design: { v: 'NEW' }, ...stampParts(was, ['design'], T(5)) }
  const held = { ...was, name: 'B', ...stampParts(was, ['name'], T(4)) }
  const laid = layFields(fresh, held, ['name', 'nameAt', 'updatedAt'])
  assert.deepEqual([laid.name, laid.design.v], ['B', 'NEW'])
  assert.deepEqual([laid.nameAt, laid.designAt, laid.updatedAt], [T(4), T(5), T(5)])
  assert.equal(designTime(laid), T(5), 'and it does not read as an older version’s save')
})

test('moving an older account across leaves delete notes added meanwhile alone', async () => {
  const { fs, docs } = memoryAccount()
  docs.set('users/u/sync/projects', { list: [base()], v: 1 })
  const run = fs.runTransaction
  fs.runTransaction = async (...args) => {
    const out = await run(...args)
    await fs.setDoc('users/u/sync/projects', { deleted: { z: T(3) } }, { merge: true })
    return out
  }
  await migrateToPerProject(fs, 'u')
  assert.deepEqual(docs.get('users/u/sync/projects').deleted, { z: T(3) })
})

test('two devices that change what a fast clock saved never give their changes the same time', async () => {
  let same = 0
  for (let i = 0; i < 200; i += 1) if (nextStamp(T(9), T(2)) === nextStamp(T(9), T(2))) same += 1
  assert.ok(same < 10, `${same} of 200 pairs matched`)
})

test('three devices changing, reading and saving in any order all end the same', async () => {
  for (let seed = 1; seed <= 400; seed += 1) {
    let x = seed
    const pick = (n) => { x = (x * 1103515245 + 12345) & 0x7fffffff; return (x >> 8) % n }
    const { a, b, third, docs } = await setup()
    const devices = [a, b, third]
    await third.pull()
    for (let i = 0; i < 14; i += 1) {
      const d = devices[pick(3)]
      // Clocks up to an hour out, never two changes at the very same moment.
      const at = T(2 + i / 10 + (pick(3) - 1) + i / 1e5)
      const act = pick(8)
      if (act < 5 && d.list.length) {
        [() => d.edit(`d${i}`, at), () => d.change({ name: `n${i}` }, ['name'], at),
          () => d.change({ archived: !d.list[0].archived }, ['archived'], at), () => d.change({ icon: `i${i}`, iconAt: at }),
          () => d.change({ savedColors: [...(d.list[0].savedColors || []), { hex: `#0000${10 + i}` }], colorsAt: at })][act]()
      }
      if (act === 5) await d.pull()
      if (act === 6) await d.push()
      if (act === 7 && d.list.length && pick(4) === 0) d.remove(at)
    }
    for (let round = 0; round < 3; round += 1) for (const d of devices) { await d.pull(); await d.push() }
    const say = (p) => (p ? JSON.stringify([p.name, p.design.v, !!p.archived, p.icon, (p.savedColors || []).map((c) => c.hex).sort()]) : 'none')
    const held = say(docs.get('users/u/projects/p').project)
    for (const d of devices) assert.equal(say(d.list[0]), held, `run ${seed}`)
  }
})

test('a colour listed twice does not hide another device’s colour', async () => {
  const { a, b, account } = await setup()
  a.change({ savedColors: [{ hex: '#AAAAAA' }, { hex: '#aaaaaa' }], colorsAt: T(4) })
  b.change({ savedColors: [{ hex: '#BBBBBB' }], colorsAt: T(3) })
  await b.push()
  await a.push()
  assert.deepEqual((await account()).list[0].savedColors.map((c) => c.hex).sort(), ['#AAAAAA', '#BBBBBB'])
})

test('a date too far ahead to move on counts as no date, and the change still goes through', () => {
  const far = '+275760-09-13T00:00:00.000Z'
  const strange = { ...base(), updatedAt: T(1), nameAt: far, archivedAt: far, designAt: far }
  assert.equal(nextStamp(far, T(2)), T(2))
  assert.equal(nextStamp('9999-12-31T23:59:59.999Z', T(2)), '9999-12-31T23:59:59.999Z')
  const renamed = { ...strange, name: 'Wharf', ...stampParts(strange, ['name'], T(2)) }
  assert.equal(mergeProjects([renamed], [strange]).list[0].name, 'Wharf')
})

/* Covers, between two devices: the choice is its own part, like the icon. */
const older = beforeCovers(readFileSync('src/utils/projectSync.js', 'utf8'))
const COVER = (d, cover, at) => d.change({ cover, coverAt: at })

for (const first of ['a', 'b']) {
  test(`two devices that each pick a cover settle on the later pick, ${first} saving first`, async () => {
    const { a, b, account } = await setup()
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
    const { a, b, third, account } = await twoDevices(memoryAccount().fs, sync, undefined, 'u', await older)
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
  const { a, b, account } = await twoDevices(memoryAccount().fs, sync, undefined, 'u', await older)
  b.edit('NEWER', T(2)); await b.push()
  COVER(a, 'fields', T(3)); await a.push()
  const saved = (await account()).list[0]
  assert.deepEqual([saved.design.v, saved.cover, a.list[0].design.v], ['NEWER', 'fields', 'NEWER'])
})
