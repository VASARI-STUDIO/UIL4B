// SAVED CUSTOM ICONS, the write side: src/utils/customIcons.js.
//
// The icon editor and the icon groups both write `vs-custom-icons`, so the record shape, the
// "Custom (base N)" naming and the per-project free cap live in one module. A memory storage
// stands in for localStorage; no DOM.
//
// MUTATION: make customIconRoom ignore `isPro`                         -> "counts and room" fails.
// MUTATION: make saveGroupIcons skip the room check (take = entries)   -> the partial-save and "full" tests fail.
// MUTATION: count room from the whole list, not the project's own      -> "another project's icons do not use up room" fails.
// MUTATION: drop the `[...out, ...existing]` in groupIconRecords       -> "names count up for the same base" fails.
// MUTATION: write the record without `strokeUnit`                      -> "records carry the editor's fields" fails.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CUSTOM_KEY, cleanCustomIcons, customIconCounts, customIconRoom, groupIconRecords, newCustomIconStamp,
  nextCustomName, readCustomIcons, saveGroupIcons, writeCustomIcons,
} from '../../src/utils/customIcons.js'
import { groupIconSvg } from '../../src/utils/iconGroupSvg.js'

const memory = (initial) => {
  const data = new Map(initial === undefined ? [] : [[CUSTOM_KEY, initial]])
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, v) },
  }
}
const glyph = { body: '<path d="M5 12h14" stroke="currentColor" stroke-width="2" fill="none"/>', width: 24, height: 24 }
const entry = (ref) => ({ ref, svg: groupIconSvg(glyph, { stroke: 2 }) })
const fixed = { now: 1000, random: () => 0.123456 }
const seeded = (projectId, n) => Array.from({ length: n }, (_, i) => ({ key: `k${projectId}${i}`, base: 'seed', projectId, svg: '<svg/>' }))

test('read: empty, unreadable and non-array storage all come back as an empty list', () => {
  assert.deepEqual(readCustomIcons(memory()), [])
  assert.deepEqual(readCustomIcons(memory('{not json')), [])
  assert.deepEqual(readCustomIcons(memory('{"a":1}')), [])
  assert.deepEqual(readCustomIcons(null), [])
  assert.deepEqual(readCustomIcons(memory('[{"key":"a"}]')), [{ key: 'a' }])
})

test('write: reports false when storage refuses', () => {
  assert.equal(writeCustomIcons([], { setItem() { throw new Error('quota') } }), false)
  const s = memory()
  assert.equal(writeCustomIcons([{ key: 'a' }], s), true)
  assert.deepEqual(readCustomIcons(s), [{ key: 'a' }])
})

test('stamp: the key is namespaced and unique per random draw', () => {
  const a = newCustomIconStamp(5, () => 0.1)
  const b = newCustomIconStamp(5, () => 0.9)
  assert.match(a.key, /^vs-custom-icons:5:[a-z0-9]+$/)
  assert.notEqual(a.key, b.key)
  assert.equal(a.ts, 5)
})

test('naming: one more than the saves of the same base', () => {
  assert.deepEqual(nextCustomName('star', []), { iteration: 1, name: 'Custom (star 1)' })
  assert.deepEqual(nextCustomName('star', [{ base: 'star' }, { base: 'bell' }, { base: 'star' }]), { iteration: 3, name: 'Custom (star 3)' })
})

test('counts and room: per project, and Pro lifts the cap', () => {
  const list = [...seeded('a', 3), ...seeded('b', 8)]
  assert.deepEqual(customIconCounts(list), { a: 3, b: 8 })
  assert.equal(customIconRoom(list, 'a', { limit: 8 }), 5)
  assert.equal(customIconRoom(list, 'b', { limit: 8 }), 0)
  assert.equal(customIconRoom(list, 'c', { limit: 8 }), 8)
  assert.equal(customIconRoom(list, 'b', { isPro: true, limit: 8 }), Infinity)
  assert.equal(customIconRoom(list, 'b', {}), Infinity)
})

test("records carry the editor's fields", () => {
  const [r] = groupIconRecords([entry('lucide:arrow-up')], { projectId: 'p1', color: '#ff0000', stroke: 1.5, ...fixed })
  assert.equal(r.base, 'arrow-up')
  assert.equal(r.name, 'Custom (arrow-up 1)')
  assert.equal(r.iteration, 1)
  assert.equal(r.projectId, 'p1')
  assert.equal(r.pack, 'lucide')
  assert.equal(r.cdn, true)
  assert.equal(r.color, '#ff0000')
  assert.equal(r.colored, true)
  assert.equal(r.size, 24)
  assert.equal(r.stroke, 1.5)
  assert.equal(r.absStroke, false)
  assert.equal(r.cap, 'round')
  assert.equal(r.join, 'round')
  assert.equal(r.isStroke, true)
  assert.equal(r.strokeUnit, 'px24')
  assert.match(r.key, /^vs-custom-icons:1000:/)
  assert.equal(r.ts, 1000)
})

test('records with no colour stay un-coloured so the grid can tint them', () => {
  const filled = { ref: 'tabler:star', svg: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h16v16H4z"/></svg>' }
  const [r] = groupIconRecords([filled], { projectId: 'p1', ...fixed })
  assert.equal(r.colored, false)
  assert.equal(r.color, '')
  assert.equal(r.isStroke, false)
  assert.equal(r.stroke, 2)
})

test('names count up for the same base, across packs and across what is already stored', () => {
  const out = groupIconRecords(
    [entry('lucide:star'), entry('tabler:star'), entry('lucide:bell')],
    { projectId: 'p1', existing: [{ base: 'star' }], ...fixed },
  )
  assert.deepEqual(out.map((r) => r.name), ['Custom (star 2)', 'Custom (star 3)', 'Custom (bell 1)'])
})

test('a saved group icon survives the read-side sanitiser, so it draws in My icons', () => {
  const [r] = groupIconRecords([entry('lucide:arrow-up')], { projectId: 'p1', ...fixed })
  const cleaned = cleanCustomIcons([r])
  assert.equal(cleaned.length, 1)
  assert.match(cleaned[0].svg, /<path d="M5 12h14"/)
})

test("save: writes the records ahead of what was stored, in the group's order", () => {
  const s = memory(JSON.stringify([{ key: 'old', base: 'x', projectId: 'p0' }]))
  const res = saveGroupIcons([entry('lucide:a'), entry('lucide:b')], { projectId: 'p1', limit: 8, storage: s, ...fixed })
  assert.deepEqual(res, { ok: true, saved: 2, skipped: 0, reason: '' })
  assert.deepEqual(readCustomIcons(s).map((r) => r.base), ['a', 'b', 'x'])
})

test('save: a Free project keeps only what fits under the cap and reports the rest', () => {
  const s = memory(JSON.stringify(seeded('p1', 3)))
  const entries = Array.from({ length: 10 }, (_, i) => entry(`lucide:i${i}`))
  const res = saveGroupIcons(entries, { projectId: 'p1', limit: 8, storage: s, ...fixed })
  assert.deepEqual(res, { ok: true, saved: 5, skipped: 5, reason: '' })
  const mine = readCustomIcons(s).filter((r) => r.projectId === 'p1')
  assert.equal(mine.length, 8)
  assert.deepEqual(mine.slice(0, 5).map((r) => r.base), ['i0', 'i1', 'i2', 'i3', 'i4'])
})

test('save: a full project refuses and writes nothing', () => {
  const stored = JSON.stringify(seeded('p1', 8))
  const s = memory(stored)
  const res = saveGroupIcons([entry('lucide:a')], { projectId: 'p1', limit: 8, storage: s, ...fixed })
  assert.deepEqual(res, { ok: false, saved: 0, skipped: 1, reason: 'full' })
  assert.equal(s.getItem(CUSTOM_KEY), stored)
})

test("save: another project's icons do not use up room", () => {
  const s = memory(JSON.stringify(seeded('other', 8)))
  const res = saveGroupIcons([entry('lucide:a')], { projectId: 'p1', limit: 8, storage: s, ...fixed })
  assert.equal(res.saved, 1)
})

test('save: Pro lifts the cap', () => {
  const s = memory(JSON.stringify(seeded('p1', 8)))
  const entries = Array.from({ length: 12 }, (_, i) => entry(`lucide:i${i}`))
  const res = saveGroupIcons(entries, { projectId: 'p1', isPro: true, limit: 8, storage: s, ...fixed })
  assert.deepEqual(res, { ok: true, saved: 12, skipped: 0, reason: '' })
})

test('save: a refused write reports "storage" and saves nothing', () => {
  const s = { getItem: () => null, setItem() { throw new Error('quota') } }
  const res = saveGroupIcons([entry('lucide:a')], { projectId: 'p1', limit: 8, storage: s, ...fixed })
  assert.deepEqual(res, { ok: false, saved: 0, skipped: 1, reason: 'storage' })
})

test('save: an empty list is not a refusal', () => {
  const res = saveGroupIcons([], { projectId: 'p1', limit: 8, storage: memory(), ...fixed })
  assert.deepEqual(res, { ok: false, saved: 0, skipped: 0, reason: '' })
})
