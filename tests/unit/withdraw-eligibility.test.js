// Whether Settings shows the 14-day withdrawal row. The server decides on every
// request; this only decides whether the button is drawn.
import test from 'node:test'
import assert from 'node:assert/strict'
import { canShowWithdrawal } from '../../src/utils/withdrawEligibility.js'
import { subscriptionDocFields, withdrawalWindowClosesAtMs, withdrawalWindowStart } from '../../api/_lib/billing.js'

const NOW = Date.UTC(2026, 11, 17, 6)
const DAY = 86_400_000
const active = (extra = {}) => ({ status: 'active', withdrawUntil: NOW + 3 * DAY, ...extra })

test('a trial can always be ended', () => {
  assert.equal(canShowWithdrawal({ subscription: { status: 'trialing' }, now: NOW }), true)
})
test('an active subscription inside its window shows the row', () => {
  assert.equal(canShowWithdrawal({ subscription: active(), now: NOW }), true)
})
test('an active subscription past its window does not', () => {
  assert.equal(canShowWithdrawal({ subscription: active({ withdrawUntil: NOW - 1 }), now: NOW }), false)
  assert.equal(canShowWithdrawal({ subscription: active({ withdrawUntil: NOW }), now: NOW }), false)
})
test('an active subscription with no stored window does not', () => {
  assert.equal(canShowWithdrawal({ subscription: active({ withdrawUntil: null }), now: NOW }), false)
  assert.equal(canShowWithdrawal({ subscription: { status: 'active' }, now: NOW }), false)
})
test('a cancelled subscription does not', () => {
  assert.equal(canShowWithdrawal({ subscription: active({ cancelAtPeriodEnd: true }), now: NOW }), false)
  assert.equal(canShowWithdrawal({ subscription: { status: 'trialing', cancelAtPeriodEnd: true }, now: NOW }), false)
  assert.equal(canShowWithdrawal({ subscription: active({ status: 'canceled' }), now: NOW }), false)
})
test('a finished withdrawal does not', () => {
  assert.equal(canShowWithdrawal({ subscription: active({ withdrawal: { state: 'done' } }), now: NOW }), false)
  assert.equal(canShowWithdrawal({ subscription: active({ withdrawal: { state: 'refunding' } }), now: NOW }), true)
})
test('a lifetime entitlement does not', () => {
  assert.equal(canShowWithdrawal({ subscription: active(), lifetimeEntitlement: { active: true }, now: NOW }), false)
  assert.equal(canShowWithdrawal({ subscription: active(), lifetimeEntitlement: { active: true, revokedAt: 5 }, now: NOW }), true)
})
test('no subscription shows nothing', () => {
  assert.equal(canShowWithdrawal({ subscription: null, now: NOW }), false)
})

test('the stored snapshot carries withdrawUntil from the same window the server enforces', () => {
  const sub = { id: 'sub_1', status: 'active', start_date: 1_800_000_000, created: 1_800_000_000, items: { data: [] } }
  const fields = subscriptionDocFields(sub, 1)
  assert.equal(fields.withdrawUntil, withdrawalWindowClosesAtMs(withdrawalWindowStart(sub)))
})
test('a snapshot with no start stores null', () => {
  assert.equal(subscriptionDocFields({ id: 'sub_2', status: 'active', items: { data: [] } }, 1).withdrawUntil, null)
})
