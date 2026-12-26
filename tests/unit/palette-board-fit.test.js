// How the Palette rows share a tablet or phone's height, and how many stay above the picker.
import test from 'node:test'
import assert from 'node:assert/strict'
import { boardFit, pickerFit } from '../../src/components/palette/board/boardFit.js'

test('a row is never taller than 72, or 96 with two or three colours', () => {
  assert.equal(boardFit({ space: 800, count: 5 }).rh, 72)
  assert.equal(boardFit({ space: 800, count: 3 }).rh, 96)
})

test('the picture goes before a row falls under 48', () => {
  const fit = boardFit({ space: 300, count: 5 })
  assert.equal(fit.rh, 60)
  assert.equal(fit.picture, false)
})

test('ten rows that do not fit stay 44 tall and the list scrolls to the last pixel of space', () => {
  const fit = boardFit({ space: 400, count: 10 })
  assert.deepEqual([fit.rh, fit.height, fit.scroll, fit.picture], [44, 400, true, false])
})

test('ten rows that miss by a few pixels fit when the bottom buttons tighten', () => {
  const fit = boardFit({ space: 432, count: 10 })
  assert.deepEqual([fit.rh, fit.height, fit.tight, fit.scroll], [44, 440, true, false])
  assert.equal(boardFit({ space: 420, count: 10 }).tight, undefined)
})

test('rows stay 48 or more while a colour is being edited', () => {
  assert.equal(boardFit({ space: 200, count: 5, panel: true }).rh, 48)
})

test('the edited row is scrolled into the rows left above the picker', () => {
  for (const viewport of [568, 600, 664, 844]) {
    for (let picked = 0; picked < 5; picked += 1) {
      const fit = pickerFit({ viewport, top: 52, rh: 48, count: 5, picked })
      assert.ok(fit.scrollTop <= picked * 48, 'its top is in view')
      assert.ok(fit.scrollTop + fit.height >= (picked + 1) * 48, 'its bottom is in view')
      assert.equal(52 + fit.height + fit.sheet, viewport, 'the sheet takes the rest')
    }
  }
})
