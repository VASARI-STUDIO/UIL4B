// "Pass large only" is not a pass for body text: a pair that only reaches 3:1 where the
// job needs 4.5:1 counts as "to fix" in the role's status, the same as a fail does.
//
// MUTATION: make `needsFix` in semanticRoleModel.js `p.result === 'fail'`: the last test goes red.
// Return the plain end step from `legible`: the Material test goes red.
import test from 'node:test'
import assert from 'node:assert/strict'
import { needsFix, semanticPairs, stateTokens } from '../../src/utils/semanticRoleModel.js'

// Material in every role. Its darkest amber (#E65100) is 3.4:1 on its own tint, so the text there is
// that step darkened until it can be read.
const config = (n, info = n) => ({ success: n, warning: n, error: n, info })
const MATERIAL = { states: { ...config(4), infoHue: 'blue', baseStep: '500' } }

test('Material Warning in light: its text is darkened until it passes, on the page and on its tint', () => {
  const warning = semanticPairs(MATERIAL, 'light').find((r) => r.role === 'warning')
  const words = warning.pairs.filter((p) => p.id === 'text-page' || p.id === 'text-wash')
  assert.equal(words.length, 2)
  for (const p of words) { assert.ok(p.ratio >= 4.5, `${p.id} is ${p.ratio}`); assert.equal(p.step, '900, darkened') }
  assert.equal(warning.status, 'pass')
  assert.equal(stateTokens(MATERIAL, 'light').warning.text, words[0].fg, 'the exported text colour is the measured one')
})

test('every pair passes for every numbered set, Base step, Information hue and theme', () => {
  for (const n of [0, 1, 2, 3, 4, 5]) for (const baseStep of ['400', '500', '600']) for (const infoHue of ['blue', 'purple']) for (const mode of ['light', 'dark']) {
    for (const r of semanticPairs({ states: { ...config(n), infoHue, baseStep } }, mode)) {
      if (r.measurable) assert.equal(r.failing, 0, `set ${n}, ${baseStep}, ${infoHue}, ${mode}, ${r.role}`)
    }
  }
})

test('a page colour nothing can be read on is still reported as pairs to fix', () => {
  // On #707070 even black is only 4.2:1.
  const warning = semanticPairs(MATERIAL, 'light', '#707070').find((r) => r.role === 'warning')
  assert.equal(warning.failing, warning.pairs.filter((p) => p.result !== 'pass').length)
  assert.ok(warning.failing > 0)
  assert.equal(warning.status, 'fix')
})

test('needsFix: a pass is clear, large-only and fail both need fixing', () => {
  assert.equal(needsFix({ result: 'pass' }), false)
  assert.equal(needsFix({ result: 'large' }), true)
  assert.equal(needsFix({ result: 'fail' }), true)
})
