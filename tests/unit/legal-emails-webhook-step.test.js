// The trial-start email inside the Stripe webhook: only a provider that is busy or
// down (5xx, 429) may make the delivery fail and be sent again. A lookup or build
// fault is logged and the delivery still answers 200, so a permanent fault can
// never keep customer.subscription.created failing until Stripe disables the
// endpoint and stops every access grant with it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { sendTrialStartEmail } from '../../api/_lib/legalEmails.js'
import { sendTrialStartStep } from '../../api/stripe-webhook.js'
import { memoryDb } from './helpers/memory-firestore.js'

const DAY = 86_400
const TRIAL_START = Math.floor(Date.UTC(2026, 11, 3, 10, 0) / 1000)
const subscription = (over = {}) => ({
  id: 'sub_1', status: 'trialing', customer: 'cus_1', trial_start: TRIAL_START, trial_end: TRIAL_START + 7 * DAY,
  items: { data: [{ price: { unit_amount: 4800, currency: 'aud', recurring: { interval: 'year' } } }] },
  ...over,
})
const quiet = (t) => { t.mock.method(console, 'error', () => {}); t.mock.method(console, 'warn', () => {}) }

function realSend({ status = 200 } = {}) {
  const db = memoryDb({ 'users/uid_1': { stripeCustomerId: 'cus_1' } })
  const calls = []
  const deps = {
    db,
    stripe: { customers: { retrieve: async () => ({ id: 'cus_1', email: 'sam@example.com' }) } },
    fetch: async (url, init) => { calls.push(init); return { ok: status < 400, status } },
    env: { RESEND_API_KEY: 're_test', LEGAL_EMAILS_ENABLED: '1' },
    authEmail: async () => '',
  }
  return { db, calls, send: (sub, uid) => sendTrialStartEmail(sub, uid, deps) }
}

test('a uid lookup that throws is logged and the delivery still answers 200', async (t) => {
  quiet(t)
  const out = await sendTrialStartStep({}, subscription({ metadata: {} }), {
    db: null, lookupUid: async () => { throw new Error('firestore unavailable') }, send: async () => 'sent',
  })
  assert.equal(out, 'failed')
})

test('an email that fails to build is logged and the delivery still answers 200', async (t) => {
  quiet(t)
  const r = realSend()
  // A trial end past the last date JavaScript can hold makes the date formatting throw inside build().
  const sub = subscription({ metadata: { firebaseUid: 'uid_1' }, trial_end: 1e15 })
  const out = await sendTrialStartStep({}, sub, { db: r.db, send: r.send })
  assert.equal(out, 'failed')
  assert.equal(r.calls.length, 0, 'nothing reached the provider')
})

test('a refusal that will not clear (4xx) answers 200', async (t) => {
  quiet(t)
  const r = realSend({ status: 422 })
  const out = await sendTrialStartStep({}, subscription({ metadata: { firebaseUid: 'uid_1' } }), { db: r.db, send: r.send })
  assert.equal(out, 'failed')
})

test('only a busy or down provider (5xx, 429) fails the delivery so Stripe sends it again', async (t) => {
  quiet(t)
  for (const status of [500, 503, 429]) {
    const r = realSend({ status })
    await assert.rejects(sendTrialStartStep({}, subscription({ metadata: { firebaseUid: 'uid_1' } }), { db: r.db, send: r.send }), /retry/, String(status))
  }
})
