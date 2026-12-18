// The Edit mode stage's bridge: what the app accepts from the frame, what it sends, and the document the frame gets.
// MUTATIONS (each must fail the test named after it):
//   - readFrameMessage: drop the defaults length test (the limitOf check)    -> "the defaults message keeps known slots..."
//   - readFrameMessage: drop the typeof row[1] or isSlot test in defaults    -> same test
//   - BRIDGE_SOURCE: remove sendDefaults() or move it after ready            -> same test
//   - readFrameMessage: drop the `event.source !== frameWindow` check      -> "a message from another window is ignored"
//   - readFrameMessage: drop the `isSlot(d.id)` check                       -> "an id the registry does not list is ignored"
//   - editorDoc: allow-list 'unsafe-inline' scripts (drop the nonce)        -> "the document lets only the bridge script run"
//   - readFrameMessage: accept any string as a swatch colour (drop the hex test) -> "swatch colours are hex only, for known slots"
//   - textMessage: build markup (`<b>${text}</b>`)                          -> "words travel as data"
import test from 'node:test'
import assert from 'node:assert/strict'
import { BRIDGE_SOURCE, EDITOR_FRAME_SANDBOX, FRAME_TAG, editorDoc, newNonce, readFrameMessage, textMessage } from '../../src/utils/kitEdits/frameBridge.js'

const win = {}
const isSlot = (id) => id === 'palette.text-b'
const msg = (data, source = win) => ({ source, data })

test('a message from another window is ignored', () => {
  assert.equal(readFrameMessage(msg({ tag: FRAME_TAG, t: 'click', id: 'palette.text-b' }, {}), win, isSlot), null)
  assert.deepEqual(readFrameMessage(msg({ tag: FRAME_TAG, t: 'click', id: 'palette.text-b' }), win, isSlot), { t: 'click', id: 'palette.text-b' })
})

test('a wrong shape is ignored', () => {
  for (const data of [null, 'x', { t: 'click', id: 'palette.text-b' }, { tag: 'other', t: 'click', id: 'palette.text-b' }, { tag: FRAME_TAG, t: 'eval', id: 'palette.text-b' },
    { tag: FRAME_TAG, t: 'rect', id: 'palette.text-b', x: 'a', y: 0, w: 1, h: 1 }, { tag: FRAME_TAG, t: 'rect', id: 'palette.text-b', x: 0, y: 0, w: -1, h: 1 }]) {
    assert.equal(readFrameMessage(msg(data), win, isSlot), null)
  }
})

test('an id the registry does not list is ignored', () => {
  assert.equal(readFrameMessage(msg({ tag: FRAME_TAG, t: 'hover', id: '__proto__' }), win, isSlot), null)
  assert.equal(readFrameMessage(msg({ tag: FRAME_TAG, t: 'click', id: ['palette.text-b'] }), win, isSlot), null)
})

test('words travel as data', () => {
  const m = textMessage('palette.text-b', '<img src=x onerror=alert(1)>')
  assert.equal(m.text, '<img src=x onerror=alert(1)>')
  assert.deepEqual(Object.keys(m).sort(), ['id', 't', 'tag', 'text'])
})

test('the document lets only the bridge script run, and the frame is never same-origin', () => {
  const html = '<html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"></head><body><section class="pg"></section></body></html>'
  const nonce = newNonce()
  const doc = editorDoc(html, 'a{}', nonce)
  assert.match(doc, new RegExp(`script-src 'nonce-${nonce}'`))
  assert.match(doc, new RegExp(`<script nonce="${nonce}">`))
  assert.equal((doc.match(/<script/g) || []).length, 1)
  assert.doesNotMatch(doc, /unsafe-inline'[^"]*script-src 'unsafe/)
  assert.equal(editorDoc('<html><head></head><body></body></html>', '', nonce), '', 'no CSP meta to swap: fail closed')
  assert.equal(EDITOR_FRAME_SANDBOX, 'allow-scripts')
  assert.ok(!BRIDGE_SOURCE.includes('</script'))
  assert.ok(!BRIDGE_SOURCE.includes('innerHTML'))
})

test('swatch colours are hex only, for known slots', () => {
  const m = readFrameMessage(msg({ tag: FRAME_TAG, t: 'swatches', list: [['palette.text-b', '#2F6F5E'], ['palette.text-b', 'red;background:url(x)'], ['other', '#000000'], 'x'] }), win, isSlot)
  assert.deepEqual(m, { t: 'swatches', list: [['palette.text-b', '#2f6f5e']] })
  assert.equal(readFrameMessage(msg({ tag: FRAME_TAG, t: 'swatches', list: 'no' }), win, isSlot), null)
})

test('the defaults message keeps known slots with words within their limit, and drops the rest', () => {
  const limitOf = (id) => (id === 'palette.text-b' ? 10 : 0)
  const row = (list) => readFrameMessage(msg({ tag: FRAME_TAG, t: 'defaults', list }), win, isSlot, limitOf)
  assert.deepEqual(row([['palette.text-b', 'Muted Botanica']]), { t: 'defaults', list: [] }, 'over the slot limit is dropped')
  assert.deepEqual(row([['palette.text-b', 'Raw Terraz'], ['palette.text-b', 42], ['other', 'x'], ['palette.text-b', ''], 'x']), { t: 'defaults', list: [['palette.text-b', 'Raw Terraz']] })
  assert.equal(readFrameMessage(msg({ tag: FRAME_TAG, t: 'defaults', list: [['palette.text-b', 'Sand']] }, {}), win, isSlot, limitOf), null, 'another window is ignored')
  assert.equal(readFrameMessage(msg({ tag: FRAME_TAG, t: 'defaults', list: 'no' }), win, isSlot, limitOf), null)
  assert.ok(BRIDGE_SOURCE.includes('sendDefaults();\n  send({ t: \'ready\' })'), 'the frame sends defaults once, just before ready')
})
