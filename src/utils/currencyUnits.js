// Stripe minor units <-> display amounts, per currency. Pure and isomorphic:
// `src` and `api` both import it, so there is one answer to "how many decimals".
// Never divide or multiply a Stripe amount by a flat 100.
// Source: https://docs.stripe.com/currencies ("Zero-decimal currencies" and
// "Three-decimal currencies").

const ZERO_DECIMAL = new Set([
  'bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mga', 'pyg', 'rwf', 'ugx', 'vnd', 'vuv', 'xaf', 'xof', 'xpf',
])
const THREE_DECIMAL = new Set(['bhd', 'jod', 'kwd', 'omr', 'tnd'])

// ISK, HUF and TWD are deliberately NOT here. Their ISO exponent differs (ISK is
// 0, HUF and TWD are 2), but Stripe still sends and expects them in x100 units,
// so they stay at exponent 2. Intl's own fraction digits would disagree for ISK.

/** Decimal places Stripe uses for the currency's minor unit: 0, 2 or 3. */
export function minorUnitExponent(currency) {
  const code = String(currency || '').toLowerCase()
  if (ZERO_DECIMAL.has(code)) return 0
  if (THREE_DECIMAL.has(code)) return 3
  return 2
}

/** A Stripe amount (minor units) as a display amount, e.g. 1234 kwd -> 1.234. */
export function fromMinorUnits(amount, currency) {
  return Math.round(Number(amount)) / 10 ** minorUnitExponent(currency)
}

/** A display amount as the integer Stripe expects, e.g. 1.234 kwd -> 1234. */
export function toMinorUnits(amount, currency) {
  return Math.round(Number(amount) * 10 ** minorUnitExponent(currency))
}
