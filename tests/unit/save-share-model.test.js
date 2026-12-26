import { test } from 'node:test'
import { droppedRamp } from '../../src/utils/projectTints.js'
import assert from 'node:assert/strict'
import { asksFirst, hasPart, placePanel, replaceQuestion } from '../../src/components/save-share/saveShareModel.js'

test('only a project that was not opened here, with something to replace, is asked about', () => {
  assert.equal(asksFirst({ own: true, replaced: ['palette'] }), false)
  assert.equal(asksFirst({ own: false, replaced: [] }), false)
  assert.equal(asksFirst({ own: false, replaced: ['palette'] }), true)
  assert.equal(asksFirst(null), false)
})

test('the question names everything the plan replaces', () => {
  assert.equal(replaceQuestion({ replaced: ['palette'] }).confirm, 'Replace palette')
  const two = replaceQuestion({ replaced: ['palette', 'font pair'] })
  assert.equal(two.before, 'Replace the palette and font pair in ')
  assert.equal(two.confirm, 'Replace and save')
})

test('a missing design holds no part', () => {
  assert.equal(hasPart(undefined, 'palette'), false)
  assert.equal(hasPart({}, 'gradient'), false)
})

test('the popover sits under its button, or at the screen edge', () => {
  const view = { width: 1440, height: 900 }
  const anchor = { bottom: 100, right: 1424 }
  assert.equal(placePanel({ anchor, width: 340, view }).right, 16)
  assert.equal(placePanel({ anchor, width: 340, view }).top, 108)
  assert.equal(placePanel({ anchor, width: 340, view, place: 'screen-edge' }).right, 8)
  assert.equal(placePanel({ anchor: { bottom: 100, right: 500 }, width: 340, view: { width: 768, height: 900 } }).right, 16)
})

test('a new tint set that would push out the oldest one asks first, and names it', () => {
  const ramp = (from) => ({ from, scale: Array(11).fill('#808080'), curve: 0 })
  const full = Array.from({ length: 24 }, (_, i) => ramp(`#0000${(16 + i).toString(16)}`))
  const project = { keptTints: { ramps: full } }
  const withNew = { keptTints: { ramps: [...full.slice(1), ramp('#ff5a36')] } }
  assert.equal(droppedRamp(project, withNew).from, '#000010')
  // Taking one out by hand, changing nothing, or having room asks nothing.
  assert.equal(droppedRamp(project, { keptTints: { ramps: full.slice(1) } }), null)
  assert.equal(droppedRamp(project, project), null)
  assert.equal(droppedRamp({ keptTints: { ramps: full.slice(1) } }, withNew), null)

  const plan = { own: true, replaced: ['kept tints'], dropped: full[0] }
  assert.equal(asksFirst(plan), true)
  assert.match(replaceQuestion(plan).after, /removes the oldest, #000010/)
  assert.equal(asksFirst({ ...plan, dropped: null }), false)
})

test('placed at the screen edge it ignores the button: 8 in on computers, 16 on tablets', () => {
  const anchor = { bottom: 100, right: 600 }
  const at = (width) => placePanel({ anchor, width: 340, view: { width, height: 900 }, place: 'screen-edge' })
  assert.deepEqual(at(1440), { top: 108, right: 8, maxHeight: 784 })
  assert.equal(at(1200).right, 8)
  assert.equal(at(1199).right, 16)
  assert.equal(at(768).right, 16)
})
