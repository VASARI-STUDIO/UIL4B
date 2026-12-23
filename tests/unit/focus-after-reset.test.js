import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { focusAfterReset } from '../../src/utils/focusAfterReset.js'

/** Presses the reset with `event` on a screen whose pointer is coarse or not. */
function press(event, coarse = false) {
  let focused = null
  const node = (name) => ({
    hasAttribute: () => false,
    setAttribute: () => {},
    focus: (options) => { focused = [name, options.preventScroll] },
  })
  globalThis.window = { matchMedia: () => ({ matches: coarse }) }
  globalThis.document = { querySelector: node }
  focusAfterReset(event, { field: 'field', landing: 'count' })
  delete globalThis.window
  delete globalThis.document
  return focused
}

test('a keyboard or mouse reset goes on to the search field', () => {
  assert.deepEqual(press({ detail: 0, nativeEvent: {} }, true), ['field', false])
  assert.deepEqual(press({ detail: 1, nativeEvent: { pointerType: 'mouse' } }), ['field', false])
  assert.deepEqual(press({ detail: 1, nativeEvent: {} }), ['field', false])
})

test('a touch reset lands on the count without scrolling, so no keyboard opens', () => {
  assert.deepEqual(press({ detail: 1, nativeEvent: { pointerType: 'touch' } }), ['count', true])
  assert.deepEqual(press({ detail: 1, nativeEvent: {} }, true), ['count', true])
})

test('every nothing-found reset with a search field uses it', () => {
  for (const file of ['pages/FontGallery.jsx', 'pages/PaletteGallery.jsx', 'pages/GradientGallery.jsx', 'pages/ButtonLibrary.jsx', 'pages/PromptLibrary.jsx', 'components/FontBrowseDialog.jsx', 'components/tools-map/ToolsMap.jsx']) {
    assert.ok(readFileSync(new URL(`../../src/${file}`, import.meta.url), 'utf8').includes('focusAfterReset(event,'), file)
  }
})
