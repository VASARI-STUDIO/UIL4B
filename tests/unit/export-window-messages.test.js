// What the export window says when the server refuses or fails (src/utils/exportRefusal.js).
//   - A 403 for the free kit is a failed plan check with a retry, never the Pro gate; a Pro kit's 403 still opens the gate.
//   - A 429 with a wait says why while the button counts down.
//   - A generic failure gives a next step, and "nothing was downloaded" is said once.
// To see this fail: make refusalOf return proRequired: true for the free kit, or drop the next step from failureMessage.
import test from 'node:test'
import assert from 'node:assert/strict'
import { FREE_KIT } from '../../src/data/exportThemes.js'
import { FAILED_LINE, LIMIT_LINE, PLAN_CHECK_LINE, failureMessage, refusalOf } from '../../src/utils/exportRefusal.js'

const pro403 = { status: 'error', code: 'pro-required', line: 'We couldn’t find a Pro plan on this account, so this file wasn’t made.' }

test('a 403 for the free kit does not open the Pro gate', () => {
  const r = refusalOf(pro403, FREE_KIT)
  assert.equal(r.proRequired, false)
  assert.equal(r.line, PLAN_CHECK_LINE)
  assert.match(r.line, /couldn’t check your plan/)
  assert.match(r.line, /Try again/)
})

test('a 403 for a Pro kit still opens the gate with the server line', () => {
  for (const theme of ['38-foundry', '42-fieldwork', '43-daybook']) {
    assert.deepEqual(refusalOf(pro403, theme), { line: pro403.line, proRequired: true })
  }
})

test('a 429 with a wait carries the reason; one without keeps the fixed line', () => {
  const limited = { status: 'error', code: 'rate-limited', line: 'Too many exports just now.', retryAfter: 30 }
  assert.deepEqual(refusalOf(limited, '38-foundry'), { line: LIMIT_LINE, proRequired: false })
  const noWait = { status: 'error', code: 'rate-limited', line: 'Too many exports just now. Try again in a minute.' }
  assert.equal(refusalOf(noWait, '38-foundry').line, noWait.line)
})

test('a build failure gives a next step, and says nothing was downloaded once', () => {
  const m = failureMessage(FAILED_LINE)
  assert.equal(m, 'That file didn’t build. Nothing was downloaded. Try again, or export the website instead.')
  assert.equal((m.match(/nothing was/gi) || []).length, 1)
})

test('lines that already say nothing was made are not doubled, and the website export has no website hint', () => {
  assert.equal(failureMessage(PLAN_CHECK_LINE), PLAN_CHECK_LINE)
  assert.equal(failureMessage(pro403.line), pro403.line)
  assert.equal(failureMessage(FAILED_LINE, true), 'That file didn’t build. Nothing was downloaded.')
  assert.equal(failureMessage('This design is too large to export. Try a smaller logo.'), 'This design is too large to export. Try a smaller logo. Nothing was downloaded.')
})
