import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// The colour is the ground and the words name the ink: "White text 8.6:1".
const read = (file) => readFileSync(new URL(`../../src/${file}`, import.meta.url), 'utf8')
const source = read('pages/PaletteBuilder.jsx')
const board = read('components/palette/board/BoardColumns.jsx')

test('a swatch ratio is read with the text colour, in every place it is written', () => {
  assert.doesNotMatch(source, /\bon \$?\{inkWord\}/)
  assert.match(board, /\{ink === '#000000' \? 'Black' : 'White'\} <span className="pal-ct-w">text<\/span>/)
  assert.doesNotMatch(board, /\bon (black|white|\$?\{)/i)
})
