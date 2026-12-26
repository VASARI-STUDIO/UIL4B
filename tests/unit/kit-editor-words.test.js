// Edit mode's words screen, the parts with no DOM: one undo step per field focus, words sent to the frame as data, the stage's page
// header drawn from pageCounts, and which pages count as Edited.
// MUTATIONS (each must fail the test named after it):
//   - editorModel placeholderFor(): return field.fallback only (ignore the live words) -> "a placeholder shows what the page draws..."
//   - editorModel emptyLineWords(): drop `shape === 'sample'` (always fall back to field.fallback) -> same test (the project case gets a wrong line)
//   - store commit(): drop the `group && top && top.group === group` join   -> "typing three letters is one undo step"
//   - editorModel echoText(): send `{ ...textMessage(id, text), html: text }` or wrap the text in markup -> "words reach the frame as data only"
//   - editorModel stageHeading(): build the number from the index instead of counts.number -> "the stage heading reads its folio from pageCounts"
//   - editorModel pageEdited(): drop the `s.brand !== 'name'` test          -> "the shared name does not make every page Edited"
import test from 'node:test'
import assert from 'node:assert/strict'
import { createKitEditStore } from '../../src/utils/kitEdits/store.js'
import { pageCounts } from '../../src/utils/kitEdits/pageCounts.js'
import { echoText, emptyLineWords, liveDefault, pageEdited, placeholderFor, stageHeading } from '../../src/utils/kitEdits/editorModel.js'
import { FRAME_TAG } from '../../src/utils/kitEdits/frameBridge.js'

const KIT = '45-uil4b'
const reg = {
  kit: KIT,
  pages: ['cover', 'about', 'palette'],
  slots: {
    'all.name': { default: 'UI L4B', limit: 24, pages: [0, 1, 2], shapes: 3, brand: 'name' },
    'palette.text-b2': { default: 'White', limit: 7, pages: [2], shapes: 3, brand: 'colour' },
  },
}
const getSlots = (k) => (k === KIT ? reg : null)

async function ready() {
  const store = createKitEditStore({ projectId: 'p1', storage: null, getSlots, preload: async (k) => getSlots(k) })
  await store.prepare(KIT)
  return store
}

test('typing three letters is one undo step', async () => {
  const store = await ready()
  for (const w of ['S', 'Sa', 'San']) store.setText(KIT, 'palette.text-b2', w, 'g1')
  assert.equal(store.editsFor(KIT).text['palette.text-b2'], 'San')
  store.undo()
  assert.equal(store.editsToSend(KIT), undefined)
  assert.equal(store.canUndo(), false)
  store.setText(KIT, 'palette.text-b2', 'Ink', 'g2') // a new focus is a new step
  assert.equal(store.canUndo(), true)
})

test('words reach the frame as data only', () => {
  const sent = []
  const win = { postMessage: (m) => sent.push(m) }
  const evil = '<img src=x onerror=alert(1)>'
  echoText(win, 'palette.text-b2', evil)
  assert.equal(sent.length, 1)
  assert.deepEqual(sent[0], { tag: FRAME_TAG, t: 'text', id: 'palette.text-b2', text: evil })
})

test('the stage heading reads its folio from pageCounts', () => {
  const counts = pageCounts(KIT, { pages: { order: [], off: ['about'] } }, 'sample', { reg })
  assert.equal(stageHeading(counts, 'palette', 'Colours', true), '2 Colours · Edited')
  assert.equal(stageHeading(counts, 'about', 'About', false, true), 'About · Off')
})

test('the shared name does not make every page Edited', () => {
  const edits = { text: { 'all.name': 'Sandbar' }, pages: { order: [], off: [] } }
  for (const p of reg.pages) assert.equal(pageEdited(reg, edits, p), false)
  const own = { text: { 'palette.text-b2': 'Sand' }, pages: { order: [], off: [] } }
  assert.equal(pageEdited(reg, own, 'palette'), true)
  assert.equal(pageEdited(reg, own, 'about'), false)
})

test('a placeholder shows what the page draws, else the registry word, and the empty line only says what is true', () => {
  const f = { id: 'a.name', ids: ['a.name', 'b.name'], fallback: 'UI L4B' }
  assert.equal(placeholderFor(f, { 'a.name': 'Kerbside' }), 'Kerbside')
  assert.equal(placeholderFor(f, { 'b.name': 'Kerbside' }), 'Kerbside', 'a shared field reads any slot it covers')
  assert.equal(placeholderFor(f, { other: 'x' }), 'UI L4B')
  assert.equal(placeholderFor(f, null), 'UI L4B')
  assert.equal(liveDefault(f, { 'a.name': '' }), '')
  assert.equal(emptyLineWords(f, { 'a.name': 'Kerbside' }, 'project'), 'Kerbside')
  assert.equal(emptyLineWords(f, {}, 'project'), '', 'a slot the page does not draw gets no Left empty line')
  assert.equal(emptyLineWords(f, null, 'sample'), 'UI L4B', 'the sample page draws the registry words')
})
