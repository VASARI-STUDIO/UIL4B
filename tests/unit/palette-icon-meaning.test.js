import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8')
const page = read('pages/PaletteBuilder.jsx')

const board = (name) => read(`components/palette/board/${name}`)

test('on the Palette page the sliders icon means "edit this colour" and nothing else', () => {
  // The colour menu's Edit row, the column's Edit button and the mark beside a row's name, which opens the same panel.
  assert.deepEqual(page.match(/row\([^)\n]*'sliders-horizontal'|'sliders-horizontal'/g), ["row('edit', 'Edit colour', 'sliders-horizontal'"])
  const columns = board('BoardColumns.jsx')
  assert.equal(columns.match(/sliders-horizontal/g)?.length, 2)
  assert.match(columns, /tool\('sliders-horizontal', `Edit \$\{role\}`/)
  assert.doesNotMatch(page, /IcoSliders|overflowIcon/)
})

test('Adjust all is named in words, so it never borrows the sliders icon', () => {
  assert.match(board('PhoneBar.jsx'), />Adjust all<\/button>/)
  for (const name of ['PhoneBar.jsx', 'BoardDock.jsx', 'BoardToolbar.jsx', 'BoardExplore.jsx']) assert.doesNotMatch(board(name), /sliders-horizontal/, name)
  assert.match(board('icons.js'), /'sliders-horizontal':/)
})
