// The account's settings, design and prompts are kept only for the visit that asked for them.
// The hook runs for real against a small React and a small account; only those two are stand-ins.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { META_KEY, SYNC_DOCS, readMeta, releaseCache, writeMeta } from '../../src/utils/accountSync.js'
import { clearAtSignOut, leaveMark } from '../../src/utils/signOutClear.js'

const FILE = new URL('../../src/hooks/useFirestoreSync.js', import.meta.url)
const KEY = 'vs-prompts'
const PROMPTS = [{ id: 'mine', title: 'Mine', text: 'Harbour at dusk' }]

class Store {
  map = new Map()
  seen = []
  get length() { return this.map.size }
  key(i) { return [...this.map.keys()][i] ?? null }
  getItem(k) { return this.map.get(k) ?? null }
  setItem(k, v) { this.seen.push(k); this.map.set(k, String(v)) }
  removeItem(k) { this.seen.push(`-${k}`); this.map.delete(k) }
}

async function load(deps) {
  const src = fs.readFileSync(FILE, 'utf8')
  const mods = {}
  const body = src
    .replace(/import \{([\s\S]*?)\} from '([^']+)'/g, (_, names, from) => { mods[from] = null; return `const {${names}} = __mods[${JSON.stringify(from)}]` })
    .replace(/export \{[^}]*\}/g, '')
    .replace(/export function/g, 'function')
  for (const from of Object.keys(mods)) mods[from] = deps[from] || await import(new URL(`${from}.js`, FILE))
  return new Function('__mods', `${body}\nreturn useFirestoreSync`)(mods)
}

/** One tab, signed in, whose account answers when the test says so. */
async function tab(body) {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const store = new Store()
  const before = {}
  const target = new EventTarget()
  const put = (name, value) => { before[name] = Object.getOwnPropertyDescriptor(globalThis, name); Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }) }
  put('localStorage', store)
  put('sessionStorage', new Store())
  put('window', target)
  put('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }))

  const slots = []
  let at = 0
  let due = []
  const react = {
    useRef: (v) => (slots[at++] ??= { current: v }),
    useEffect: (run, on) => {
      const slot = (slots[at++] ??= {})
      if (!slot.on || on.some((v, i) => v !== slot.on[i])) due.push(() => { slot.off?.(); slot.on = on; slot.off = run() })
    },
  }
  const data = Object.fromEntries(SYNC_DOCS.map((id) => [id, null]))
  data.data = { [KEY]: PROMPTS, _stamps: { [KEY]: 5 } }
  const reads = []
  const listeners = []
  const sent = []
  const snap = (id) => ({ exists: () => !!data[id], data: () => data[id] })
  const firestore = {
    db: {},
    doc: (...path) => path.at(-1),
    getDoc: (id) => new Promise((resolve) => reads.push(() => resolve(snap(id)))),
    setDoc: async (id, payload) => { sent.push(payload) },
    onSnapshot: (id, next) => { const one = { id, next, on: true }; listeners.push(one); return () => { one.on = false } },
  }
  const hook = await load({ react, '../utils/firebaseAccess': { loadFirestore: async () => firestore } })
  const settle = async () => { for (let i = 0; i < 30; i += 1) await Promise.resolve() }
  const user = async (uid) => { at = 0; hook(uid); const run = due; due = []; run.forEach((f) => f()); await settle() }
  const answer = async () => { reads.splice(0).forEach((f) => f()); await settle() }
  const push = async () => { listeners.filter((l) => l.on).forEach((l) => l.next(snap(l.id))); await settle() }
  const pass = async (ms) => { mock.timers.tick(ms); await settle() }
  try {
    await user('alice')
    await body({ store, target, sent, reads, listeners, answer, push, pass, user, leave: () => slots.forEach((s) => { s.off?.(); s.off = null }), kept: () => store.getItem(KEY) || '' })
  } finally {
    await user(null)
    slots.forEach((s) => s.off?.())
    mock.timers.reset()
    for (const [name, d] of Object.entries(before)) { if (d) Object.defineProperty(globalThis, name, d); else delete globalThis[name] }
  }
}

// What another tab does to this browser when its person signs out there. `midway` runs after the
// first keys have gone and before the records that go with them are written.
const elsewhere = (store, midway = () => {}) => {
  const meta = readMeta(store)
  leaveMark(store)
  releaseCache(store, meta)
  const at = store.seen.length
  midway()
  const theirs = store.seen.slice(at).includes(META_KEY) && store.getItem(META_KEY)
  writeMeta(store, meta)
  // The two tabs write at the same moment, so what this one wrote midway can land last.
  if (theirs) store.setItem(META_KEY, theirs)
  clearAtSignOut({ local: store, uid: 'alice', workIsSafeToLose: true })
}

test('a tab still signed in keeps what it reads', async () => {
  await tab(async (t) => {
    await t.answer()
    assert.match(t.kept(), /Harbour/)
  })
})

test('a read answered after the visit ended keeps nothing', async () => {
  await tab(async (t) => {
    elsewhere(t.store)
    await t.answer()
    assert.equal(t.kept(), '')
    await t.user(null)
    await t.pass(5000)
    assert.equal(t.reads.length, 0, 'a signed-out tab read the account again')
    assert.equal(t.kept(), '')
  })
})

test('a live update after the visit ended keeps nothing', async () => {
  await tab(async (t) => {
    await t.answer()
    elsewhere(t.store)
    assert.equal(t.kept(), '')
    await t.push()
    assert.equal(t.kept(), '')
  })
})

test('a tab that is still signed in reads once more, then listens again', async () => {
  await tab(async (t) => {
    await t.answer()
    elsewhere(t.store)
    await t.push()
    await t.push()
    await t.pass(3000)
    assert.equal(t.reads.length, SYNC_DOCS.length, 'one read of each document')
    await t.answer()
    assert.match(t.kept(), /Harbour/)
    assert.equal(t.listeners.filter((l) => l.on).length, SYNC_DOCS.length)
  })
})

test('signing out leaves its mark before it clears anything', async () => {
  await tab(async (t) => {
    await t.answer()
    t.store.seen.length = 0
    await t.user(null)
    const mark = t.store.seen.indexOf('vs-signed-out')
    const cleared = t.store.seen.indexOf(`-${KEY}`)
    assert.ok(cleared >= 0, 'nothing was cleared')
    assert.ok(mark >= 0 && mark < cleared)
  })
})

const storageEvent = () => Object.assign(new Event('storage'), { key: KEY })

for (const after of ['signs out too', 'stays signed in']) {
  test(`another tab's clearing is not taken for an edit, by a tab that ${after}`, async () => {
    await tab(async (t) => {
      await t.answer()
      elsewhere(t.store, () => t.target.dispatchEvent(storageEvent()))
      await t.pass(1000)
      if (after === 'signs out too') { await t.user(null); await t.user('alice') } else await t.pass(3000)
      await t.answer()
      await t.pass(3000)
      assert.ok(t.sent.every((doc) => !(KEY in doc) || doc[KEY]), 'an empty value was sent to the account')
      assert.match(t.kept(), /Harbour/)
    })
  })
}

test('an edit made during the wait is kept and sent', async () => {
  await tab(async (t) => {
    await t.answer()
    elsewhere(t.store)
    await t.push()
    t.store.setItem(KEY, JSON.stringify([{ id: 'new', title: 'New', text: 'Quay at dawn' }]))
    await t.pass(3000)
    await t.answer()
    await t.pass(3000)
    assert.match(t.kept(), /Quay/)
    assert.match(t.kept(), /Harbour/)
    assert.match(JSON.stringify(t.sent), /Quay/)
  })
})

test('clearing this browser brings the account back at once', async () => {
  await tab(async (t) => {
    elsewhere(t.store)
    await t.user(null)
    await t.user('alice')
    await t.answer()
    t.store.map.clear()
    t.target.dispatchEvent(new Event('vs-sync-reset'))
    await t.answer()
    await t.answer()
    assert.match(t.kept(), /Harbour/)
  })
})

test('a page that goes during the wait reads nothing more', async () => {
  await tab(async (t) => {
    await t.answer()
    elsewhere(t.store)
    await t.push()
    t.leave()
    await t.pass(5000)
    assert.equal(t.reads.length, 0)
  })
})
