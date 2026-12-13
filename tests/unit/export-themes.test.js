import test from 'node:test'
import assert from 'node:assert/strict'
import { EXPORT_THEMES as canonical } from '../../src/data/exportThemes.js'
import { EXPORT_THEMES, EXPORT_FORMATS, EXPORT_THEME_EXPORTS, assertThemesCoherent, assertFormatsCoherent, assertGroupsCoherent } from '../../src/config/exportFormats.js'
test('client and server use the same canonical four-kit list', () => {
  assert.equal(EXPORT_THEMES, canonical)
  assert.deepEqual(EXPORT_THEME_EXPORTS.map(e => e.id), ['brand-guidelines'])
  assert.deepEqual(EXPORT_FORMATS.map(f => f.id), ['guidelines', 'guidelines-html', 'guidelines-png'])
  assert.equal(assertThemesCoherent(), true)
  assert.equal(assertFormatsCoherent(), true)
  assert.equal(assertGroupsCoherent(), true)
})
