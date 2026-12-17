/**
 * Sets the two Pro prices (looked up by their lookup keys) to tax INCLUSIVE, on
 * the price and on every currency option that is still `unspecified`.
 *
 * Stripe lets `tax_behavior` be set once, from `unspecified`, and never changed
 * after. So this is a one-way step and the default is a dry run that only reads
 * and prints a table.
 *
 * Usage:
 *   STRIPE_SECRET_KEY=sk_test_... node scripts/set-price-tax-behavior.js
 *   STRIPE_SECRET_KEY=sk_test_... node scripts/set-price-tax-behavior.js --apply --mode test
 *   STRIPE_SECRET_KEY=sk_live_... node scripts/set-price-tax-behavior.js --apply --mode live
 *
 * `--apply` needs `--mode` to match the key's prefix, so a live key cannot be
 * applied by a command written for test mode. A field already `inclusive` is
 * skipped; a field that is `exclusive` is skipped with a warning (it cannot be
 * changed, so that price would need replacing). Only the lookup keys in
 * api/_lib/pricing.js are touched. The key is never printed.
 */
import { pathToFileURL } from 'node:url'
import Stripe from 'stripe'
import { LOOKUP_KEYS } from '../api/_lib/pricing.js'

/** 'live', 'test', or null for a key whose prefix is neither. */
export function modeOfKey(key) {
  if (typeof key !== 'string') return null
  if (/^(sk|rk)_live_/.test(key)) return 'live'
  if (/^(sk|rk)_test_/.test(key)) return 'test'
  return null
}

/** `{ apply, mode }` from argv. An unknown flag is an error, not ignored. */
export function parseArgs(argv) {
  const out = { apply: false, mode: null, unknown: [] }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--apply') out.apply = true
    else if (a === '--mode') { out.mode = argv[i + 1] ?? null; i += 1 }
    else if (a.startsWith('--mode=')) out.mode = a.slice('--mode='.length)
    else out.unknown.push(a)
  }
  return out
}

/**
 * What to send for one price: `{ payload, skipped }`. `payload` is null when
 * nothing needs setting. `skipped` lists `exclusive` fields left alone.
 */
export function planPriceUpdate(price) {
  const payload = {}
  const skipped = []
  const consider = (label, behavior) => {
    if (behavior === 'inclusive') return false
    if (behavior === 'exclusive') { skipped.push(label); return false }
    return true
  }
  if (consider('base', price.tax_behavior)) payload.tax_behavior = 'inclusive'
  const options = {}
  for (const [cur, opt] of Object.entries(price.currency_options || {})) {
    if (consider(cur, opt?.tax_behavior)) options[cur] = { tax_behavior: 'inclusive' }
  }
  if (Object.keys(options).length) payload.currency_options = options
  return { payload: Object.keys(payload).length ? payload : null, skipped }
}

async function findPrice(stripe, lookupKey) {
  const found = await stripe.prices.list({
    lookup_keys: [lookupKey], active: true, limit: 1, expand: ['data.currency_options'],
  })
  return found.data[0] || null
}

const describe = (price) => [
  `base ${price.currency}=${price.tax_behavior || 'unspecified'}`,
  ...Object.entries(price.currency_options || {}).map(([c, o]) => `${c}=${o?.tax_behavior || 'unspecified'}`),
].join('  ')

/**
 * Runs the dry run or the apply. `log` receives every line printed (price ids
 * appear here only). Returns `{ updated, skipped, missing }`.
 */
export async function run(stripe, { apply, log = console.log }) {
  const result = { updated: 0, skipped: 0, missing: 0 }
  for (const [interval, lookupKey] of Object.entries(LOOKUP_KEYS)) {
    const price = await findPrice(stripe, lookupKey)
    if (!price) { result.missing += 1; log(`${interval}: no active price for ${lookupKey}`); continue }
    const { payload, skipped } = planPriceUpdate(price)
    log(`${interval}  ${price.id}  ${describe(price)}`)
    for (const label of skipped) {
      result.skipped += 1
      log(`  warning: ${label} is exclusive and cannot be changed; replace the price instead`)
    }
    if (!payload) { log('  nothing to do'); continue }
    log(`  ${apply ? 'setting' : 'would set'}: ${JSON.stringify(payload)}`)
    if (!apply) continue
    await stripe.prices.update(price.id, payload)
    result.updated += 1
    const after = await findPrice(stripe, lookupKey)
    log(`  now  ${after ? describe(after) : 'could not re-read'}`)
  }
  if (!apply) log('Dry run: nothing was written. Add --apply --mode <test|live> to set the fields above.')
  return result
}

async function main() {
  const key = process.env.STRIPE_SECRET_KEY
  const args = parseArgs(process.argv.slice(2))
  if (args.unknown.length) { console.error(`Unknown argument: ${args.unknown[0]}`); process.exit(1) }
  const keyMode = modeOfKey(key)
  if (!keyMode) { console.error('A Stripe test or live secret must be set in the environment.'); process.exit(1) }
  console.log(`Stripe ${keyMode} mode`)
  if (args.apply && args.mode !== keyMode) {
    console.error(`--apply needs --mode ${keyMode} to match the credential. Nothing was changed.`)
    process.exit(1)
  }
  await run(new Stripe(key), { apply: args.apply })
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isEntry) {
  main().catch((err) => {
    // Type only: a Stripe message for a bad key can quote part of the key.
    console.error('Failed:', err?.type || 'error')
    process.exit(1)
  })
}
