import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TOKEN_CSS, appSteps, codeFlag, faceFlag, inUseSceneIds, inUseWeights, longestLine,
} from '../../src/utils/fontInUse.js'

const sans = { family: 'Inter', category: 'sans-serif', variants: [300, 400, 700] }
const mono = { family: 'Fira Code', category: 'monospace', variants: [400, 700] }
const display = { family: 'Bebas Neue', category: 'display', variants: [400] }
const thin = { family: 'Thin Sans', category: 'sans-serif', variants: [200, 300] }

test('only a monospace face gets the Code scene', () => {
  assert.deepEqual(inUseSceneIds(sans), ['article', 'app'])
  assert.deepEqual(inUseSceneIds(mono), ['article', 'app', 'code'])
})

test('UI sizes follow the face: mono sits a size down, all within 13 to 15 px', () => {
  const s = appSteps(sans).map((x) => x.previewPx)
  const m = appSteps(mono).map((x) => x.previewPx)
  assert.deepEqual(s, [15, 14, 14, 13])
  assert.deepEqual(m, [14, 13, 13, 13])
  assert.ok([...s, ...m].every((n) => n >= 13 && n <= 15))
  assert.notEqual(appSteps(mono)[2].lead, appSteps(sans)[2].lead)
})

test('weights come from the face', () => {
  assert.deepEqual(inUseWeights(sans), { heading: 700, body: 400 })
  assert.deepEqual(inUseWeights(thin), { heading: 300, body: 200 })
})

test('the flag follows the face', () => {
  assert.equal(faceFlag(sans).tone, 'ok')
  assert.match(faceFlag(sans).text, /body weight 400/)
  assert.equal(faceFlag(display).tone, 'error')
  assert.match(faceFlag(display).text, /Bebas Neue is a display face/)
  assert.equal(faceFlag(thin).tone, 'error')
  assert.match(faceFlag(thin).text, /200/)
})

test('code flag reports the real longest line', () => {
  assert.equal(codeFlag().tone, 'ok')
  assert.ok(codeFlag().text.includes(`${longestLine(TOKEN_CSS)} characters`))
  const long = [...TOKEN_CSS, 'x'.repeat(90)]
  assert.equal(codeFlag(long).tone, 'error')
  assert.match(codeFlag(long).text, /90 characters/)
})
