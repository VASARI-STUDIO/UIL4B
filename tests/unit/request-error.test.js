import test from 'node:test'
import assert from 'node:assert/strict'
import { statusMessage, requestErrorMessage } from '../../src/utils/requestError.js'
import { describeSignatureProblem, signatureProblem } from '../../src/utils/meshFormats.js'

test('a failed reply never shows its status code and always says what to do', () => {
  for (const status of [400, 401, 403, 404, 413, 429, 500, 502, 503, 504]) {
    const line = statusMessage(status)
    assert.doesNotMatch(line, /\d|HTTP/, `${status} shows a code`)
    assert.match(line, /try/i, `${status} gives no next step`)
  }
})

test('a dropped connection reads the same in every browser', () => {
  for (const raw of ['Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed']) {
    assert.equal(requestErrorMessage(new TypeError(raw)), 'The connection dropped. Check it, then try again.')
  }
  assert.equal(requestErrorMessage(new Error('Not signed in')), 'Not signed in')
  assert.equal(requestErrorMessage(null), 'That didn’t work. Try again.')
})

test('a wrong 3D file is named in plain words with a next step', () => {
  const bytes = new TextEncoder().encode('this is not a model of any kind, only words')
  for (const [id, label] of [['glb', 'GLB'], ['gltf', 'glTF'], ['ply', 'PLY'], ['3ds', '3DS'], ['step', 'STEP'], ['ifc', 'IFC'], ['off', 'OFF'], ['3dm', '3DM'], ['pcd', 'PCD'], ['iges', 'IGES'], ['stl', 'STL']]) {
    const line = describeSignatureProblem(`part.${id}`, { label }, signatureProblem(id, bytes, bytes.length))
    assert.doesNotMatch(line, /signature|header|chunk|ISO|JSON|column/i, line)
    assert.match(line, /choose another file\.$/, line)
  }
})
