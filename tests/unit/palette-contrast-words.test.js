import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// The swatch is the ground and the words name the ink: "8.6:1 with light text".
const source = readFileSync(new URL('../../src/pages/PaletteBuilder.jsx', import.meta.url), 'utf8')

test('a swatch ratio is read with the text colour, in every place it is written', () => {
  assert.doesNotMatch(source, /\bon \$?\{inkWord\}/)
  assert.equal(source.match(/with \$?\{inkWord\}/g)?.length, 3)
})
