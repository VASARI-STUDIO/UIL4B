import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyAdjust } from '../../src/utils/colors.js'
import { persistedPalette, readSavedPalette } from '../../src/utils/paletteAdjust.js'
import { reconcileStudioPalette, studioBaseColours } from '../../src/utils/studioPalette.js'
import { replaceColour, noteChange, pendingChanges, restoredPalette, savePlan } from '../../src/utils/kitEdits/colourChange.js'
import { createKitEditStore } from '../../src/utils/kitEdits/store.js'

const RAW = ['#2563EB', '#16A34A', '#F59E0B', '#DC2626', '#FAFAF9', '#0F172A']
const NEW = '#7C3AED'
const swapped = (list) => list.map((c, i) => (i === 1 ? NEW : c))
const lensed = (adjust) => ({ ...persistedPalette(RAW, adjust), base: RAW[0], harmony: 'auto', extraColors: RAW.slice(5) })

for (const adjust of [{ h: 0, s: 0, b: 0, temp: 0 }, { h: 12, s: -20, b: 8, temp: 0 }]) {
  test(`one colour changes and the others stay, both tools reopening on it (lens ${adjust.h})`, () => {
    const before = lensed(adjust)
    const next = replaceColour(before, before.colors[1], NEW)
    const want = before.colors.map((c, i) => (i === 1 ? NEW : c.toUpperCase()))
    assert.deepEqual(next.colors, want)
    const board = readSavedPalette(next)
    assert.deepEqual(applyAdjust(board.colors, board.adjust).map((c) => c.toUpperCase()), want)
    assert.deepEqual(applyAdjust(studioBaseColours(next), reconcileStudioPalette(next).globalAdjust).map((c) => c.toUpperCase()), want)
  })
}

test('changing the base colour moves only the base', () => {
  const before = lensed({ h: 0, s: 0, b: 0, temp: 0 })
  const next = replaceColour(before, RAW[0], NEW)
  assert.equal(next.base, NEW)
  assert.deepEqual(studioBaseColours(next), [NEW, ...RAW.slice(1)])
})

test('a colour the palette does not own changes nothing', () => {
  assert.equal(replaceColour(lensed({}), '#123456', NEW), null)
})

test('changes chain from the first colour and vanish when put back', () => {
  const one = noteChange([], RAW[1], NEW)
  assert.deepEqual(noteChange(one, NEW, '#000000'), [{ from: RAW[1], to: '#000000' }])
  assert.deepEqual(noteChange(one, NEW, RAW[1]), [])
})

test('saving writes only the changed colour, and says when the old one has gone', () => {
  const saved = { colors: ['#111111', ...RAW.slice(1)] }
  const plan = savePlan(saved, [{ from: RAW[1], to: NEW }])
  assert.deepEqual(plan.palette.colors, ['#111111', NEW, ...RAW.slice(2)])
  assert.deepEqual(plan.missing, [])
  const gone = savePlan(saved, [{ from: '#ABCDEF', to: NEW }])
  assert.equal(gone.changed, 0)
  assert.deepEqual(gone.missing, [{ from: '#ABCDEF', to: NEW }])
})

test('a change stays unsaved until the saved project has it', () => {
  const open = { colors: swapped(RAW), colourChanges: [{ from: RAW[1], to: NEW }] }
  assert.equal(pendingChanges(open, { colors: RAW }).length, 1)
  assert.equal(pendingChanges(open, { colors: swapped(RAW) }).length, 0)
  assert.equal(pendingChanges(open, null).length, 1)
})

test('a colour change is one undo step however many times the picker moved', () => {
  const store = createKitEditStore({ getSlots: () => null })
  let at = 'a'
  for (const [from, to] of [['a', 'b'], ['b', 'c']]) {
    at = to
    store.record({ undo: () => { at = from }, redo: () => { at = to } }, 'colour:1')
  }
  assert.equal(store.undo(), true)
  assert.equal(at, 'a')
  assert.equal(store.canUndo(), false)
  store.redo()
  assert.equal(at, 'c')
})

test('every role is pinned to its colour, so a later rebuild from the base cannot regenerate the others', () => {
  const next = replaceColour(lensed({ h: 0, s: 0, b: 0, temp: 0 }), RAW[1], NEW)
  assert.deepEqual(next.overrides, { 0: '#2563EB', 1: '#7C3AED', 2: '#F59E0B', 3: '#DC2626', 4: '#FAFAF9' })
})

test('a colour step leaves the history with its window, so it cannot write over a newer palette', () => {
  const store = createKitEditStore()
  const before = lensed({ h: 0, s: 0, b: 0, temp: 0 })
  const after = replaceColour(before, before.colors[1], NEW)
  let palette = after
  const step = (to, from) => () => { const next = restoredPalette(palette, to, from, 1); if (!next) return false; palette = next; return true }
  store.record({ undo: step(before, after), redo: step(after, before) }, 'colour:1')
  store.dropRecorded() // the window closes
  const newer = replaceColour(after, after.colors[3], '#000000') // the palette changes elsewhere
  palette = newer
  assert.equal(store.undo(), false)
  assert.equal(palette, newer)
  assert.equal(store.canRedo(), false)
})

test('an open window undoes one colour among newer ones, and leaves a colour changed since', () => {
  const before = lensed({ h: 0, s: 0, b: 0, temp: 0 })
  const after = replaceColour(before, before.colors[1], NEW)
  const elsewhere = replaceColour(after, after.colors[3], '#000000')
  const undone = restoredPalette(elsewhere, before, after, 1)
  assert.deepEqual([undone.colors[1], undone.colors[3]], [before.colors[1], '#000000'])
  // the same colour changed again, here or in another place: nothing to undo
  assert.equal(restoredPalette(replaceColour(after, NEW, '#111111', 1), before, after, 1), null)
  const moved = { ...after, colors: [NEW, after.colors[0], ...after.colors.slice(2)] }
  assert.equal(restoredPalette(moved, before, after, 1), null)
})
