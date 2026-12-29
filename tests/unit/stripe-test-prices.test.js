// The command that makes the Stripe TEST prices: it must refuse a live key before
// anything is sent, never repeat a key, and make prices checkout will accept.
import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { main, priceMatches, priceParams, run } from '../../scripts/stripe-test-prices.mjs'
import { askHidden, holdsKey, modeOfKey } from '../../scripts/lib/stripe-key.mjs'
import { proProductDescription } from '../../api/_lib/plans.js'
import {
  BILLING_INTERVALS, CURRENCY_CODES, DEFAULT_PRICES, LOOKUP_KEYS, priceIsSellable, priceIsTaxInclusive,
} from '../../api/_lib/pricing.js'

// Built at run time so no key-shaped text sits in this file.
const keyOf = (kind, mode) => [kind, mode, 'abcDEF123456'].join('_')

/** A small Stripe that keeps what it is sent. */
function fakeStripe({ livemode = false } = {}) {
  const products = []
  const prices = []
  const calls = []
  let n = 0
  const withProduct = (p) => ({ ...p, product: products.find((x) => x.id === p.product) })
  return {
    calls, prices: {
      async list({ lookup_keys: [lk] }) { calls.push('prices.list'); return { data: prices.filter((p) => p.active && p.lookup_key === lk).map(withProduct) } },
      async create(params) {
        calls.push('prices.create')
        for (const p of prices) if (p.lookup_key === params.lookup_key) p.lookup_key = null
        const price = { id: `price_${n += 1}`, active: true, livemode, ...params }
        price.currency_options = { ...params.currency_options, [params.currency]: { unit_amount: params.unit_amount, tax_behavior: params.tax_behavior } }
        prices.push(price)
        return price
      },
      async update(id, change) { calls.push('prices.update'); return Object.assign(prices.find((p) => p.id === id), change) },
    },
    products: {
      async list() { calls.push('products.list'); return { data: products } },
      async create(params) { calls.push('products.create'); const p = { id: 'prod_1', active: true, livemode, ...params }; products.push(p); return p },
      async update(id, change) { calls.push('products.update'); return Object.assign(products.find((p) => p.id === id), change) },
    },
    all: { products, prices },
  }
}

const refuses = async (key, argv = []) => {
  const lines = []
  let connected = false
  const code = await main({ argv, ask: async () => key, connect: () => { connected = true; return fakeStripe() }, log: (l) => lines.push(l) })
  return { code, connected, text: lines.join('\n') }
}

test('a live key is refused before anything is sent, secret or restricted', async () => {
  for (const kind of ['sk', 'rk']) {
    const { code, connected, text } = await refuses(keyOf(kind, 'live'))
    assert.equal(code, 1)
    assert.equal(connected, false, 'a client was made with a live key')
    assert.match(text, /LIVE key/)
    assert.doesNotMatch(text, /abcDEF/)
  }
})

test('no option lets a live key through', async () => {
  for (const argv of [['--live'], ['--mode', 'live'], ['--force']]) {
    const { code, connected } = await refuses(keyOf('sk', 'live'), argv)
    assert.deepEqual([code, connected], [1, false])
  }
})

test('anything that is not a test secret key is refused', async () => {
  for (const key of ['', 'hello', keyOf('pk', 'test'), `x${keyOf('sk', 'test')}`, `${keyOf('sk', 'test')} ${keyOf('sk', 'live')}`, null]) {
    const { code, connected } = await refuses(key)
    assert.deepEqual([code, connected], [1, false], String(key))
  }
  assert.equal(modeOfKey(keyOf('rk', 'test')), 'test')
})

test('a key given in the command is refused and not repeated', async () => {
  const { code, connected, text } = await refuses(keyOf('sk', 'test'), [keyOf('sk', 'test')])
  assert.deepEqual([code, connected], [1, false])
  assert.doesNotMatch(text, /abcDEF/)
  assert.equal(holdsKey('--mode'), false)
})

test('a Stripe error is reported by type, never by its message', async () => {
  const lines = []
  const stripe = fakeStripe()
  stripe.prices.list = async () => { throw Object.assign(new Error(`Invalid API Key: ${keyOf('sk', 'test')}`), { type: 'StripeAuthenticationError' }) }
  const code = await main({ argv: [], ask: async () => keyOf('sk', 'test'), connect: () => stripe, log: (l) => lines.push(l) })
  assert.equal(code, 1)
  assert.match(lines.join('\n'), /StripeAuthenticationError/)
  assert.doesNotMatch(lines.join('\n'), /abcDEF/)
})

test('it makes two prices checkout accepts, at the site’s amounts in every currency', async () => {
  const stripe = fakeStripe()
  assert.deepEqual(await run(stripe, { log: () => {} }), { monthly: 'made', yearly: 'made' })
  assert.equal(stripe.all.products[0].description, proProductDescription())
  for (const interval of BILLING_INTERVALS) {
    const { data: [price] } = await stripe.prices.list({ lookup_keys: [LOOKUP_KEYS[interval]] })
    assert.ok(priceIsSellable(price, interval))
    assert.ok(priceIsTaxInclusive(price))
    assert.deepEqual(Object.keys(price.currency_options).sort(), [...CURRENCY_CODES].sort())
    assert.equal(price.currency_options.aud.unit_amount, DEFAULT_PRICES[interval].aud * 100)
    assert.ok(priceMatches(price, interval))
  }
  assert.equal(priceParams('yearly', 'p').currency_options.usd, undefined, 'the base currency is not an option of itself')
})

test('a second run changes nothing, and a wrong price is replaced and archived', async () => {
  const stripe = fakeStripe()
  await run(stripe, { log: () => {} })
  stripe.calls.length = 0
  assert.deepEqual(await run(stripe, { log: () => {} }), { monthly: 'kept', yearly: 'kept' })
  assert.deepEqual(stripe.calls.filter((c) => !c.endsWith('.list')), [])
  const wrong = stripe.all.prices[0]
  wrong.unit_amount = 499
  assert.equal((await run(stripe, { log: () => {} })).monthly, 'replaced')
  assert.equal(wrong.active, false)
})

test('it stops without writing if Stripe answers in live mode', async () => {
  const stripe = fakeStripe()
  await run(stripe, { log: () => {} })
  for (const p of stripe.all.prices) p.livemode = true
  stripe.calls.length = 0
  await assert.rejects(run(stripe, { log: () => {} }), /not-test-mode/)
  assert.deepEqual(stripe.calls.filter((c) => !c.endsWith('.list')), [])
})

function terminal() {
  const input = Object.assign(new EventEmitter(), { isTTY: true, raw: [], setRawMode(on) { this.raw.push(on) }, setEncoding() {}, resume() {}, pause() {} })
  const shown = []
  return { input, output: { write: (t) => { shown.push(t); return true } }, shown }
}

test('the key is hidden while it is typed or pasted', async () => {
  const { input, output, shown } = terminal()
  const answer = askHidden('Key: ', { input, output })
  assert.deepEqual(input.raw, [true], 'echo is off before anything is typed')
  input.emit('data', `\u001b[200~${keyOf('sk', 'test')}x\u001b[201~`)
  input.emit('data', '\u007f')
  input.emit('data', '\r')
  assert.equal(await answer, keyOf('sk', 'test'))
  assert.deepEqual(shown, ['Key: ', '\n'])
  assert.deepEqual(input.raw, [true, false])
})

test('Ctrl+C stops it, and without a terminal it does not ask', async () => {
  const { input, output } = terminal()
  const answer = askHidden('Key: ', { input, output })
  input.emit('data', '\u0003')
  assert.equal(await answer, null)
  await assert.rejects(askHidden('Key: ', { input: { isTTY: false }, output }), /no-terminal/)
})
