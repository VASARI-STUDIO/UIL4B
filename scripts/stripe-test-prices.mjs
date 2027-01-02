/**
 * Makes the UI L4B Pro product and its Monthly and Yearly prices in Stripe TEST
 * mode, in every currency the site sells in, with tax included.
 *
 *   npm run stripe:test-prices
 *
 * It asks for the test secret key and does not show, store or log it. A live key
 * is always refused, before any request is sent. Safe to run again: a price that
 * already matches is kept, and one that does not is replaced and archived.
 *
 * The amounts come from DEFAULT_PRICES in api/_lib/pricing.js. Checkout and
 * /api/get-prices find these prices by lookup key, so no price id has to be set.
 */
import { pathToFileURL } from 'node:url'
import Stripe from 'stripe'
import { proProductDescription } from '../api/_lib/plans.js'
import {
  BASE_CURRENCY, BILLING_INTERVALS, DEFAULT_PRICES, INTERVAL_COUNTS, INTERVAL_MAP, LOOKUP_KEYS,
  priceIsSellable, priceIsTaxInclusive, toCents,
} from '../api/_lib/pricing.js'
import { askHidden, holdsKey, modeOfKey } from './lib/stripe-key.mjs'

const PRODUCT_NAME = 'UI L4B Pro'

/** What Stripe is sent for one billing interval. */
export function priceParams(interval, productId) {
  const { [BASE_CURRENCY]: base, ...others } = DEFAULT_PRICES[interval]
  return {
    product: productId,
    currency: BASE_CURRENCY,
    unit_amount: toCents(base, BASE_CURRENCY),
    tax_behavior: 'inclusive',
    currency_options: Object.fromEntries(Object.entries(others).map(([currency, amount]) => (
      [currency, { unit_amount: toCents(amount, currency), tax_behavior: 'inclusive' }]
    ))),
    recurring: { interval: INTERVAL_MAP[interval], interval_count: INTERVAL_COUNTS[interval] },
    lookup_key: LOOKUP_KEYS[interval],
    transfer_lookup_key: true,
    nickname: `${PRODUCT_NAME} ${interval}`,
  }
}

/** Whether a price in Stripe already is what `priceParams` would make. */
export function priceMatches(price, interval) {
  if (!priceIsSellable(price, interval) || !priceIsTaxInclusive(price)) return false
  if (price.currency !== BASE_CURRENCY) return false
  return Object.entries(DEFAULT_PRICES[interval]).every(([currency, amount]) => {
    const cents = currency === BASE_CURRENCY ? price.unit_amount : price.currency_options[currency]?.unit_amount
    return cents === toCents(amount, currency)
  })
}

// Stripe marks every object with the mode it lives in. The key was already
// checked; this stops the run if an answer ever says otherwise.
function mustBeTest(object) {
  if (object?.livemode !== false) throw new Error('not-test-mode')
  return object
}

// The product the prices belong to: found by name, with the description the site sends.
async function proProduct(stripe) {
  const description = proProductDescription()
  const products = await stripe.products.list({ active: true, limit: 100 })
  const known = products.data.find((p) => p.name === PRODUCT_NAME)
  if (!known) return mustBeTest(await stripe.products.create({ name: PRODUCT_NAME, description }))
  mustBeTest(known)
  return known.description === description ? known : stripe.products.update(known.id, { description })
}

/** Makes or keeps the prices. `log` receives every line printed. */
export async function run(stripe, { log = console.log } = {}) {
  // Read first: nothing is written if the account answers as live.
  const found = {}
  for (const interval of BILLING_INTERVALS) {
    const list = await stripe.prices.list({
      lookup_keys: [LOOKUP_KEYS[interval]], active: true, limit: 1, expand: ['data.currency_options', 'data.product'],
    })
    found[interval] = list.data[0] ? mustBeTest(list.data[0]) : null
  }
  const product = await proProduct(stripe)
  const result = {}
  for (const interval of BILLING_INTERVALS) {
    const old = found[interval]
    if (priceMatches(old, interval)) {
      result[interval] = 'kept'
      log(`${interval}: already right (${old.id})`)
      continue
    }
    const made = mustBeTest(await stripe.prices.create(priceParams(interval, product.id)))
    if (old) await stripe.prices.update(old.id, { active: false })
    result[interval] = old ? 'replaced' : 'made'
    log(`${interval}: ${result[interval]} (${made.id})`)
  }
  return result
}

/** The whole command. Returns the exit code. `ask` and `connect` are replaced in tests. */
export async function main({
  argv = process.argv.slice(2), ask = askHidden, connect = (key) => new Stripe(key), log = console.log,
} = {}) {
  if (argv.length) {
    log(argv.some(holdsKey)
      ? 'Do not put a key in the command: it stays in the terminal’s history. Replace that key in Stripe, then run this again with nothing after it.'
      : 'This command takes no options. Run it on its own.')
    return 1
  }
  let key
  try {
    key = await ask('Paste the Stripe TEST secret key (it stays hidden), then press Enter: ')
  } catch {
    log('Run this in a PowerShell window, where the key can be hidden. Nothing was sent.')
    return 1
  }
  if (key === null) { log('Stopped. Nothing was sent.'); return 1 }
  const mode = modeOfKey(key)
  if (mode === 'live') {
    log('That is a LIVE key. This command only works with a test key. Nothing was sent to Stripe.')
    return 1
  }
  if (mode !== 'test') {
    log('That is not a Stripe secret key. It should start with sk_test_. Nothing was sent to Stripe.')
    return 1
  }
  try {
    await run(connect(key), { log })
  } catch (err) {
    // Never the message: Stripe quotes part of a bad key in it.
    log(err?.message === 'not-test-mode'
      ? 'Stripe answered in live mode, so this stopped.'
      : `Stripe refused the request (${err?.type || 'unknown error'}). Run this again; prices already made are kept.`)
    return 1
  }
  log('Done. The test prices are ready, with tax included.')
  return 0
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isEntry) process.exitCode = await main()
