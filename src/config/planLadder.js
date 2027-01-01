// The ONE client-side description of the Pro plan ladder: which intervals we
// offer, what each one costs per month, and which of them can actually reach
// checkout. Every surface that quotes a plan price imports from here.
//
// ─────────────────────────────────────────────────────────────────────────────
// THE AMOUNTS BELOW ARE DISPLAY FALLBACKS. THEY ARE NOT WHAT STRIPE CHARGES.
//
//     `approvedTotal` below is the approved ladder: $7 monthly · $48 yearly.
//
// api/_lib/pricing.js holds the same USD fallbacks; tests/unit/price-ladder.test.js fails if they differ.
//
//     Both files hold DISPLAY fallbacks. The amounts Stripe charges live in
//     Stripe price objects (STRIPE_PRICE_MONTHLY / STRIPE_PRICE_YEARLY, or the
//     lookup keys), which are configured in the Stripe dashboard, not in this
//     repository. The ladder below is the part a reader needs and it is all
//     here.
//
//     Consequences, by design rather than by accident:
//       1. Live prices WIN. When /api/get-prices returns an amount for an
//          interval, that amount is displayed — we never advertise a number we
//          do not charge. `approvedTotal` is only the pre-settle fallback.
//       2. A tier with no `checkoutPlan` is NOT rendered by the upgrade modal.
//          src/pages/Checkout.jsx only accepts the plans in its own table
//          (monthly, yearly); offering anything else would dead-end
//          on "Invalid checkout selection".
//       3. The "from $X/month" headline is COMPUTED from whatever is actually
//          renderable, never typed. If the ladder changes, the headline follows.
// ─────────────────────────────────────────────────────────────────────────────

// Extension is explicit so plain Node ESM can load this module too — that is
// what lets tests/unit/price-ladder.test.js import the REAL ladder rather than
// regex-scraping this file's source. Vite resolves it identically.
import { PRICE_SYMBOLS } from '../utils/currency.js'
import { minorUnitExponent } from '../utils/currencyUnits.js'
import { BILLED_EVERY } from '../utils/billingCadence.js'

// `trialDays` MIRRORS api/_lib/pricing.js#TRIAL_DAYS, which is what Stripe is
// actually told. Saying "start your free trial" over a plan that bills
// immediately would be exactly the manufactured promise this ladder must
// avoid, so the CTA reads the flag — and a flag that disagrees with the
// server is the same lie with an extra step, which is why
// tests/unit/trial-cadence.test.js compares the two tables.
//
// THE TRIAL IS EARNED BY THE CADENCE. Monthly bills today and says so;
// yearly gets seven days.
export const PLAN_LADDER = Object.freeze([
  Object.freeze({
    id: 'monthly',
    label: 'Monthly',
    cadence: 'billed monthly',
    months: 1,
    liveKey: 'monthly',
    checkoutPlan: 'monthly',
    approvedTotal: 7,
    trialDays: 0,
  }),
  Object.freeze({
    id: 'yearly',
    label: 'Yearly',
    cadence: 'billed once a year',
    months: 12,
    liveKey: 'yearly',
    checkoutPlan: 'yearly',
    approvedTotal: 48,
    trialDays: 7,
    best: true,
  }),
])

// Display currency for the `approvedTotal` fallbacks. The ladder was approved in
// USD; api/_lib/pricing.js also has BASE_CURRENCY = 'usd'.
export const APPROVED_CURRENCY = 'usd'

// Money for reading, not for arithmetic. `formatCurrency` in utils/currency.js
// always renders two decimals, which is right on an invoice and wrong on a
// 44px headline number — "$4.00/month" makes the eye check the cents. Whole
// amounts lose the cents here; anything with real cents keeps them.
//
// A bare "$" reads as the page's own dollar. When the amount is USD but the page
// is in another currency, pass `qualify` and it prints "US$", the way the other
// dollar currencies already carry their prefix.
export function formatMoney(amount, currency = APPROVED_CURRENCY, { qualify = false } = {}) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null
  const symbol = qualify && currency === 'usd' ? 'US$' : (PRICE_SYMBOLS[currency] || `${currency.toUpperCase()} `)
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.005
  return `${symbol}${isWhole ? Math.round(amount) : amount.toFixed(Math.max(2, minorUnitExponent(currency)))}`
}

// A total spread over its months, in the smallest coin of the currency. It rounds UP: $48/12 is
// exactly $4, and $39.99/12 is $3.34, never $3.33, so the monthly figure is never less than what is paid.
export function perMonthOf(total, months, currency = APPROVED_CURRENCY) {
  if (typeof total !== 'number' || !Number.isFinite(total) || !months) return null
  const unit = 10 ** minorUnitExponent(currency)
  return Math.ceil(Math.round((total / months) * unit * 1e6) / 1e6) / unit
}

/**
 * The amount Stripe will actually charge for `liveKey` in `currency`, or
 * undefined when the price service has no live price for that pair.
 *
 * /api/get-prices fills EVERY cadence and currency, from DEFAULT_PRICES when
 * Stripe has nothing, and says so beside the numbers: `source[cadence]` is
 * 'live' or 'fallback', and `currencyAvailability[cadence][currency]` is true
 * only when the live Stripe price carries that currency. A fallback amount is
 * a display default, not a price, so it is never returned here: showing it
 * buys a trial button that ends in a 503 at checkout.
 *
 * It fails closed: a payload that does not say the pair is live (no
 * `currencyAvailability`, or false for it) has no live price. The route always
 * sends both fields.
 */
export function livePriceOf(prices, liveKey, currency) {
  const amount = prices?.[liveKey]?.[currency]
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return undefined
  const source = prices?.source?.[liveKey]
  if (source !== undefined && source !== 'live') return undefined
  if (prices?.currencyAvailability?.[liveKey]?.[currency] !== true) return undefined
  return amount
}

// Resolve the ladder against whatever the live price service returned.
//
// `prices` is the raw payload from usePrices() — { monthly: { usd: 4.99 }, … } —
// NOT the pre-formatted useProPrice() view, because per-month arithmetic needs
// numbers. `settled` is that hook's flag; until it flips we are still loading
// and callers should hold a skeleton rather than flash the fallback.
export function resolvePlanLadder({ prices, currency = APPROVED_CURRENCY } = {}) {
  return PLAN_LADDER.map((plan) => {
    const live = livePriceOf(prices, plan.liveKey, currency)
    const isLive = typeof live === 'number'
    const total = isLive ? live : plan.approvedTotal
    const planCurrency = isLive ? currency : APPROVED_CURRENCY
    const perMonth = perMonthOf(total, plan.months, planCurrency)
    return {
      ...plan,
      total,
      perMonth,
      currency: planCurrency,
      // True when this amount came from the price service, i.e. it is the amount
      // Stripe will charge. False means we are quoting the approved ladder.
      isLive,
      // Renderable at all: something has to accept the click.
      purchasable: !!plan.checkoutPlan,
      perMonthLabel: formatMoney(perMonth, planCurrency),
      totalLabel: formatMoney(total, planCurrency),
    }
  })
}

// Only the tiers a user can actually buy today.
export function purchasablePlans(resolved) {
  return resolved.filter((p) => p.purchasable)
}

// Only the tiers whose amount is the live price Stripe will charge.
export function livePlans(resolved) {
  return purchasablePlans(resolved).filter((p) => p.isLive)
}

// The honest headline: the cheapest per-month figure among the tiers we will
// actually sell. Never typed into copy.
//
// Rates are compared in one currency only. When any tier is live, only live
// tiers compete (a US$ fallback never undercuts an A$ price Stripe charges);
// with none live, as on the static pages, the approved ladder competes as it is.
export function cheapestPerMonth(resolved) {
  const priced = purchasablePlans(resolved).filter((p) => typeof p.perMonth === 'number')
  const pool = priced.some((p) => p.isLive) ? priced.filter((p) => p.isLive) : priced
  if (!pool.length) return null
  const candidates = pool.filter((p) => p.currency === pool[0].currency)
  return candidates.reduce((low, p) => (p.perMonth < low.perMonth ? p : low), candidates[0])
}

/**
 * What a Pro pop-up or lock says about money: the cheapest live plan, as a month.
 * Null without a live price in this currency, so an amount that cannot be charged is never quoted.
 *   amount  'A$8'     billed  'billed yearly at A$96' ('' for a plan billed monthly)
 *   terms   '7 days free, cancel any time.'
 */
export function leadOffer({ prices, currency = APPROVED_CURRENCY } = {}) {
  const live = livePlans(resolvePlanLadder({ prices, currency }))
  const plan = live.length ? cheapestPerMonth(live) : null
  return plan ? offerWords(plan) : null
}

export function offerWords(plan) {
  const money = (n) => formatMoney(n, plan.currency, { qualify: true })
  return {
    plan,
    amount: money(plan.perMonth),
    billed: plan.months > 1 ? `billed ${BILLED_EVERY[plan.id]} at ${money(plan.total)}` : '',
    terms: plan.trialDays > 0 ? `${plan.trialDays} days free, cancel any time.` : 'Cancel any time.',
  }
}

// "Save 43%" against the monthly rate. Returns 0 rather than a negative or a
// rounding-noise 1% — a badge that says "save 1%" is worse than no badge.
export function savingsVsMonthly(plan, resolved) {
  const monthly = resolved.find((p) => p.id === 'monthly')
  if (!monthly?.perMonth || !plan?.perMonth || plan.id === 'monthly') return 0
  // Two rates in two currencies (a live A$ yearly beside the US$ monthly
  // fallback) are not comparable, so there is no saving to state.
  if (monthly.currency !== plan.currency) return 0
  const pct = Math.round((1 - plan.perMonth / monthly.perMonth) * 100)
  return pct >= 5 ? pct : 0
}
