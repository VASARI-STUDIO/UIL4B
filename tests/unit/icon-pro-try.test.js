// The words a Free viewer sees after pressing a Pro control in the icon editor or the emoji dialog.
// Expected strings are written out by hand, not rebuilt from the table.
import test from 'node:test'
import assert from 'node:assert/strict'
import { tryCopy, tryGateId, lineTryKey, PRO_TRY } from '../../src/utils/iconProTry.js'

test('Sharp gets its own heading, sentence and gate id', () => {
  assert.deepEqual(tryCopy('line-sharp'), {
    gate: 'icon-try-line-sharp',
    title: 'The Sharp line style is Pro',
    subtitle: 'You just tried the Sharp line style, a Pro feature. Upgrade to keep using it.',
    lock: 'Sharp is Pro',
    reason: 'use the Sharp line style',
  })
})

test('every feature has a distinct heading and gate id', () => {
  const keys = Object.keys(PRO_TRY)
  assert.deepEqual(keys.sort(), ['custom-size', 'emoji-export', 'export-png', 'line-crisp', 'line-ends-corners', 'line-sharp'])
  assert.equal(new Set(keys.map((k) => tryCopy(k).title)).size, keys.length)
  assert.equal(new Set(keys.map((k) => tryGateId(k))).size, keys.length)
})

test('an unknown key has no copy, so no popup can open with a made-up heading', () => {
  assert.equal(tryCopy('nope'), null)
  assert.equal(tryCopy(undefined), null)
})

test('line tiles map to their key and any other pair is the mixed key', () => {
  assert.equal(lineTryKey('sharp'), 'line-sharp')
  assert.equal(lineTryKey('crisp'), 'line-crisp')
  assert.equal(lineTryKey('round'), 'line-ends-corners')
  assert.equal(lineTryKey(null), 'line-ends-corners')
})
