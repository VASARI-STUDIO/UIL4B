// The words a Free viewer sees after pressing a Pro control in the icon editor or the emoji dialog.
// Expected strings are written out by hand, not rebuilt from the table.
import test from 'node:test'
import assert from 'node:assert/strict'
import { tryCopy, tryGateId, PRO_TRY } from '../../src/utils/iconProTry.js'

test('ends and corners gets its own heading, sentence and gate id', () => {
  assert.deepEqual(tryCopy('line-ends-corners'), {
    gate: 'icon-try-line-ends-corners',
    title: 'Mix any ends and corners',
    subtitle: 'Round is free. Pro opens the rest.',
    lock: 'Custom ends and corners come with Pro',
    reason: 'use custom ends and corners',
  })
})

test('every feature has a distinct heading and gate id', () => {
  const keys = Object.keys(PRO_TRY)
  assert.deepEqual(keys.sort(), ['custom-size', 'emoji-export', 'export-png', 'line-ends-corners'])
  assert.equal(new Set(keys.map((k) => tryCopy(k).title)).size, keys.length)
  assert.equal(new Set(keys.map((k) => tryGateId(k))).size, keys.length)
})

test('an unknown key has no copy, so no popup can open with a made-up heading', () => {
  assert.equal(tryCopy('nope'), null)
  assert.equal(tryCopy(undefined), null)
})
