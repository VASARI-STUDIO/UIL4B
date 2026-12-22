import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clearLabel, clearPhrase } from '../../src/components/library/clearReset.js'

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8')

test('the reset names only what is narrowing the list', () => {
  assert.equal(clearLabel('inter', false), 'Clear search')
  assert.equal(clearLabel('', true), 'Clear filters')
  assert.equal(clearLabel('inter', true), 'Clear search and filters')
  assert.equal(clearLabel('   ', true), 'Clear filters')
  assert.equal(clearPhrase('inter', false), 'clear the search')
  assert.equal(clearPhrase('inter', true), 'clear the search and filters')
})

test('every page with a search and filters asks the helper', () => {
  for (const file of [
    'pages/FontGallery.jsx', 'pages/ButtonLibrary.jsx', 'pages/PromptLibrary.jsx',
    'components/FontBrowseDialog.jsx', 'components/tools-map/ToolsMap.jsx',
  ]) assert.match(read(file), /clearLabel\((query|search|q), /, file)
})
