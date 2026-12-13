import test from 'node:test'
import assert from 'node:assert/strict'
import { EXPORT_THEMES, THEME_ROW_FORMATS, themeHasRow } from '../../src/data/exportThemes.js'
test('only the four kits and their slides formats are registered', () => {
  assert.deepEqual(EXPORT_THEMES.map(t => t.id), ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook'])
  assert.deepEqual(THEME_ROW_FORMATS, { slides: ['pdf', 'html'] })
  for (const t of EXPORT_THEMES) {
    assert.equal(themeHasRow(t.id, 'slides'), true)
    for (const row of ['book', 'ui-kit', 'guide', '__proto__']) assert.equal(themeHasRow(t.id, row), false)
  }
})
