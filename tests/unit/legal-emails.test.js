// The trial-start and withdrawal-confirmed emails: their words, that they are
// off unless switched on, who they skip, and that each goes out once. Resend,
// Stripe and the database are in-memory fakes; nothing reaches a provider.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildTrialStartEmail, buildWithdrawalConfirmedEmail, legalEmailsEnabled,
  sendTrialStartEmail, sendWithdrawalConfirmedEmail, TERMS_URL,
} from '../../api/_lib/legalEmails.js'
import { CANCEL_URL } from '../../api/_lib/trialReminder.js'
import { withdrawalDecision, withdrawalWindowClosesAtMs } from '../../api/_lib/billing.js'
import { memoryDb } from './helpers/memory-firestore.js'

const TRIAL_END = 1796169600 // Wednesday 2 December 2026, 11:00 in Sydney
const TRIAL_START = TRIAL_END - 7 * 86400

const quiet = (t) => {
  t.mock.method(console, 'warn', () => {})
  t.mock.method(console, 'error', () => {})
}

const subscription = (over = {}) => ({
  id: 'sub_1',
  status: 'trialing',
  customer: 'cus_1',
  trial_start: TRIAL_START,
  trial_end: TRIAL_END,
  items: { data: [{ price: { unit_amount: 4800, currency: 'aud', recurring: { interval: 'year' } } }] },
  ...over,
})

function setup({ on = '1', ok = true, status, key = 're_test', customer = { id: 'cus_1', email: 'sam@example.com' }, charge } = {}) {
  const db = memoryDb({ 'users/uid_1': { stripeCustomerId: 'cus_1' } })
  const calls = []
  const fetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body), headers: init.headers })
    return { ok, status: status || (ok ? 200 : 500) }
  }
  const stripe = {
    customers: { retrieve: async () => customer },
    charges: { retrieve: async () => charge || { amount_refunded: 4800, currency: 'aud' } },
  }
  const env = { ...(key ? { RESEND_API_KEY: key } : {}), ...(on ? { LEGAL_EMAILS_ENABLED: on } : {}) }
  return { db, calls, deps: { db, stripe, fetch, env, authEmail: async () => '' } }
}

test('the flag is off unless it is exactly 1', () => {
  assert.equal(legalEmailsEnabled({}), false)
  assert.equal(legalEmailsEnabled({ LEGAL_EMAILS_ENABLED: 'true' }), false)
  assert.equal(legalEmailsEnabled({ LEGAL_EMAILS_ENABLED: '0' }), false)
  assert.equal(legalEmailsEnabled({ LEGAL_EMAILS_ENABLED: '1' }), true)
  assert.equal(legalEmailsEnabled({ LEGAL_EMAILS_ENABLED: '"1"' }), true)
})

test('trial start copy: price, first charge date, cancel link, 14-day right from the first charge', () => {
  const { subject, text, html } = buildTrialStartEmail({ trialEnd: TRIAL_END, trialDays: 7, amount: 4800, currency: 'aud', interval: 'year' })
  assert.equal(subject, 'Your UI L4B free trial has started')
  assert.match(text, /Your 7-day free trial of UI L4B Pro has started/)
  assert.match(text, /first charge is A\$48\.00 on Wednesday 2 December 2026/)
  assert.match(text, /renews at A\$48\.00 a year until you cancel/)
  assert.ok(text.includes(CANCEL_URL))
  assert.match(text, /within 14 days of your first charge/)
  assert.match(text, /until the end of Wednesday 16 December 2026 \(UTC\)/)
  assert.ok(text.includes(TERMS_URL))
  assert.ok(html.includes(`href="${CANCEL_URL}"`))
  assert.ok(html.includes(`href="${TERMS_URL}"`))
})

// A trial that ends in the UK evening is already the next day in Sydney. The date in
// the email must be one the server still accepts, for a customer in either place.
test('the stated last day is never later than the server cutoff, and never under 14 days', () => {
  const evening = Date.UTC(2026, 11, 2, 23, 30) / 1000 // 23:30 UTC on 2 December
  for (const timeZone of ['Europe/London', 'Australia/Sydney']) {
    const { text } = buildTrialStartEmail({ trialEnd: evening, amount: 4800, currency: 'aud', interval: 'year', timeZone })
    // 14 x 24 h after 23:30 UTC on 2 Dec is 23:30 UTC on 16 Dec, whatever the customer's zone
    assert.match(text, /until the end of Wednesday 16 December 2026 \(UTC\)/)
  }
  const sub = { id: 'sub_1', customer: 'cus_1', status: 'active', trial_end: evening }
  const decide = (ms) => withdrawalDecision({ sub, customerId: 'cus_1', now: ms })
  const endOfStatedDay = Date.UTC(2026, 11, 17) // the end of 16 December UTC
  assert.equal(withdrawalWindowClosesAtMs(evening * 1000), endOfStatedDay)
  assert.ok(endOfStatedDay - evening * 1000 >= 14 * 86_400_000)
  assert.equal(decide(endOfStatedDay - 1).ok, true) // the last moment of the stated day is accepted
  assert.equal(decide(endOfStatedDay).code, 'withdraw_window_closed')
  // a charge exactly at midnight UTC: the 14 x 24 h instant is the first moment of the stated day
  const midnight = Date.UTC(2026, 11, 2)
  assert.equal(withdrawalWindowClosesAtMs(midnight), Date.UTC(2026, 11, 17))
})

test('trial start copy: no amount or trial length leaves them out, never guesses', () => {
  const { text } = buildTrialStartEmail({ trialEnd: TRIAL_END, amount: undefined, currency: 'aud', interval: 'year' })
  assert.match(text, /Your free trial of UI L4B Pro has started/)
  assert.match(text, /first charge is on Wednesday 2 December 2026/)
  assert.doesNotMatch(text, /A\$/)
})

test('withdrawal copy: amount, cancelled, no dashes', () => {
  const { subject, text, html } = buildWithdrawalConfirmedEmail({ refunded: 4800, currency: 'aud' })
  assert.equal(subject, 'Your UI L4B withdrawal is confirmed')
  assert.match(text, /refunded A\$48\.00 to the payment method you used/)
  assert.match(text, /subscription is cancelled/)
  assert.match(buildWithdrawalConfirmedEmail({}).text, /refunded your payment/)
  for (const s of [subject, text, html, buildTrialStartEmail({ trialEnd: TRIAL_END, amount: 4800, currency: 'aud', interval: 'year' }).text]) {
    assert.doesNotMatch(s, /[–—]/)
  }
})

test('trial start: off by default, nothing is read or sent', async () => {
  const { calls, deps } = setup({ on: '' })
  deps.stripe.customers.retrieve = async () => { throw new Error('must not be read') }
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', deps), 'skipped_disabled')
  assert.equal(calls.length, 0)
})

test('trial start: sends once through Resend, to the customer, with reply-to', async (t) => {
  quiet(t)
  const { calls, deps } = setup()
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', deps), 'sent')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.resend.com/emails')
  assert.deepEqual(calls[0].body.to, ['sam@example.com'])
  assert.equal(calls[0].body.reply_to, 'support@uil4b.com')
  assert.match(calls[0].body.text, /7-day free trial/)
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', deps), 'already_sent')
  assert.equal(calls.length, 1)
})

test('trial start: skips a subscription that is not trialing, or has no key or address', async (t) => {
  quiet(t)
  let s = setup()
  assert.equal(await sendTrialStartEmail(subscription({ status: 'active', trial_end: null }), 'uid_1', s.deps), 'skipped_no_trial')
  s = setup({ key: '' })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', s.deps), 'skipped_no_key')
  s = setup({ customer: { id: 'cus_1', email: '' } })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', s.deps), 'skipped_no_email')
  assert.equal(s.calls.length, 0)
})

test('trial start: a refusal releases the claim; a busy provider asks for a retry', async (t) => {
  quiet(t)
  const { calls, deps } = setup({ ok: false })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', deps), 'retry')
  deps.fetch = async (url, init) => { calls.push({ body: JSON.parse(init.body) }); return { ok: true, status: 200 } }
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', deps), 'sent')
})

test('trial start: a throwing network never rejects, and does not ask Stripe to send again', async (t) => {
  quiet(t)
  const { deps } = setup()
  deps.fetch = async () => { throw new Error('offline') }
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', deps), 'failed')
})

test('withdrawal: off by default; on, it sends once with the refunded amount', async (t) => {
  quiet(t)
  let s = setup({ on: '' })
  assert.equal(await sendWithdrawalConfirmedEmail(subscription({ status: 'canceled' }), 'uid_1', 'ch_1', s.deps), 'skipped_disabled')
  assert.equal(s.calls.length, 0)
  s = setup()
  assert.equal(await sendWithdrawalConfirmedEmail(subscription({ status: 'canceled' }), 'uid_1', 'ch_1', s.deps), 'sent')
  assert.match(s.calls[0].body.text, /refunded A\$48\.00/)
  assert.equal(await sendWithdrawalConfirmedEmail(subscription({ status: 'canceled' }), 'uid_1', 'ch_1', s.deps), 'already_sent')
  assert.equal(s.calls.length, 1)
})

test('withdrawal: a charge that cannot be read still sends, without a figure', async (t) => {
  quiet(t)
  const s = setup()
  s.deps.stripe.charges.retrieve = async () => { throw new Error('no charge') }
  assert.equal(await sendWithdrawalConfirmedEmail(subscription(), 'uid_1', 'ch_1', s.deps), 'sent')
  assert.doesNotMatch(s.calls[0].body.text, /A\$/)
})

test('the webhook wires both emails behind the flag and the withdrawal stamp', async () => {
  const { readFile } = await import('node:fs/promises')
  const code = await readFile(new URL('../../api/stripe-webhook.js', import.meta.url), 'utf8')
  assert.match(code, /event\.type === 'customer\.subscription\.created' && legalEmailsEnabled\(\)/)
  assert.match(code, /await sendTrialStartStep\(stripe, event\.data\.object, \{ db \}\)/)
  assert.match(code, /send = sendTrialStartEmail/)
  // The confirmation sits inside the branch that has already proved the refund is the withdrawal's.
  const branch = code.slice(code.indexOf('isWithdrawalRefundOf(stripe, { id: chargeId }, sub)'))
  assert.ok(branch.indexOf('sendWithdrawalConfirmedEmail') > 0 && branch.indexOf('sendWithdrawalConfirmedEmail') < branch.indexOf('return false'))
})

// ── the lease, the idempotency key and the failure line ─────────────────────

const MIN = 60 * 1000
const NOW = Date.UTC(2026, 11, 3, 10, 0)
const stored = (db, field = 'trialStartEmailSentFor') => db.doc('users/uid_1').subscription?.[field]

test('trial start: a send that died after the claim is taken again once the lease is old, not before', async (t) => {
  quiet(t)
  const { db, calls, deps } = setup()
  const lease = (ageMin) => db.docs.set('users/uid_1', { stripeCustomerId: 'cus_1', subscription: { trialStartEmailSentFor: { id: 'sub_1', state: 'sending', at: NOW - ageMin * MIN } } })
  lease(2)
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', { ...deps, now: () => NOW }), 'already_sent')
  assert.equal(calls.length, 0)
  lease(11)
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', { ...deps, now: () => NOW }), 'sent')
  assert.equal(calls.length, 1)
  assert.deepEqual(stored(db), { id: 'sub_1', state: 'sent', at: NOW })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', { ...deps, now: () => NOW + 60 * MIN }), 'already_sent')
})

test('trial start: a sent record, and the older bare id, both stay sent', async (t) => {
  quiet(t)
  const { db, calls, deps } = setup()
  db.docs.set('users/uid_1', { subscription: { trialStartEmailSentFor: 'sub_1' } })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', deps), 'already_sent')
  db.docs.set('users/uid_1', { subscription: { trialStartEmailSentFor: { id: 'sub_1', state: 'sent', at: 1 } } })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', deps), 'already_sent')
  assert.equal(calls.length, 0)
})

test('trial start: a failure before the claim is logged, claims nothing and does not ask for a retry', async (t) => {
  quiet(t)
  const { db, calls, deps } = setup()
  deps.stripe.customers.retrieve = async () => { throw new Error('stripe is down') }
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', deps), 'failed')
  assert.equal(stored(db), undefined)
  assert.equal(calls.length, 0)
})

test('both emails send an idempotency key made from the kind and the subscription', async (t) => {
  quiet(t)
  let s = setup()
  await sendTrialStartEmail(subscription(), 'uid_1', s.deps)
  assert.equal(s.calls[0].headers['Idempotency-Key'], 'uil4b-trial-start-sub_1')
  s = setup()
  await sendWithdrawalConfirmedEmail(subscription({ status: 'canceled' }), 'uid_1', 'ch_1', s.deps)
  assert.equal(s.calls[0].headers['Idempotency-Key'], 'uil4b-withdrawal-sub_1')
})

test('a 409 from the provider: already accepted counts as sent, still in flight asks for a retry', async (t) => {
  quiet(t)
  let s = setup({ ok: false, status: 409 })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', s.deps), 'sent')
  assert.equal(stored(s.db).state, 'sent')
  s = setup({ ok: false, status: 409 })
  const fetch = s.deps.fetch
  s.deps.fetch = async (url, init) => ({ ...(await fetch(url, init)), json: async () => ({ name: 'concurrent_idempotent_requests' }) })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', s.deps), 'retry')
  assert.equal(stored(s.db), null)
})

test('a refusal that will not clear logs one alertable line with the kind and subscription, never an address', async (t) => {
  const lines = []
  t.mock.method(console, 'warn', () => {})
  t.mock.method(console, 'error', (...args) => { lines.push(args.join(' ')) })
  const { db, deps } = setup({ ok: false, status: 403 })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', deps), 'failed')
  const failure = lines.filter((l) => l.startsWith('legal-email-failed '))
  assert.equal(failure.length, 1)
  assert.deepEqual(JSON.parse(failure[0].slice('legal-email-failed '.length)), { kind: 'trial-start', subscriptionId: 'sub_1', status: 403 })
  assert.ok(lines.every((l) => !l.includes('sam@example.com')))
  assert.equal(stored(db), null) // released, so a later event can try again
  // a busy provider is a retry, not a failure line
  lines.length = 0
  const busy = setup({ ok: false, status: 503 })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', busy.deps), 'retry')
  assert.ok(lines.every((l) => !l.startsWith('legal-email-failed ')))
})

test('trial start: a redelivery for a trial that has since ended or been cancelled sends nothing', async (t) => {
  quiet(t)
  const s = setup()
  const reads = []
  s.deps.stripe.subscriptions = { retrieve: async (id, params, options) => { reads.push(options); return { id, status: 'canceled', trial_end: TRIAL_END } } }
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', s.deps), 'skipped_no_trial')
  s.deps.stripe.subscriptions.retrieve = async () => ({ status: 'trialing', trial_end: TRIAL_END + 86400 })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', s.deps), 'skipped_no_trial')
  s.deps.stripe.subscriptions.retrieve = async () => ({ status: 'trialing', trial_end: TRIAL_END })
  assert.equal(await sendTrialStartEmail(subscription(), 'uid_1', s.deps), 'sent')
  assert.equal(s.calls.length, 1)
  assert.deepEqual(reads[0], { timeout: 5000 })
})

test('the Stripe reads on the send path carry a timeout', async (t) => {
  quiet(t)
  const s = setup()
  const seen = []
  s.deps.stripe.customers.retrieve = async (id, params, options) => { seen.push(options); return { id, email: 'sam@example.com' } }
  s.deps.stripe.charges.retrieve = async (id, params, options) => { seen.push(options); return { amount_refunded: 4800, currency: 'aud' } }
  await sendWithdrawalConfirmedEmail(subscription(), 'uid_1', 'ch_1', s.deps)
  assert.deepEqual(seen, [{ timeout: 5000 }, { timeout: 5000 }])
})
