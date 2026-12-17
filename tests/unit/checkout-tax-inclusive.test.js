// Prices include tax. Checkout turns on Stripe automatic tax only when the
// STRIPE_AUTOMATIC_TAX flag is exactly "1" AND the price (and every currency
// option) says it is tax inclusive, so the amount charged is never above the
// amount shown. Stripe is mocked; no network.
import test from 'node:test'
import assert from 'node:assert/strict'
import { read, stripComments, assertStripperWorks } from './helpers/source-text.js'
import { LOOKUP_KEYS, PRICE_ENV_KEYS, priceIsTaxInclusive, automaticTaxEnabled } from '../../api/_lib/pricing.js'
import {
  withAutomaticTax, createSession, isTaxSetupError, taxOverchargesSession, resolvePrice, resolvePriceDetail,
  TAX_SKIPPED_TAG, TAX_DROPPED_TAG, CONSENT_DROPPED_TAG,
} from '../../api/create-checkout.js'
import { modeOfKey, parseArgs, planPriceUpdate, run } from '../../scripts/set-price-tax-behavior.js'

const NOW = 1_800_000_000_000
const inc = { tax_behavior: 'inclusive' }
const unspec = { tax_behavior: 'unspecified' }
const priceWith = (top, options) => ({ id: 'price_1', tax_behavior: top, currency_options: options })
const quiet = (t) => t.mock.method(console, 'error', () => {})

// ---- priceIsTaxInclusive ----------------------------------------------------

test('priceIsTaxInclusive: top level and every option inclusive', () => {
  assert.equal(priceIsTaxInclusive(priceWith('inclusive', { aud: inc, usd: inc })), true)
})

test('priceIsTaxInclusive: top level unspecified is not inclusive', () => {
  assert.equal(priceIsTaxInclusive(priceWith('unspecified', { aud: inc })), false)
})

test('priceIsTaxInclusive: one option unspecified or exclusive is not inclusive', () => {
  assert.equal(priceIsTaxInclusive(priceWith('inclusive', { aud: inc, eur: unspec })), false)
  assert.equal(priceIsTaxInclusive(priceWith('inclusive', { aud: inc, eur: { tax_behavior: 'exclusive' } })), false)
})

test('priceIsTaxInclusive: a price whose currency options were not read is not inclusive', () => {
  // Missing, null or empty options mean the currencies were not seen, so an
  // unseen currency could still fall back to an exclusive account default.
  assert.equal(priceIsTaxInclusive({ tax_behavior: 'inclusive' }), false)
  assert.equal(priceIsTaxInclusive({ tax_behavior: 'inclusive', currency_options: null }), false)
  assert.equal(priceIsTaxInclusive({ tax_behavior: 'inclusive', currency_options: {} }), false)
  assert.equal(priceIsTaxInclusive({ tax_behavior: 'unspecified' }), false)
})

test('priceIsTaxInclusive: missing field, null and undefined are not inclusive', () => {
  assert.equal(priceIsTaxInclusive({}), false)
  assert.equal(priceIsTaxInclusive(null), false)
  assert.equal(priceIsTaxInclusive(undefined), false)
  assert.equal(priceIsTaxInclusive(priceWith('inclusive', { aud: {} })), false)
})

// ---- the flag ---------------------------------------------------------------

test('automaticTaxEnabled: only the string 1 turns it on', () => {
  assert.equal(automaticTaxEnabled({ STRIPE_AUTOMATIC_TAX: '1' }), true)
  for (const v of [undefined, '', '0', 'true', ' 1', '1 ', 'yes']) {
    assert.equal(automaticTaxEnabled({ STRIPE_AUTOMATIC_TAX: v }), false, `value ${JSON.stringify(v)}`)
  }
  assert.equal(automaticTaxEnabled({}), false)
})

// ---- withAutomaticTax -------------------------------------------------------

const base = () => ({
  mode: 'subscription', customer: 'cus_1', currency: 'aud',
  consent_collection: { terms_of_service: 'required' },
  subscription_data: { trial_period_days: 7, trial_settings: { end_behavior: { missing_payment_method: 'cancel' } } },
})
const TAX_KEYS = ['automatic_tax', 'billing_address_collection', 'customer_update']

test('flag off: no tax params, even on an inclusive price', () => {
  const out = withAutomaticTax(base(), { taxInclusive: true, env: {} })
  for (const k of TAX_KEYS) assert.equal(k in out, false, k)
})

test('flag on and inclusive price: the three tax params, everything else unchanged', () => {
  const input = base()
  const out = withAutomaticTax(input, { taxInclusive: true, env: { STRIPE_AUTOMATIC_TAX: '1' } })
  assert.deepEqual(out.automatic_tax, { enabled: true })
  assert.equal(out.billing_address_collection, 'auto')
  assert.deepEqual(out.customer_update, { address: 'auto' })
  const { automatic_tax: _a, billing_address_collection: _b, customer_update: _c, ...rest } = out
  assert.deepEqual(rest, base())
  for (const k of TAX_KEYS) assert.equal(k in input, false, 'the caller\'s params are not mutated')
})

test('flag on, price not inclusive: falls back to no tax and logs the fixed tag once', (t) => {
  const logged = t.mock.method(console, 'error', () => {})
  const out = withAutomaticTax(base(), { taxInclusive: false, env: { STRIPE_AUTOMATIC_TAX: '1' } })
  for (const k of TAX_KEYS) assert.equal(k in out, false, k)
  assert.equal(logged.mock.calls.length, 1)
  assert.deepEqual(logged.mock.calls[0].arguments, [TAX_SKIPPED_TAG])
  assert.doesNotMatch(TAX_SKIPPED_TAG, /price_/)
})

test('flag on, taxInclusive unknown (undefined): falls back to no tax', (t) => {
  quiet(t)
  const out = withAutomaticTax(base(), { env: { STRIPE_AUTOMATIC_TAX: '1' } })
  assert.equal('automatic_tax' in out, false)
})

test('a yearly trial session keeps its trial settings alongside the tax params', () => {
  const out = withAutomaticTax(base(), { taxInclusive: true, env: { STRIPE_AUTOMATIC_TAX: '1' } })
  assert.equal(out.subscription_data.trial_period_days, 7)
  assert.deepEqual(out.automatic_tax, { enabled: true })
})

// ---- createSession fallbacks ------------------------------------------------

const stripeError = (message, extra = {}) => Object.assign(new Error(message), { type: 'StripeInvalidRequestError', statusCode: 400 }, extra)
function fakeStripe(outcomes) {
  const calls = []
  return {
    calls,
    checkout: { sessions: { async create(p) { calls.push(p); const n = outcomes[calls.length - 1]; if (n instanceof Error) throw n; return n } } },
  }
}
const taxed = () => withAutomaticTax(base(), { taxInclusive: true, env: { STRIPE_AUTOMATIC_TAX: '1' } })
const TAX_ERROR = 'Automatic tax cannot be enabled until a head office address is set in your Stripe Tax settings.'

test('a tax-setup rejection retries once without the tax params and logs the tag', async (t) => {
  const logged = t.mock.method(console, 'error', () => {})
  const stripe = fakeStripe([stripeError(TAX_ERROR, { param: 'automatic_tax' }), { id: 'cs_1' }])
  const session = await createSession(stripe, taxed())
  assert.equal(session.id, 'cs_1')
  assert.equal(stripe.calls.length, 2)
  for (const k of TAX_KEYS) assert.equal(k in stripe.calls[1], false, k)
  assert.equal(stripe.calls[1].currency, 'aud')
  assert.deepEqual(stripe.calls[1].consent_collection, { terms_of_service: 'required' })
  assert.equal(stripe.calls[1].subscription_data.trial_period_days, 7)
  assert.deepEqual(logged.mock.calls[0].arguments, [TAX_DROPPED_TAG])
})

test('an unrelated Stripe error is not retried as a tax error', async () => {
  const boom = stripeError('Invalid currency: xyz', { param: 'currency' })
  const stripe = fakeStripe([boom, { id: 'never' }])
  await assert.rejects(createSession(stripe, taxed()), boom)
  assert.equal(stripe.calls.length, 1)
  assert.equal(isTaxSetupError(new Error('network down')), false)
  assert.equal(isTaxSetupError(Object.assign(new Error('Your account must have a head office address'), { type: 'StripeAPIError', statusCode: 500 })), false)
})

test('a tax error on a session that asked for no tax is not retried', async () => {
  const err = stripeError(TAX_ERROR)
  const stripe = fakeStripe([err, { id: 'never' }])
  await assert.rejects(createSession(stripe, base()), err)
  assert.equal(stripe.calls.length, 1)
})

test('the Terms-URL retry and the tax retry compose; each is used at most once', async (t) => {
  const logged = t.mock.method(console, 'error', () => {})
  const termsErr = stripeError('Consent to the terms of service cannot be collected until a terms of service URL is saved.')
  const stripe = fakeStripe([termsErr, stripeError(TAX_ERROR, { param: 'automatic_tax' }), { id: 'cs_both' }])
  const session = await createSession(stripe, taxed())
  assert.equal(session.id, 'cs_both')
  assert.equal(stripe.calls.length, 3)
  const last = stripe.calls[2]
  assert.equal('consent_collection' in last, false)
  for (const k of TAX_KEYS) assert.equal(k in last, false, k)
  assert.equal(last.currency, 'aud')
  assert.deepEqual(logged.mock.calls.map((c) => c.arguments[0]), [CONSENT_DROPPED_TAG, TAX_DROPPED_TAG])
  // A repeated tax error is not retried a second time.
  const again = fakeStripe([stripeError(TAX_ERROR), stripeError(TAX_ERROR), { id: 'never' }])
  await assert.rejects(createSession(again, taxed()))
  assert.equal(again.calls.length, 2)
})

// ---- backstop ---------------------------------------------------------------

test('backstop: a total above the subtotal with tax requested is an overcharge', () => {
  assert.equal(taxOverchargesSession({ amount_total: 770, amount_subtotal: 700 }, taxed()), true)
})

test('backstop: equal totals, a lower total (a discount) and absent fields are fine', () => {
  const p = taxed()
  assert.equal(taxOverchargesSession({ amount_total: 700, amount_subtotal: 700 }, p), false)
  assert.equal(taxOverchargesSession({ amount_total: 0, amount_subtotal: 0 }, p), false)
  assert.equal(taxOverchargesSession({ amount_total: 500, amount_subtotal: 700 }, p), false)
  assert.equal(taxOverchargesSession({}, p), false)
  assert.equal(taxOverchargesSession({ amount_total: 770 }, p), false)
  assert.equal(taxOverchargesSession({ amount_total: '770', amount_subtotal: '700' }, p), false)
  assert.equal(taxOverchargesSession(null, p), false)
})

test('backstop: never applies when tax was not requested', () => {
  assert.equal(taxOverchargesSession({ amount_total: 770, amount_subtotal: 700 }, base()), false)
})

test('the handler resolves the price detail, applies the guard and expires an overcharged session', () => {
  assertStripperWorks(assert)
  const src = stripComments(read('api/create-checkout.js'))
  assert.match(src, /resolvePriceDetail\(stripe, interval\)/)
  assert.match(src, /withAutomaticTax\(sessionParams, \{ taxInclusive: priceDetail\.taxInclusive \}\)/)
  assert.match(src, /taxOverchargesSession\(session, sessionParams\)[\s\S]{0,400}stripe\.checkout\.sessions\.expire\(session\.id\)/)
  assert.match(src, /clientSecret: session\.client_secret,\s*currency: sessionCurrency\(session, sessionParams\)/)
})

// ---- price resolution -------------------------------------------------------

const livePrice = (extra = {}) => ({
  id: 'price_live', active: true, product: { id: 'prod_1', active: true },
  recurring: { interval: 'month', interval_count: 1 }, ...extra,
})
function priceStripe(price) {
  const calls = { retrieve: [], list: [] }
  return {
    calls,
    prices: {
      async retrieve(id, params) { calls.retrieve.push([id, params]); return price },
      async list(params) { calls.list.push(params); return { data: [price] } },
    },
  }
}

test('resolvePriceDetail: reports taxInclusive, expands currency_options, and caches both', async () => {
  const stripe = priceStripe(livePrice({ tax_behavior: 'inclusive', currency_options: { aud: inc } }))
  const cache = new Map()
  const first = await resolvePriceDetail(stripe, 'monthly', { env: {}, cache, now: NOW })
  assert.deepEqual(first, { id: 'price_live', taxInclusive: true })
  assert.ok(stripe.calls.list[0].expand.includes('data.currency_options'))
  const second = await resolvePriceDetail(stripe, 'monthly', { env: {}, cache, now: NOW + 1000 })
  assert.deepEqual(second, { id: 'price_live', taxInclusive: true })
  assert.equal(stripe.calls.list.length, 1, 'a cached price was re-read from Stripe')
})

test('resolvePriceDetail: an env-configured price is also read with currency_options expanded', async () => {
  const stripe = priceStripe(livePrice({ tax_behavior: 'unspecified' }))
  const env = { [PRICE_ENV_KEYS.monthly]: 'price_live' }
  const detail = await resolvePriceDetail(stripe, 'monthly', { env, cache: new Map(), now: NOW })
  assert.deepEqual(detail, { id: 'price_live', taxInclusive: false })
  assert.ok(stripe.calls.retrieve[0][1].expand.includes('currency_options'))
})

test('resolvePrice still returns the plain id string, and null when there is no price', async () => {
  const stripe = priceStripe(livePrice())
  assert.equal(await resolvePrice(stripe, 'monthly', { env: {}, cache: new Map(), now: NOW }), 'price_live')
  assert.equal(await resolvePrice(stripe, 'quarterly', { env: {}, cache: new Map(), now: NOW }), null)
  assert.ok(LOOKUP_KEYS.monthly)
})

// ---- setup scripts ----------------------------------------------------------

test('setup-stripe (api and script) send tax_behavior inclusive on every price and option', () => {
  assertStripperWorks(assert)
  const api = stripComments(read('api/setup-stripe.js'))
  assert.match(api, /currency_options\[cur\] = \{ unit_amount: toCents\(amt, cur\), tax_behavior: 'inclusive' \}/)
  assert.match(api, /transfer_lookup_key: true,\s*tax_behavior: 'inclusive',/)
  const script = stripComments(read('scripts/setup-stripe.js'))
  assert.match(script, /unit_amount: spec\.amount,\s*tax_behavior: 'inclusive',/)
})

// ---- scripts/set-price-tax-behavior.js --------------------------------------

test('importing the script runs nothing and needs no key', () => {
  // Reaching this line means the import at the top did not exit or call Stripe.
  assert.equal(typeof run, 'function')
  assert.match(stripComments(read('scripts/set-price-tax-behavior.js')), /if \(isEntry\)/)
})

test('modeOfKey and parseArgs', () => {
  assert.equal(modeOfKey('sk_live_abc'), 'live')
  assert.equal(modeOfKey('rk_test_abc'), 'test')
  assert.equal(modeOfKey('whatever'), null)
  assert.equal(modeOfKey(undefined), null)
  assert.deepEqual(parseArgs(['--apply', '--mode', 'live']), { apply: true, mode: 'live', unknown: [] })
  assert.deepEqual(parseArgs(['--mode=test']), { apply: false, mode: 'test', unknown: [] })
  assert.deepEqual(parseArgs(['--force']).unknown, ['--force'])
})

test('planPriceUpdate sets only unspecified fields and skips exclusive ones', () => {
  const plan = planPriceUpdate({
    tax_behavior: 'unspecified',
    currency_options: { aud: unspec, usd: inc, eur: { tax_behavior: 'exclusive' }, gbp: {} },
  })
  assert.deepEqual(plan.payload, {
    tax_behavior: 'inclusive',
    currency_options: { aud: inc, gbp: inc },
  })
  assert.deepEqual(plan.skipped, ['eur'])
  assert.equal(planPriceUpdate({ tax_behavior: 'inclusive', currency_options: { aud: inc } }).payload, null)
})

function scriptStripe(prices) {
  const writes = []
  const state = JSON.parse(JSON.stringify(prices))
  return {
    writes,
    prices: {
      async list({ lookup_keys: [lk] }) { return { data: state[lk] ? [state[lk]] : [] } },
      async update(id, payload) {
        writes.push([id, payload])
        const p = Object.values(state).find((x) => x.id === id)
        if (payload.tax_behavior) p.tax_behavior = payload.tax_behavior
        for (const [c, o] of Object.entries(payload.currency_options || {})) p.currency_options[c] = { ...p.currency_options[c], ...o }
        return p
      },
    },
  }
}
const twoPrices = () => ({
  [LOOKUP_KEYS.monthly]: { id: 'price_m', currency: 'usd', tax_behavior: 'unspecified', currency_options: { aud: unspec, usd: unspec } },
  [LOOKUP_KEYS.yearly]: { id: 'price_y', currency: 'usd', tax_behavior: 'unspecified', currency_options: { aud: unspec } },
})

test('set-price-tax-behavior: a dry run makes no update call', async () => {
  const stripe = scriptStripe(twoPrices())
  const lines = []
  const out = await run(stripe, { apply: false, log: (l) => lines.push(l) })
  assert.equal(stripe.writes.length, 0)
  assert.equal(out.updated, 0)
  assert.ok(lines.some((l) => /would set/.test(l)))
})

test('set-price-tax-behavior: --apply updates only unspecified fields and never an exclusive one', async () => {
  const prices = twoPrices()
  prices[LOOKUP_KEYS.monthly].currency_options.usd = { tax_behavior: 'exclusive' }
  const stripe = scriptStripe(prices)
  const lines = []
  const out = await run(stripe, { apply: true, log: (l) => lines.push(l) })
  assert.equal(out.updated, 2)
  assert.deepEqual(stripe.writes[0], ['price_m', { tax_behavior: 'inclusive', currency_options: { aud: inc } }])
  assert.deepEqual(stripe.writes[1], ['price_y', { tax_behavior: 'inclusive', currency_options: { aud: inc } }])
  assert.ok(lines.some((l) => /exclusive and cannot be changed/.test(l)))
  const rerun = await run(stripe, { apply: true, log: () => {} })
  assert.equal(rerun.updated, 0, 'a second run has nothing to do')
})

test('set-price-tax-behavior: only the two Pro lookup keys are ever read or written', async () => {
  const asked = []
  const stripe = scriptStripe(twoPrices())
  const list = stripe.prices.list
  stripe.prices.list = async (p) => { asked.push(...p.lookup_keys); return list(p) }
  await run(stripe, { apply: true, log: () => {} })
  assert.deepEqual([...new Set(asked)].sort(), Object.values(LOOKUP_KEYS).sort())
})

test('set-price-tax-behavior: apply needs a matching mode, and no log line prints the key', () => {
  const src = stripComments(read('scripts/set-price-tax-behavior.js'))
  assert.match(src, /args\.apply && args\.mode !== keyMode/)
  // Every console call is checked: none interpolates or passes the key.
  for (const line of src.split('\n').filter((l) => /console\.(log|error)/.test(l))) {
    assert.doesNotMatch(line, /\bkey\b(?!Mode)|STRIPE_SECRET_KEY|err\?\.message/, line)
  }
})

// ---- copy -------------------------------------------------------------------

test('copy: the Pricing FAQ answer says prices include tax', () => {
  const src = read('src/pages/Pricing.jsx')
  assert.ok(src.includes("a: 'Yes. Prices include tax where it applies, so the price you see is the price you pay. Checkout shows the exact amount before you pay. For a tax invoice, ask support.'"))
})

test('copy: the Checkout page says prices include tax, above the Stripe embed', () => {
  const src = read('src/pages/Checkout.jsx')
  const line = src.indexOf('Prices include tax where applicable. By subscribing you agree to our')
  assert.ok(line > 0, 'the tax sentence is missing from the terms paragraph')
  assert.ok(line < src.indexOf('<CheckoutEmbed fetch'), 'the tax sentence must sit above the Stripe embed')
})

test('copy: the trial emails say the amount includes tax', () => {
  assert.match(read('api/_lib/trialReminder.js'), /The amount is \$\{price\} \$\{per\}, including any tax\./)
  assert.match(read('api/_lib/legalEmails.js'), /until you cancel\. Prices include tax where applicable\.`/)
})

test('copy: the new strings contain no em dash', () => {
  for (const s of ['Prices include tax where applicable.', ', including any tax.', 'Yes. Prices include tax where it applies']) {
    assert.doesNotMatch(s, /[\u2014\u2013]/)
  }
})
