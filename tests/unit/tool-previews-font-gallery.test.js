import test from 'node:test'
import assert from 'node:assert/strict'
import { fontCss } from '../../src/components/tool-previews/font-gallery/model.js'

test('the selected face and only its valid weight are exported', () => {
  const font = { family: 'IBM Plex Sans', variants: [400, 600] }
  const normal = fontCss(font, '"IBM Plex Sans", sans-serif', 400)
  const changed = fontCss(font, '"IBM Plex Sans", sans-serif', 600)
  assert.match(normal, /family=IBM%20Plex%20Sans:wght@400/)
  assert.match(changed, /family=IBM%20Plex%20Sans:wght@600/)
  assert.match(changed, /font-weight: 600;/)
  assert.match(changed, /font-family: "IBM Plex Sans", sans-serif;/)
  assert.match(changed, /font-style: normal;/)
  assert.throws(() => fontCss(font, 'sans-serif', 900), /weight/)
  assert.notEqual(normal, changed)
})
