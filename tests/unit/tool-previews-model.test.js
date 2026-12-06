import test from 'node:test'
import assert from 'node:assert/strict'
import { supportedUses } from '../../src/components/tool-previews/model/model.js'
import { uses } from '../../src/components/tool-previews/model/uses.js'

test('destinations follow the real point-cloud output capabilities', () => {
  assert.deepEqual(supportedUses(uses, { points: 8, triangles: 0 }).map(use => use.id), ['web', 'blender'])
  assert.deepEqual(supportedUses(uses, { points: 0, triangles: 12 }).map(use => use.id), ['web', 'blender', 'print'])
  assert.equal(supportedUses(uses, null).length, 3)
})
