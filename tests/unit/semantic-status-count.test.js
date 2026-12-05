// "Pass large only" is not a pass for body text: a pair that only reaches 3:1 where the
// job needs 4.5:1 counts as "to fix" in the role's status, the same as a fail does.
//
// MUTATION: make `needsFix` in semanticRoleModel.js `p.result === 'fail'`: Material
// Warning at Base 500 in light reads "all pass" again and both tests go red.
import test from 'node:test'
import assert from 'node:assert/strict'
import { needsFix, semanticPairs } from '../../src/utils/semanticRoleModel.js'

// Material in every role, Base 500: the Warning ramp's own 500 (#FF9800) and the white ink
// that would sit on it are the case the review measured.
const MATERIAL = { states: { success: 4, warning: 4, error: 4, info: 4, infoHue: 'blue', baseStep: '500' } }

test('Material Warning at Base 500 in light: a large-only pair counts as one to fix', () => {
  const warning = semanticPairs(MATERIAL, 'light').find((r) => r.role === 'warning')
  assert.equal(warning.measurable, true)
  const large = warning.pairs.filter((p) => p.result === 'large')
  assert.ok(large.length > 0, 'the case under test has a pair that only passes for large text')
  assert.equal(warning.failing, warning.pairs.filter((p) => p.result !== 'pass').length)
  assert.ok(warning.failing > 0, 'the role is not reported as all pass')
  assert.equal(warning.status, 'fix')
})

test('needsFix: a pass is clear, large-only and fail both need fixing', () => {
  assert.equal(needsFix({ result: 'pass' }), false)
  assert.equal(needsFix({ result: 'large' }), true)
  assert.equal(needsFix({ result: 'fail' }), true)
})
