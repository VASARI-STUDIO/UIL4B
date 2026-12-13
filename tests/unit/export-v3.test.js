import test from 'node:test'
import assert from 'node:assert/strict'
import { EXPORT_TYPES, resolvePreset, storeLastPick, readLastPick, readLastTheme, DEFAULT_PRESET, resolveUpgradeTarget, needsNetwork } from '../../src/config/dialogExport.js'
import { EXPORT_FORMATS } from '../../src/config/exportFormats.js'
import { themedFile } from '../../src/config/exportThemePicker.js'
test('the dialog exposes exactly the three files made by the kits', () => {
  const files = EXPORT_TYPES.flatMap(t => t.categories.flatMap(c => c.files))
  assert.deepEqual(files, ['guidelines', 'guidelines-html', 'guidelines-png'])
  assert.deepEqual(EXPORT_FORMATS.map(f => f.id), files)
  for (const file of files) { assert.equal(needsNetwork(file), true); assert.equal(themedFile(file).row, 'slides') }
})
test('retired presets resolve to the kits view', () => {
  for (const preset of [{ file: 'book' }, { type: 'ui', category: 'kit', file: 'kit' }, { file: 'app-bundle' }, { file: 'nope' }]) assert.deepEqual(resolvePreset(preset), DEFAULT_PRESET)
})
test('kit picks and their theme survive a session round trip', () => {
  let value
  const storage = { setItem: (_,v) => { value=v }, getItem: () => value }
  const pick = { type: 'branding', category: 'slides', file: 'guidelines-html' }
  assert.equal(storeLastPick(pick, { storage, theme: '42-fieldwork' }), true)
  assert.deepEqual(readLastPick({ storage }), pick)
  assert.equal(readLastTheme(pick.file, { storage }), '42-fieldwork')
  assert.equal(readLastTheme('guidelines', { storage }), null)
})
test('saved kit exports keep the current upgrade return path', () => {
  assert.equal(resolveUpgradeTarget({ formatId: 'guidelines', projectId: 'project', signedIn: true }).checkout, true)
  assert.equal(resolveUpgradeTarget({ formatId: 'guidelines', signedIn: false }).to, '/plans')
})
