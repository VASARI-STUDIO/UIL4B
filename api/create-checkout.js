import { adminAuth, adminDb, credentialProblem } from './_lib/firebase-admin.js'
import { getStripeServer } from './_lib/stripe.js'
import {
  CURRENCY_CODES,
  BILLING_INTERVALS,
  LOOKUP_KEYS,
  PRICE_ENV_KEYS,
  priceIsSellable,
  priceIsTaxInclusive,
  automaticTaxEnabled,
  trialDaysFor,
} from './_lib/pricing.js'
import { ensureStripeCustomer, parseBillingInterval } from './_lib/billing.js'
import { planForUser } from './_lib/plans.js'
import { failRequest } from './_lib/http.js'
import { allowedOrigins, resolveOrigin } from './_lib/origins.js'
import { clientIp, consume } from './_lib/rateLimit.js'

// Opening a checkout creates a Stripe customer on first use and a session every
// time, and a free account costs nothing to make, so a script with a stream of
// throwaway accounts could otherwise create Stripe objects without limit. The
// per-account limit stops one login looping; the per-address limit stops many
// logins from one machine. A real buyer opens a checkout a handful of times.
// The per-address figure is higher because an office, a school or a mobile
// carrier puts many real buyers behind one address.
export const CHECKOUT_LIMITS = Object.freeze({
  perUid: Object.freeze({ limit: 10, windowMs: 60 * 60 * 1000 }),
  perIp: Object.freeze({ limit: 60, windowMs: 60 * 60 * 1000 }),
})

/**
 * Counts this request against both limits. Returns null when it may go ahead,
 * or `{ retryAfter }` (whole seconds) for the first limit that is spent. The
 * account is checked first, so a refused account does not use up the shared
 * address allowance.
 *
 * A request with no address at all is REFUSED (`{ noAddress: true }`), not
 * counted against the account alone: consume() skips an empty key, so passing
 * one through would exempt the request from the per-address limit. Vercel
 * always supplies an address, so a blank one is not a real buyer's request.
 * Nothing is counted for it.
 *
 * Both limits fail CLOSED on a database outage (`failOpen: false`): a refused
 * call costs the buyer a retry, while an uncounted one creates Stripe objects.
 */
export async function checkoutRateLimit(db, { uid, ip, now = Date.now() }) {
  if (!ip) return { noAddress: true, retryAfter: 0 }
  const uidVerdict = await consume(db, { bucket: 'checkout-uid', key: uid, ...CHECKOUT_LIMITS.perUid, now, failOpen: false })
  if (!uidVerdict.allowed) return { retryAfter: uidVerdict.retryAfter }
  const ipVerdict = await consume(db, { bucket: 'checkout-ip', key: ip, ...CHECKOUT_LIMITS.perIp, now, failOpen: false })
  if (!ipVerdict.allowed) return { retryAfter: ipVerdict.retryAfter }
  return null
}

// Resolved price ids, per interval, for a few minutes. Short enough that a
// price archived in Stripe stops being sold on the next refresh; only a
// sellable price is ever cached, so a fixed configuration is picked up at once.
export const PRICE_CACHE_TTL_MS = 5 * 60 * 1000
const priceCache = new Map()

/**
 * Forget the cached price for `interval`, so the next checkout re-reads Stripe.
 * Pass '*' to forget every interval. A missing or unknown interval does nothing,
 * so a failed parse can never empty the whole cache by accident.
 */
export function forgetCachedPrice(interval, cache = priceCache) {
  if (interval === '*') cache.clear()
  else if (interval) cache.delete(interval)
}

/**
 * Whether a Stripe error from creating a session says the PRICE cannot be sold:
 * archived, on an inactive product, or gone. That is a price that was sellable
 * when it was cached and is not now, so the customer is told it is unavailable
 * instead of seeing a generic failure. Two shapes count, both invalid_request_error:
 * `resource_missing` on the line item's price, or a message saying the price or
 * product is inactive or archived. A `param` that merely mentions "price" is not
 * enough: it would also match an error about the customer's locked currency.
 */
export function isUnsellablePriceError(err) {
  if (!err) return false
  const invalidRequest = err.type === 'StripeInvalidRequestError' || err.rawType === 'invalid_request_error'
  if (!invalidRequest) return false
  if (err.code === 'resource_missing' && typeof err.param === 'string' && /price/i.test(err.param)) return true
  const message = typeof err.message === 'string' ? err.message : ''
  return /\b(price|product)\b[^.]*\b(inactive|archived|not active|no longer active)\b/i.test(message)
    || /\b(inactive|archived)\b[^.]*\b(price|product)\b/i.test(message)
}

const priceUnavailableMessage = (interval) =>
  `The ${interval} price is temporarily unavailable. Nothing has been charged.`

/**
 * The Stripe price a checkout for `interval` charges, or null when there is no
 * sellable one.
 *
 * A configured STRIPE_PRICE_* id is used only while Stripe reports it sellable
 * (active, on the right recurrence). Otherwise the interval's lookup key
 * decides, which is the same rule /api/get-prices uses to choose the price it
 * shows. A Stripe error while resolving also yields null, so the caller answers
 * with its "temporarily unavailable" response instead of a failed session.
 *
 * `env`, `cache` and `now` are injectable for tests/unit/checkout-price-guard.test.js.
 */
export async function resolvePrice(stripe, interval, opts) {
  const detail = await resolvePriceDetail(stripe, interval, opts)
  return detail ? detail.id : null
}

/**
 * Same resolution as resolvePrice, but returns `{ id, taxInclusive }` (or null).
 * `taxInclusive` is whether the price and every currency option state that the
 * amount includes tax (see priceIsTaxInclusive), read from the same Stripe
 * object that was judged sellable, and cached with the id.
 */
export async function resolvePriceDetail(stripe, interval, { env = process.env, cache = priceCache, now = Date.now() } = {}) {
  const key = parseBillingInterval(interval)
  if (!key) return null
  const hit = cache.get(key)
  if (hit && now - hit.at < PRICE_CACHE_TTL_MS) return { id: hit.id, taxInclusive: hit.taxInclusive === true }

  const envKey = PRICE_ENV_KEYS[key]
  const envPrice = env[envKey]
  if (envPrice) {
    try {
      const price = await stripe.prices.retrieve(envPrice, { expand: ['product', 'currency_options'] })
      if (priceIsSellable(price, key)) {
        const taxInclusive = priceIsTaxInclusive(price)
        cache.set(key, { id: envPrice, taxInclusive, at: now })
        return { id: envPrice, taxInclusive }
      }
      console.error('create-checkout: the configured price is not sellable — resolving by lookup key instead', {
        interval: key, envKey, active: price?.active ?? null, recurring: price?.recurring?.interval ?? null,
      })
    } catch (err) {
      console.error('create-checkout: the configured price could not be read — resolving by lookup key instead', {
        interval: key, envKey, error: err?.message, type: err?.type,
      })
    }
  }

  try {
    const found = await stripe.prices.list({ lookup_keys: [LOOKUP_KEYS[key]], active: true, limit: 1, expand: ['data.product', 'data.currency_options'] })
    const price = found?.data?.[0]
    if (!priceIsSellable(price, key)) return null
    const taxInclusive = priceIsTaxInclusive(price)
    cache.set(key, { id: price.id, taxInclusive, at: now })
    return { id: price.id, taxInclusive }
  } catch (err) {
    console.error('create-checkout: the price lookup failed', {
      interval: key, error: err?.message, type: err?.type,
    })
    return null
  }
}

/**
 * The 400 answer for an interval that cannot be bought, or null when it can.
 * Pro is sold as a subscription only, so a request for a one-off purchase gets
 * its own message rather than the generic list.
 */
export function intervalRefusal(rawInterval) {
  if (parseBillingInterval(rawInterval)) return null
  if (rawInterval === 'lifetime') {
    return { status: 400, error: 'Pro is sold as a monthly or yearly subscription. There is no one-off purchase. Nothing has been charged.' }
  }
  return { status: 400, error: `interval must be one of: ${BILLING_INTERVALS.join(', ')}` }
}

/**
 * Whether Stripe refused a session because the account has no Terms of Service
 * URL set (Dashboard > Settings > Public details), which consent collection needs.
 * Stripe's wording is not a stable contract, so spaces, hyphens and the
 * `terms_of_service` parameter spelling all count. Only a Stripe invalid-request
 * error (HTTP 400) qualifies, so a network, auth or server failure whose text
 * happens to mention the Terms is never retried.
 */
export function isTermsUrlError(err) {
  if (!err) return false
  if (err.type !== 'StripeInvalidRequestError' && err.statusCode !== 400) return false
  const message = String(err.message || '')
  const termsMention = /terms[\s_-]*of[\s_-]*service/i.test(message) || /consent_collection/i.test(String(err.param || ''))
  return termsMention && /url/i.test(message)
}

// Logged when the Terms-URL fallback below drops consent collection.
export const CONSENT_DROPPED_TAG = '[checkout] consent_collection dropped: terms URL not set'

/**
 * Create the Checkout Session. If Stripe rejects it only because the account has
 * no Terms of Service URL yet, retry once without consent collection so checkout
 * keeps working; any other error is thrown unchanged.
 */
export async function createSession(stripe, params) {
  let current = params
  // Each fallback is used at most once, so this makes at most three requests.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await stripe.checkout.sessions.create(current)
    } catch (err) {
      if (current.consent_collection && isTermsUrlError(err)) {
        // An error, not a warning: sessions created on this path carry no recorded
        // Terms agreement, so it has to stand out in the logs. The tag is fixed text
        // only, with no error message, key or uid.
        console.error(CONSENT_DROPPED_TAG)
        const { consent_collection: _omitted, ...withoutConsent } = current
        current = withoutConsent
        continue
      }
      if (current.automatic_tax && isTaxSetupError(err)) {
        console.error(TAX_DROPPED_TAG)
        current = withoutAutomaticTax(current)
        continue
      }
      throw err
    }
  }
  return stripe.checkout.sessions.create(current)
}

// Logged when automatic tax is skipped or dropped. Fixed text only: no price id,
// error message, key or uid.
export const TAX_SKIPPED_TAG = '[checkout] automatic_tax skipped: price not inclusive'
export const TAX_DROPPED_TAG = '[checkout] automatic_tax dropped: Stripe Tax not ready'

/**
 * Whether Stripe refused a session because automatic tax is not usable on this
 * account yet (Stripe Tax not active, no head-office address, no customer
 * location). Narrow on purpose: only a 400 invalid-request error that names
 * automatic tax or Stripe Tax. Dropping tax charges exactly the shown price, so
 * the retry is safe, but an unrelated error must never be retried as this one.
 */
export function isTaxSetupError(err) {
  if (!err) return false
  if (err.type !== 'StripeInvalidRequestError' && err.statusCode !== 400) return false
  const param = String(err.param || '')
  if (/automatic_tax|customer_update|billing_address_collection/i.test(param)) return true
  return /automatic[\s_-]*tax|stripe[\s_-]*tax|tax[\s_-]*settings|head[\s_-]*office/i.test(String(err.message || ''))
}

/**
 * Adds the automatic-tax parameters to a copy of `params`, only when the flag is
 * "1" AND the price is tax inclusive. A flag with a non-inclusive price logs
 * TAX_SKIPPED_TAG and returns the params as they were: no tax parameter charges
 * exactly the shown price, so this never overcharges.
 *
 * `customer` is always set on this route, so `customer_update.address` is
 * required for Stripe to save the address the tax is worked out from.
 */
export function withAutomaticTax(params, { taxInclusive, env = process.env } = {}) {
  if (!automaticTaxEnabled(env)) return params
  if (taxInclusive !== true) {
    console.error(TAX_SKIPPED_TAG)
    return params
  }
  return {
    ...params,
    automatic_tax: { enabled: true },
    billing_address_collection: 'auto',
    customer_update: { address: 'auto' },
  }
}

function withoutAutomaticTax(params) {
  const { automatic_tax: _a, billing_address_collection: _b, customer_update: _c, ...rest } = params
  return rest
}

/**
 * True only when automatic tax was requested and the session's total is MORE
 * than its subtotal, both numbers: tax has been added on top of the shown
 * price. Equal totals, a lower total (a discount) or absent fields are fine.
 * A last check only: at create Stripe knows the tax just for a customer with a
 * saved address; a new buyer's tax is worked out after they type theirs. The
 * control that keeps the charge at the shown price is priceIsTaxInclusive.
 */
export function taxOverchargesSession(session, params) {
  if (!params?.automatic_tax?.enabled) return false
  const total = session?.amount_total
  const subtotal = session?.amount_subtotal
  return typeof total === 'number' && typeof subtotal === 'number' && total > subtotal
}

/**
 * The currency (lowercase ISO) a session was actually created in, or null when
 * that is not known. The session's own currency wins; failing that, the
 * currency we asked for counts only while it is in the final params. A session
 * is never opened without the requested currency (createSessionInCurrency
 * refuses instead), so the answer never names a currency Stripe did not use.
 */
export function sessionCurrency(session, params) {
  const reported = typeof session?.currency === 'string' ? session.currency.trim().toLowerCase() : ''
  if (reported) return reported
  const asked = typeof params?.currency === 'string' ? params.currency.trim().toLowerCase() : ''
  return asked || null
}

/**
 * The 400 answer for a currency the request names but this route does not
 * sell, or null when it is fine (or absent). An unrecognised currency used to
 * be dropped without a word, which opened the session in whatever currency
 * Stripe defaulted to, not the one the buyer saw.
 */
export function currencyRefusal(rawCurrency) {
  if (rawCurrency === undefined || rawCurrency === null) return null
  if (typeof rawCurrency === 'string' && CURRENCY_CODES.includes(rawCurrency.toLowerCase())) return null
  return { status: 400, error: `currency must be one of: ${CURRENCY_CODES.join(', ')}. Nothing has been charged.` }
}

// Stripe refuses a currency it cannot honour on this session: the price has no
// option for it, or the customer is locked to another currency by an earlier
// subscription. Both name the currency.
// Stripe's own `param` decides when it names one; the message is read only when
// it does not, so an error about another field never counts as a currency one.
function isCurrencyError(err) {
  if (typeof err?.param === 'string' && err.param) return err.param === 'currency'
  return /currenc/i.test(String(err?.message || ''))
}

/**
 * Opens the checkout session in the currency the buyer was shown. If Stripe
 * cannot honour that currency the answer is a refusal, never a retry without
 * it: a session with no currency opens in the price's base currency or the
 * customer's locked one, and the buyer would be charged an amount they were
 * not shown. Any other Stripe error is thrown for the caller's generic answer.
 *
 * Returns `{ session }` or `{ refusal: { status, error } }`.
 */
export async function createSessionInCurrency(stripe, sessionParams, wantCurrency) {
  const params = wantCurrency ? { ...sessionParams, currency: wantCurrency } : sessionParams
  try {
    return { session: await createSession(stripe, params) }
  } catch (err) {
    if (wantCurrency && isCurrencyError(err)) {
      console.error('create-checkout: Stripe cannot open the session in the requested currency — refusing rather than switching currency', {
        currency: wantCurrency, error: err?.message, type: err?.type, param: err?.param,
      })
      return {
        refusal: {
          status: 409,
          error: `Checkout can't be opened in ${wantCurrency.toUpperCase()} for this account right now. Nothing has been charged.`,
        },
      }
    }
    throw err
  }
}

export default async function handler(req, res) {
  // An allowlisted origin is reflected, anything else gets no CORS header at
  // all — the same allowlist and the same shape as api/support.js, which
  // records the reasoning. `*` was not a CSRF hole here (the bearer token below
  // is the only credential and a browser never attaches it by itself), it was
  // simply wider than anything that needs it.
  const origin = req.headers.origin
  if (origin && allowedOrigins().includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  // Checked first: an interval that cannot be bought needs no account, token
  // or Stripe call to refuse.
  const refusal = intervalRefusal(req.body?.interval)
  if (refusal) return res.status(refusal.status).json({ error: refusal.error })
  const badCurrency = currencyRefusal(req.body?.currency)
  if (badCurrency) return res.status(badCurrency.status).json({ error: badCurrency.error })

  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing auth token' })
  }

  const cred = credentialProblem()
  if (cred) {
    // The credential explanation names the env var and the exact failure mode,
    // so it stays server-side; the browser gets the reference id instead.
    return failRequest(res, {
      status: 500,
      scope: 'create-checkout credential problem',
      message: 'Payments are temporarily unavailable due to a server configuration issue. No payment was taken.',
      context: { credential: cred },
    })
  }

  let uid
  let email
  let emailVerified
  try {
    const decoded = await adminAuth().verifyIdToken(authHeader.slice(7))
    uid = decoded.uid
    email = decoded.email || null
    emailVerified = decoded.email_verified === true
  } catch (e) {
    return res.status(401).json({ error: e?.code === 'auth/id-token-expired' ? 'Session expired — please sign in again' : 'Invalid auth token' })
  }

  // Paying needs a verified email. Google sign-ins arrive verified; a password
  // account is asked to verify first. Placed before the rate limit on purpose:
  // this refusal does no Firestore or Stripe work, so there is nothing to
  // protect, and counting it would let an unverified account spend the allowance
  // it needs once it has verified. The client reads `code` to offer the link.
  if (!emailVerified) {
    return res.status(403).json({
      code: 'email-unverified',
      error: 'Verify your email address before subscribing. Nothing has been charged.',
    })
  }

  // After the body checks above and the token check, so a malformed or unsigned
  // call never uses up anyone's allowance, and before any Stripe work.
  const limited = await checkoutRateLimit(adminDb(), { uid, ip: clientIp(req) })
  if (limited?.noAddress) {
    return res.status(400).json({ error: 'Your connection could not be identified, so checkout cannot open. Nothing has been charged.' })
  }
  if (limited) {
    res.setHeader('Retry-After', String(limited.retryAfter))
    return res.status(429).json({
      error: 'Too many checkout attempts. Try again later, or contact support if you need help. Nothing has been charged.',
      retryAfter: limited.retryAfter,
    })
  }

  try {
    const { interval: rawInterval, currency } = req.body || {}
    const interval = parseBillingInterval(rawInterval)
    const stripe = getStripeServer()
    const wantCurrency = typeof currency === 'string' && CURRENCY_CODES.includes(currency.toLowerCase())
      ? currency.toLowerCase()
      : null
    const priceDetail = await resolvePriceDetail(stripe, interval)
    const priceId = priceDetail ? priceDetail.id : null
    if (!priceId) {
      console.error('create-checkout: no Stripe price resolved for interval', interval)
      return res.status(503).json({ error: priceUnavailableMessage(interval) })
    }

    const userDoc = await adminDb().collection('users').doc(uid).get()
    const userData = userDoc.exists ? userDoc.data() : {}
    if (planForUser({
      subscription: userData?.subscription || null,
      lifetimeEntitlement: userData?.lifetimeEntitlement || null,
      email,
    }).id === 'pro') {
      return res.status(409).json({ error: 'This account already has Pro access. Nothing has been charged.' })
    }
    // Read-create-write used to live inline here, and two first checkouts in
    // flight (a double click, two tabs) both read null, both created a customer,
    // and the second write won — orphaning a Stripe customer whose
    // metadata.firebaseUid pointed at this same account. ensureStripeCustomer
    // closes it with a uid-derived idempotency key plus a transactional claim;
    // the long note is in _lib/billing.js.
    const customerId = await ensureStripeCustomer(
      stripe, adminDb(), uid, userData?.stripeCustomerId || null,
    )

    const origin = resolveOrigin(req)

    // THE TRIAL IS READ FROM THE CADENCE, NOT FROM `isYearly`.
    //
    // This was `if (isYearly) trial_period_days = 7` — one literal here and a
    // second one in src/pages/Checkout.jsx, with nothing holding them together.
    // A checkout page promising a trial that Stripe does not grant is a bug
    // whose only symptom is a card statement, so both now read the same table
    // and tests/unit/trial-cadence.test.js fails if they drift.
    //
    // The rule: monthly bills today; yearly gets a seven-day trial.
    const subscriptionData = { metadata: { firebaseUid: uid } }
    const trialDays = trialDaysFor(interval)
    if (trialDays > 0) {
      subscriptionData.trial_period_days = trialDays
      subscriptionData.trial_settings = {
        end_behavior: { missing_payment_method: 'cancel' },
      }
    }

    let sessionParams = {
      // Stripe renamed the embedded Checkout ui_mode: 'embedded' is rejected by
      // the live API ("no longer supported. Use 'embedded_page' instead."). The
      // client still consumes the same client_secret via <EmbeddedCheckout>.
      ui_mode: 'embedded_page',
      customer: customerId,
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      return_url: `${origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
      metadata: {
        firebaseUid: uid,
        billingInterval: interval,
      },
      subscription_data: subscriptionData,
      // Stripe shows the Terms checkbox and records the agreement on the session.
      consent_collection: { terms_of_service: 'required' },
    }
    // Present the customer's local currency (the price carries currency_options
    // for each supported currency). If Stripe cannot honour it — a returning
    // customer locked to another currency by a prior subscription, say — the
    // answer is a refusal the page shows, never a session in a different
    // currency (see createSessionInCurrency). The currency stays in
    // sessionParams so sessionCurrency can report it: a session is only ever
    // opened in the currency asked for.
    if (wantCurrency) sessionParams.currency = wantCurrency
    // Tax is added only behind the STRIPE_AUTOMATIC_TAX flag and an inclusive
    // price, so the amount charged is never above the amount shown.
    sessionParams = withAutomaticTax(sessionParams, { taxInclusive: priceDetail.taxInclusive })
    const { session, refusal: currencyRefused } = await createSessionInCurrency(stripe, sessionParams, wantCurrency)
    if (currencyRefused) return res.status(currencyRefused.status).json({ error: currencyRefused.error })

    // Last check, for a customer whose saved address already priced the tax: if
    // Stripe has put tax ON TOP of the price (total above subtotal), close the
    // session and refuse. A discount (total below subtotal) or absent fields are
    // not a reason to refuse. The inclusive-price check above is the control.
    if (taxOverchargesSession(session, sessionParams)) {
      console.error('[checkout] session expired: total above subtotal with automatic tax')
      try {
        await stripe.checkout.sessions.expire(session.id)
      } catch (expireErr) {
        console.error('[checkout] could not expire the session', { type: expireErr?.type })
      }
      return res.status(503).json({ error: 'Checkout is temporarily unavailable. Nothing has been charged.' })
    }

    return res.status(200).json({
      clientSecret: session.client_secret,
      currency: sessionCurrency(session, sessionParams),
      interval,
      mode: sessionParams.mode,
    })
  } catch (err) {
    const failedInterval = parseBillingInterval(req.body?.interval)
    if (isUnsellablePriceError(err)) {
      // The price was sellable when it was cached and Stripe now refuses it.
      // Drop it so the next request resolves a live price (or reports none).
      forgetCachedPrice(failedInterval)
      return failRequest(res, {
        status: 503,
        scope: 'create-checkout price refused by Stripe',
        message: priceUnavailableMessage(failedInterval),
        err,
        context: { uid, interval: failedInterval, param: err?.param ?? null },
      })
    }
    return failRequest(res, {
      status: 500,
      scope: 'create-checkout',
      message: 'Could not start checkout. No payment was taken — please try again, or contact support with the reference below.',
      err,
      context: { uid, interval: failedInterval },
    })
  }
}
