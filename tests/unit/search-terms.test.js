import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TOOL_ENTRIES, queryCommandIndex } from '../../src/data/toolIndex.js'
import { SEARCH_PAGES, editDistance } from '../../src/data/searchTerms.js'

const tools = TOOL_ENTRIES.filter((tool) => !tool.soon)
const ids = (query) => {
  const hit = queryCommandIndex(query, { tools, actions: SEARCH_PAGES })
  return [...hit.tools, ...hit.actions].map((item) => item.id)
}

test('a small typo still finds the tool', () => {
  assert.equal(ids('contarst')[0], 'contrast')
  assert.equal(ids('gradiant')[0], 'gradient')
  assert.equal(ids('pallete')[0], 'palette')
  assert.equal(editDistance('contarst', 'contrast'), 1)
})

test('everyday words lead to the page that does the job', () => {
  assert.equal(ids('pricing')[0], 'go-plans')
  assert.equal(ids('login')[0], 'go-login')
  assert.equal(ids('svg to png')[0], 'file-converter')
  assert.equal(ids('jpg')[0], 'file-converter')
})

test('either spelling of colour finds every colour tool', () => {
  for (const query of ['colors', 'colours', 'color', 'colour']) {
    for (const id of ['palette', 'tint', 'contrast', 'semantic']) assert.ok(ids(query).includes(id), `${query}: ${id}`)
  }
})

test('the typed name still comes first, and a real miss stays empty', () => {
  assert.equal(ids('tint')[0], 'tint')
  assert.equal(ids('contrast')[0], 'contrast')
  assert.equal(ids('font pair')[0], 'font-pair')
  // There is no logo tool.
  assert.deepEqual(ids('logo'), [])
  assert.deepEqual(ids('zzzz'), [])
})
