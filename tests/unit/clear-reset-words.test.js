import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clearLabel, clearPhrase, noFamilyReason } from '../../src/components/library/clearReset.js'

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8')

test('the reset names only what is narrowing the list', () => {
  assert.equal(clearLabel('inter', false), 'Clear search')
  assert.equal(clearLabel('', true), 'Clear filters')
  assert.equal(clearLabel('inter', true), 'Clear search and filters')
  assert.equal(clearLabel('   ', true), 'Clear filters')
  assert.equal(clearPhrase('inter', false), 'clear the search')
  assert.equal(clearPhrase('inter', true), 'clear the search and filters')
})

// Source text only: it pins that each page passes its own search and filter state
// to the helper. Font Gallery and Tools are also pressed in the browser specs.
test('every page with a search and filters asks the helper', () => {
  for (const [file, call] of [
    ['pages/FontGallery.jsx', "clearLabel(query, category !== 'all' || activeStyle !== 'any')"],
    ['pages/PaletteGallery.jsx', "clearLabel(query, group !== 'all' || mood !== 'all')"],
    ['pages/GradientGallery.jsx', "clearLabel(rawQuery, tag !== 'all' || !types.includes('all'))"],
    ['pages/ButtonLibrary.jsx', "clearLabel(query, role !== 'all')"],
    ['pages/PromptLibrary.jsx', "clearLabel(search, access !== 'all' || listCat !== null)"],
    ['components/FontBrowseDialog.jsx', "clearLabel(query, category !== 'all')"],
    ['components/tools-map/ToolsMap.jsx', 'clearLabel(q, Boolean(category))'],
  ]) assert.ok(read(file).includes(call), `${file} calls ${call}`)
})

test('an empty family list names the category that is hiding matches', () => {
  assert.equal(noFamilyReason(' Lora ', 'Mono'), 'No Mono family contains “Lora”.')
  assert.equal(noFamilyReason('Lora', undefined), 'Nothing in the loaded catalogue contains “Lora”.')
  assert.equal(noFamilyReason('', 'Mono'), 'Nothing in the loaded catalogue is in this category.')
  assert.ok(read('components/FontBrowseDialog.jsx').includes('noFamilyReason(query, CATS.find('))
})
