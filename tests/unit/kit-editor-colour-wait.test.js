import test from 'node:test'
import assert from 'node:assert/strict'
import { colourWait } from '../../src/utils/kitEdits/editorModel.js'

const COLOURS = [{ id: 'colours/text' }, { id: 'colours/text2' }]
const at = (status, more) => ({ wanted: true, status, onColourPage: true, ...more })

test('the colour fields wait while the page that names them is on its way', () => {
  for (const status of ['idle', 'loading', 'ok']) assert.equal(colourWait(COLOURS, null, at(status)), 'loading')
  assert.equal(colourWait(COLOURS, { 'cover/text': 'Hello' }, at('ok')), 'loading')
})

test('the wait ends when the page can’t be drawn, never stays on loading', () => {
  for (const status of ['unavailable', 'upgrade', 'error']) assert.equal(colourWait(COLOURS, null, at(status)), 'none')
  assert.equal(colourWait(COLOURS, null, at('ok', { onColourPage: false })), 'none')
  assert.equal(colourWait(COLOURS, null, at('idle', { wanted: false })), 'none')
})

test('names the page has reported show at once, also while it redraws or fails', () => {
  for (const status of ['ok', 'loading', 'unavailable']) assert.equal(colourWait(COLOURS, { 'colours/text2': 'Moss' }, at(status)), '')
  assert.equal(colourWait([], null, at('loading')), '')
})
