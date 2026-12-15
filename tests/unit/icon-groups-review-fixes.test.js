// ICON GROUPS: THE LOGIC BEHIND THE REVIEW FIXES.
//
//   glyph cache      a name an answered batch left out is not cached as loaded, so the next ask fetches it
//   copy allowance   copying from the groups page is never capped
//   stroke control   the group's weight control follows the one capability model, not a pack list
//
// MUTATIONS (each one turns a test below red):
//   iconGroupGlyphs.js loadGroupGlyphs: delete ASKED only `if (!ok)`          -> "a name left out of an answered batch"
//   iconGroupGlyphs.js missingGlyphs: always return 0                         -> "missingGlyphs counts ..."
//   iconGroupCaps.js groupStrokable returns true for every glyph              -> "a group of fill icons"
//   iconGroupCaps.js groupStrokable skips the likelyKind stand-in             -> "before the artwork arrives"
//   IconGroups.jsx brings GROUP_STYLE_PACKS back                              -> "the page asks the capability model"
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadGroupGlyphs, glyphFor, missingGlyphs, resetGroupGlyphs } from '../../src/utils/iconGroupGlyphs.js'
import { groupStrokable } from '../../src/utils/iconGroupCaps.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

// ── Glyph cache ─────────────────────────────────────────────────────────────

const BODY = '<path stroke="currentColor" stroke-width="2" d="M0 0"/>'

// Answers 200 with a body for every requested name except those in `leaveOut`.
function answering(leaveOut = []) {
  const asked = []
  const fetchImpl = async (url) => {
    const names = (new URL(url).searchParams.get('icons') || '').split(',').filter(Boolean)
    asked.push(names)
    const icons = Object.fromEntries(names.filter((n) => !leaveOut.includes(n)).map((n) => [n, { body: BODY }]))
    return { ok: true, json: async () => ({ width: 24, height: 24, icons, aliases: {} }) }
  }
  return { asked, fetchImpl }
}

test('a name left out of an answered batch is asked for again on the next load', async () => {
  resetGroupGlyphs()
  const plan = new Map([['lucide', ['present', 'absent']]])
  const first = answering(['absent'])
  assert.equal(await loadGroupGlyphs(plan, { fetchImpl: first.fetchImpl }), true, 'the batch was answered')
  assert.ok(glyphFor('lucide:present'), 'the name that came back is cached')
  assert.equal(glyphFor('lucide:absent'), null, 'the name that did not is not')

  // A later visit: the service now has it. Only the missing name is requested, and it lands.
  const second = answering([])
  await loadGroupGlyphs(plan, { fetchImpl: second.fetchImpl })
  assert.deepEqual(second.asked, [['absent']], 'only the name still missing was requested')
  assert.ok(glyphFor('lucide:absent'), 'the retry cached it')
  resetGroupGlyphs()
})

test('a name that did arrive is not requested again', async () => {
  resetGroupGlyphs()
  const plan = new Map([['lucide', ['a', 'b']]])
  const one = answering()
  await loadGroupGlyphs(plan, { fetchImpl: one.fetchImpl })
  const two = answering()
  await loadGroupGlyphs(plan, { fetchImpl: two.fetchImpl })
  assert.equal(two.asked.length, 0, 'a cached glyph was requested again')
  resetGroupGlyphs()
})

test('missingGlyphs counts the names in a plan that have no body', async () => {
  resetGroupGlyphs()
  const plan = new Map([['lucide', ['present', 'absent']], ['tabler', ['other']]])
  assert.equal(missingGlyphs(plan), 3, 'nothing loaded yet')
  await loadGroupGlyphs(plan, { fetchImpl: answering(['absent']).fetchImpl })
  assert.equal(missingGlyphs(plan), 1)
  assert.equal(missingGlyphs(new Map()), 0)
  assert.equal(missingGlyphs(null), 0)
  resetGroupGlyphs()
})

// ── Copy allowance ──────────────────────────────────────────────────────────

test('copying an icon from the groups page is not capped', () => {
  const page = read('src/pages/IconGroups.jsx')
  assert.doesNotMatch(page, /copyLimitReached|bumpCopyCount|icon-copies/, 'a copy is checked against a daily allowance')
})

// ── Stroke control ──────────────────────────────────────────────────────────

const LINE = { body: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M5 12h14"/></g>', width: 24, height: 24 }
const FILL = { body: '<path fill="currentColor" d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/>', width: 24, height: 24 }

test('a group with a line-drawn icon offers the stroke control', () => {
  const glyphs = { 'lucide:a': LINE, 'mdi:b': FILL }
  assert.equal(groupStrokable(['lucide:a', 'mdi:b'], (r) => glyphs[r] || null), true)
})

test('a group of fill icons does not', () => {
  const glyphs = { 'mdi:a': FILL, 'mdi:b': FILL }
  assert.equal(groupStrokable(['mdi:a', 'mdi:b'], (r) => glyphs[r] || null), false)
})

test('the artwork decides, not the pack name', () => {
  // A line pack's icon that arrives drawn with fills has no line to change.
  assert.equal(groupStrokable(['lucide:a'], () => FILL), false)
  // A fill pack's icon that arrives drawn with lines has one.
  assert.equal(groupStrokable(['mdi:a'], () => LINE), true)
})

test('before the artwork arrives the pack is the stand-in, so the toolbar does not change shape', () => {
  assert.equal(groupStrokable(['lucide:a'], () => null), true)
  assert.equal(groupStrokable(['mdi:a'], () => null), false)
  assert.equal(groupStrokable([], () => null), false)
})

test('the page asks the capability model, not a list of packs of its own', () => {
  const page = read('src/pages/IconGroups.jsx')
  assert.doesNotMatch(page, /GROUP_STYLE_PACKS/)
  assert.match(page, /groupStrokable\(/)
})
