import { test } from 'node:test'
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
