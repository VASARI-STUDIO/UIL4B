// What the picker offers for the guidelines: the four kits, Toolbook first. Everything else is unchanged.
//
// Seen to fail:
//  1. Break: drop the `row === 'slides'` branch in pickerThemesFor. The guidelines offer every template again.
//  2. Break: filter OFFERED_THEMES instead of the picker's list. The brand book and UI kit lose their templates.
//  3. Break: make themeForFile return `saved` unchecked. A saved older template stays picked.
import test from 'node:test'
import assert from 'node:assert/strict'
import { GUIDELINE_KITS, pickerThemesFor, themeFitsFile, themeForFile, PICKER_THEMES } from '../../src/config/exportThemePicker.js'
import { OFFERED_THEMES } from '../../src/data/exportThemes.js'

test('the guidelines offer the four kits, Toolbook first, in every format', () => {
  for (const file of ['guidelines', 'guidelines-html', 'guidelines-png']) {
    assert.deepEqual(pickerThemesFor(file).map((t) => t.id), ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook'], file)
  }
  assert.deepEqual([...GUIDELINE_KITS], ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook'])
})

test('the other files keep their templates, and OFFERED_THEMES is whole', () => {
  for (const file of ['kit', 'book', 'book-html', 'style-guide']) {
    const ids = pickerThemesFor(file).map((t) => t.id)
    assert.ok(ids.length > 4, `${file} still offers the older templates`)
    assert.ok(ids.includes('01-presentation') || ids.includes('21-presentation') || ids.includes('04-standards'), file)
  }
  assert.equal(PICKER_THEMES.length, OFFERED_THEMES.length)
  assert.ok(OFFERED_THEMES.some((t) => t.id === '21-presentation' || t.id === '04-standards'))
})

test('a hidden-for-guidelines template does not fit the guidelines but still fits the book', () => {
  assert.equal(themeFitsFile('04-standards', 'guidelines'), false)
  assert.equal(themeFitsFile('38-foundry', 'guidelines'), true)
  assert.equal(themeFitsFile('04-standards', 'kit'), true)
})

test('a saved older template falls back to Toolbook for Free, or the last kit used for Pro', () => {
  assert.equal(themeForFile('guidelines', '04-standards', { isPro: false, lastKit: '42-fieldwork' }), '45-uil4b')
  assert.equal(themeForFile('guidelines', '04-standards', { isPro: true, lastKit: '42-fieldwork' }), '42-fieldwork')
  assert.equal(themeForFile('guidelines', '04-standards', { isPro: true, lastKit: '04-standards' }), '45-uil4b')
  assert.equal(themeForFile('guidelines', '38-foundry', { isPro: false }), '38-foundry')
  assert.equal(themeForFile('kit', '04-standards', { isPro: false }), '04-standards')
})
