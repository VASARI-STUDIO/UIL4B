// The editor's kit-edit store, page counts and registry copy (src/utils/kitEdits, scripts/kit-slot-client.mjs), checked against the
// server's own rules: whatever the client sends must survive normaliseEdits unchanged, and every page number must match the
// server's page list for the same edits.
import { isDrawing } from '../../scripts/kit-slot-registry.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createKitEditStore } from '../../src/utils/kitEdits/store.js'
import { storageKey } from '../../src/utils/kitEdits/keys.js'
import { storeFor } from '../../src/utils/kitEdits/useKitEdits.js'
import { pageCounts } from '../../src/utils/kitEdits/pageCounts.js'
import { cleanSlotText, readStored, MAX_EDITS_CHARS } from '../../src/utils/kitEdits/clean.js'
import { createFirestoreRemote } from '../../src/utils/kitEdits/remote.js'
import { KITS } from '../../src/utils/kitEdits/slots.js'
import { build } from '../../scripts/kit-slot-client.mjs'
import { normaliseEdits, cleanSlotText as serverClean, MAX_TEXT_SLOTS } from '../../api/_lib/exportThemes/v2/kitEdits.js'
import { pages as serverPages, plan as serverPlan, PRO } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/pagelist.js'

const regs = Object.fromEntries(KITS.map((k) => [k, JSON.parse(fs.readFileSync(`src/data/kitSlots/${k}.json`, 'utf8'))]))
const fakeStorage = () => {
  const m = new Map()
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)) }, removeItem: (k) => { m.delete(k) } }
}
async function made(opts = {}) {
  const storage = opts.storage || fakeStorage()
  const store = createKitEditStore({ uid: 'u1', projectId: 'p1', storage, getSlots: (k) => regs[k], ...opts })
  await store.prepare('45-uil4b')
  await new Promise((r) => setTimeout(r, 0))
  return { store, storage }
}
const KIT = '45-uil4b'

test('the client copy of the registry is current', () => {
  for (const [name, text] of Object.entries(build())) {
    assert.equal(fs.readFileSync(`src/data/kitSlots/${name}`, 'utf8').replace(/\r\n/g, '\n'), text, `${name} is out of date: run node scripts/kit-slot-client.mjs`)
  }
})

// MUTATION: drop `|| s.drawing` from scripts/kit-slot-client.mjs and rebuild; Toolbook's Email page offers one field reading "UI L4BYour UI and brand kit…".
test('a small drawing made of several texts is not offered as one line of words', () => {
  assert.equal(isDrawing('<div>UI L4B</div><div>uil4b.com</div>'), true)
  assert.equal(isDrawing('Saved<div>It says what happened.</div>'), true)
  for (const line of ['Every quarter,<br>already <span>sorted.</span>', 'Open <span>09:00</span>, closed <span>17:00</span>.', '<span>--success,</span> <span>hairline 1</span>']) {
    assert.equal(isDrawing(line), false, line)
  }
  let left = 0
  for (const kit of KITS) {
    const full = JSON.parse(fs.readFileSync(`api/_lib/exportThemes/v2/slots/${kit}.json`, 'utf8')).slots
    for (const [id, s] of Object.entries(full)) if (s.drawing) { left += 1; assert.ok(!Object.hasOwn(regs[kit].slots, id), `${kit} offers ${id} as words`) }
  }
  assert.ok(left > 0, 'the kits do hold such drawings')
  const mail = Object.keys(regs['45-uil4b'].slots).filter((id) => id.startsWith('email.'))
  assert.ok(mail.length > 0 && !mail.includes('email.box'), 'the Email page keeps its own words and loses the run-on one')
})

test('the client copy stays small', () => {
  for (const k of KITS) assert.ok(fs.statSync(`src/data/kitSlots/${k}.json`).size < 100 * 1024, `${k} copy is over 100 KB`)
})

test('cleanSlotText agrees with the server on a table', () => {
  for (const [v, max] of [['  a\u0000b\u202E  c ', 20], ['\u00e9\u0301x', 5], ['x'.repeat(3000), 5000], ['\u{1F600}'.repeat(10), 3], [5, 10], ['a\n\tb', 10]]) {
    assert.equal(cleanSlotText(v, max), serverClean(v, max))
  }
})

test('shared words write to all four kits at once, and undo is one step', async () => {
  const { store } = await made()
  assert.ok(store.setText(KIT, 'all.name', 'Lumen'))
  for (const k of KITS) assert.equal(store.editsFor(k).text['all.name'], 'Lumen', k)
  assert.ok(store.setText(KIT, 'colour-roles.text2', 'A line'))   // a `line` slot: reaches every kit's line slots
  for (const k of KITS) assert.ok(Object.values(store.editsFor(k).text).includes('A line'), k)
  assert.ok(store.undo())
  for (const k of KITS) assert.ok(!Object.values(store.editsFor(k).text).includes('A line'), k)
  assert.equal(store.editsFor(KIT).text['all.name'], 'Lumen')
  assert.ok(store.redo())
  assert.ok(Object.values(store.editsFor('38-foundry').text).includes('A line'))
})

test('a word that is not shared stays in its kit; resetText removes it', async () => {
  const { store } = await made()
  assert.ok(store.setText(KIT, 'palette.name', 'Sandbar'))
  assert.equal(store.editsFor(KIT).text['palette.name'], 'Sandbar')
  for (const k of KITS.filter((x) => x !== KIT)) assert.deepEqual(store.editsFor(k).text, {})
  assert.ok(store.resetText(KIT, 'palette.name'))
  assert.equal(store.editsToSend(KIT), undefined)
})

test('an id that is not in the registry is refused, and a repeat of the same words is not a step', async () => {
  const { store } = await made()
  assert.equal(store.setText(KIT, '__proto__', 'x'), false)
  assert.equal(store.setText(KIT, 'nope', 'x'), false)
  store.setText(KIT, 'palette.name', 'A')
  assert.equal(store.setText(KIT, 'palette.name', 'A'), false)
})

test('undo is bounded at 100 steps', async () => {
  const { store } = await made({ limit: 100 })
  for (let i = 0; i < 130; i += 1) store.setText(KIT, 'palette.name', `w${i}`)
  let n = 0
  while (store.undo()) n += 1
  assert.equal(n, 100)
})

test('pages: off, move and reset; the cover cannot move or switch off', async () => {
  const { store } = await made()
  assert.equal(store.setPageOn(KIT, 'cover', false), false)
  assert.equal(store.movePage(KIT, 'cover', 3), false)
  assert.ok(store.setPageOn(KIT, 'misuse', false))
  assert.ok(store.movePage(KIT, 'palette', 0))               // 0 is clamped: the cover stays first
  assert.equal(store.editsFor(KIT).pages.order[0], 'cover')
  assert.equal(store.editsFor(KIT).pages.order[1], 'palette')
  assert.ok(store.resetPage(KIT, 'palette'))
  assert.deepEqual(store.editsFor(KIT).pages.order, [])
  assert.ok(store.resetPage(KIT, 'misuse'))
  assert.equal(store.editsToSend(KIT), undefined)
})

test('what is sent survives the server normaliseEdits unchanged', async () => {
  const { store } = await made()
  store.setText(KIT, 'all.name', 'Lumen Studio')
  store.setText(KIT, 'palette.name', 'Sandbar')
  store.setPageOn(KIT, 'misuse', false)
  store.movePage(KIT, 'palette', 2)
  for (const k of KITS) {
    const body = store.editsFor(k)
    assert.deepEqual(normaliseEdits(k, body, { id: 'pro' }), body, k)
  }
})

test('saved edits come back after a reload, and bad storage is dropped, never thrown', async () => {
  const a = await made()
  a.store.setText(KIT, 'palette.name', 'Sandbar')
  a.store.setPageOn(KIT, 'misuse', false)
  const b = await made({ storage: a.storage })
  assert.equal(b.store.editsFor(KIT).text['palette.name'], 'Sandbar')
  assert.deepEqual(b.store.editsFor(KIT).pages.off, ['misuse'])
  const key = storageKey('u1', 'p1', KIT)
  for (const bad of ['{not json', '[]', 'null', '"x"', JSON.stringify({ v: 2, kit: KIT }), JSON.stringify({ v: 1, kit: '38-foundry', text: { 'palette.name': 'x' } }), 'x'.repeat(MAX_EDITS_CHARS + 1)]) {
    a.storage.setItem(key, bad)
    const c = await made({ storage: a.storage })
    assert.equal(c.store.editsToSend(KIT), undefined, bad.slice(0, 20))
  }
})

test('read-back keeps only registry slots and pages, cuts to limits, and copies named fields only', () => {
  const huge = {}
  for (let i = 0; i < 600; i += 1) huge[`palette.name${i}`] = 'x'
  const raw = JSON.stringify({
    v: 1, kit: KIT,
    text: { 'palette.name': 'a'.repeat(1500), 'all.name': 'Name\u0000\u202E', __proto__: 'x', constructor: 'x', 'not.a.slot': 'x', 'about.text-d': 7 },
    pages: { order: ['palette', 'palette', 'nope', 'cover'], off: ['cover', 'misuse', 'misuse'] },
    assets: { logo: { x: 'y' } }, layout: { a: 1 }, extra: 1,
  })
  const r = readStored(KIT, raw, regs[KIT])
  assert.deepEqual(Object.keys(r.text).sort(), ['all.name', 'palette.name'])
  assert.equal(r.text['all.name'], 'Name')
  assert.equal(r.text['palette.name'].length, regs[KIT].slots['palette.name'].limit)
  assert.deepEqual(r.pages.order, ['palette', 'cover'])
  assert.deepEqual(r.pages.off, ['misuse'])
  assert.deepEqual(r.assets, { logo: {}, images: {} })
  assert.equal(Object.getPrototypeOf(r.text), null)
  assert.ok(Object.keys(readStored(KIT, JSON.stringify({ v: 1, kit: KIT, text: huge }), { ...regs[KIT], slots: Object.fromEntries(Object.keys(huge).map((k) => [k, { limit: 5 }])) }).text).length <= MAX_TEXT_SLOTS)
})

test('a change in another tab is offered, not applied', async () => {
  const { store, storage } = await made()
  store.setText(KIT, 'palette.name', 'Mine')
  const key = storageKey('u1', 'p1', KIT)
  const other = JSON.stringify({ v: 1, kit: KIT, text: { 'palette.name': 'Theirs' }, pages: { order: [], off: [] }, assets: {} })
  assert.equal(store.onStorage({ key, newValue: other }), true)
  assert.equal(store.conflictFor(KIT), true)
  assert.equal(store.editsFor(KIT).text['palette.name'], 'Mine')
  assert.equal(store.onStorage({ key: storageKey('u2', 'p1', KIT), newValue: other }), false)
  store.resolve(KIT, 'theirs')
  assert.equal(store.editsFor(KIT).text['palette.name'], 'Theirs')
  assert.ok(storage.getItem(key).includes('Theirs'))
})

test('signed-out edits move to the account that signs in, once, and never over its own', async () => {
  const guest = async (storage, words, projectId = null) => {
    const { store } = await made({ storage, uid: null, projectId })
    store.setText(KIT, 'palette.name', words)
  }
  const storage = fakeStorage()
  await guest(storage, 'Kept')
  assert.ok(storage.getItem(storageKey(null, null, KIT)))
  const { store } = await made({ storage })
  assert.equal(store.editsFor(KIT).text['palette.name'], 'Kept')
  assert.equal(storage.getItem(storageKey(null, null, KIT)), null)
  assert.ok(storage.getItem(storageKey('u1', 'p1', KIT)))
  await guest(storage, 'Later')
  assert.equal((await made({ storage })).store.editsFor(KIT).text['palette.name'], 'Kept')
  // a project kept in this browser before login moves with its own edits
  const two = fakeStorage()
  await guest(two, 'Of p1', 'p1')
  assert.equal((await made({ storage: two })).store.editsFor(KIT).text['palette.name'], 'Of p1')
})

test('the next person is never shown the last one\'s words, on any project', async () => {
  const storage = fakeStorage()
  for (const projectId of ['p1', null]) {
    const a = await made({ storage, uid: 'u1', projectId })
    a.store.setText(KIT, 'palette.name', 'Private to u1')
    for (const uid of ['u2', null, '../u1', 'u1:p1']) {
      const b = await made({ storage, uid, projectId })
      assert.equal(b.store.editsToSend(KIT), undefined, `${uid} on ${projectId}`)
    }
    assert.equal((await made({ storage, uid: 'u1', projectId })).store.editsFor(KIT).text['palette.name'], 'Private to u1')
  }
})

test('the page\'s stores are dropped when the person changes', () => {
  const a = storeFor('p1', 'u1')
  assert.equal(storeFor('p1', 'u1'), a)
  assert.notEqual(storeFor('p1', null), a)
  assert.notEqual(storeFor('p1', 'u1'), a)
})

test('edits too big to read back are said not to be kept, and the last kept copy stays', async () => {
  const slots = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`t${i}`, { limit: 2000 }]))
  const reg = { ...regs[KIT], slots: { ...regs[KIT].slots, ...slots } }
  const { store, storage } = await made({ getSlots: (k) => (k === KIT ? reg : regs[k]) })
  for (const id of Object.keys(slots)) store.setText(KIT, id, 'x'.repeat(2000))
  assert.equal(store.statusOf(KIT), 'blocked')
  const kept = storage.getItem(storageKey('u1', 'p1', KIT))
  assert.ok(kept.length > 20_000 && kept.length <= MAX_EDITS_CHARS)
})

test('page counts agree with each other and with the server page list', () => {
  const edits = { pages: { order: ['palette', 'wheel'], off: ['misuse', 'cover', 'space'] } }
  const theme = { id: 'probe', pageEdit: { order: edits.pages.order, off: edits.pages.off } }
  const server = serverPages(theme).PRO
  const c = pageCounts('x', edits, 'project', { base: PRO, reg: { slots: {}, pages: PRO } })
  assert.deepEqual(c.ids, server)
  assert.equal(c.ids[0], 'cover')
  assert.equal(c.total, PRO.length - 2)
  assert.equal(c.tab, `${PRO.length - 2}/${PRO.length}`)
  const plan = serverPlan('pro', theme)
  for (const p of plan.pages) {
    assert.equal(c.folio(p.id), `${p.folio} / ${p.total}`)
    assert.equal(c.pager(p.id), `${p.folio} of ${p.total}`)
  }
  assert.equal(c.folio('misuse'), '')
  assert.deepEqual(c.all.filter((x) => !c.ids.includes(x)).sort(), ['misuse', 'space'])
})

test('"Shows on" counts only pages that are on', () => {
  const reg = regs[KIT]
  const id = 'all.name'
  const all = pageCounts(KIT, {}, 'sample', { reg })
  assert.equal(all.showsOn(id), 22)
  const off = pageCounts(KIT, { pages: { order: [], off: ['misuse', 'contact', 'cover'] } }, 'sample', { reg })
  assert.equal(off.showsOn(id), 22 - 2)
  assert.equal(off.total, 20)
})

test('the account path (flag on, tested here, dead today): rev goes up by one, a refusal reloads and keeps the local copy', async () => {
  const writes = []
  let refuse = false
  const fs2 = {
    doc: (...p) => p.slice(1).join('/'),
    serverTimestamp: () => 'TS',
    setDoc: async (ref, data) => { if (refuse) throw Object.assign(new Error('no'), { code: 'permission-denied' }); writes.push([ref, data]) },
    getDoc: async () => ({ exists: () => true, data: () => ({ v: 1, kit: KIT, rev: 7, text: { 'palette.name': 'Theirs' }, pages: { order: [], off: [] }, assets: {} }) }),
  }
  const remote = createFirestoreRemote({ fs: fs2, db: {}, uid: 'u1', projectId: 'p1' })
  const { store } = await made({ remote })
  store.setText(KIT, 'palette.name', 'One')
  await new Promise((r) => setTimeout(r, 5))
  store.setText(KIT, 'palette.name', 'Two')
  await new Promise((r) => setTimeout(r, 5))
  const mine = writes.filter((w) => w[0].endsWith(KIT))
  assert.deepEqual(mine.map((w) => w[1].rev), [1, 2])
  assert.equal(mine[0][0], `users/u1/projects/p1/kitEdits/${KIT}`)
  assert.equal(mine[1][1].updatedAt, 'TS')
  refuse = true
  store.setText(KIT, 'palette.name', 'Three')
  await new Promise((r) => setTimeout(r, 5))
  assert.equal(store.conflictFor(KIT), true)
  assert.equal(store.editsFor(KIT).text['palette.name'], 'Three')
})

test('the three requests carry kitEdits when there are any and nothing otherwise', async () => {
  const { requestKitPage, requestThemeExport } = await import('../../src/utils/exportThemeRequest.js')
  const { fetchPagePreview, clearPreviewCache } = await import('../../src/components/export/exportPreviewClient.js')
  const loadAuth = async () => ({ auth: { currentUser: { uid: 'u', getIdToken: async () => 't' } } })
  const edits = { v: 1, kit: KIT, text: { 'all.name': 'Lumen' }, pages: { order: [], off: [] }, assets: { logo: {}, images: {} } }
  const bodies = []
  const fetchImpl = async (_url, init) => { bodies.push(JSON.parse(init.body)); return { ok: false, status: 500, headers: new Headers(), json: async () => null } }
  const opts = { loadAuth, fetchImpl }
  await requestKitPage({ theme: KIT, pageId: 'palette', design: {}, projectName: 'P', kitEdits: edits }, opts)
  await requestKitPage({ theme: KIT, pageId: 'palette', design: {}, projectName: 'P' }, opts)
  await requestThemeExport({ theme: KIT, row: 'guidelines', format: 'pdf', design: {}, projectName: 'P', kitEdits: edits }, opts)
  await requestThemeExport({ theme: KIT, row: 'guidelines', format: 'pdf', design: {}, projectName: 'P' }, opts)
  clearPreviewCache()
  await fetchPagePreview({ theme: KIT, page: 'guideBook', brand: { name: 'P' }, size: '16x9', kitEdits: edits }, opts)
  clearPreviewCache()
  await fetchPagePreview({ theme: KIT, page: 'guideBook', brand: { name: 'P' }, size: '16x9' }, opts)
  assert.equal(bodies.length, 6)
  assert.deepEqual(bodies.map((b) => 'kitEdits' in b), [true, false, true, false, true, false])
  assert.deepEqual(bodies[0].kitEdits, edits)
})
