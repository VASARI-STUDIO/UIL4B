import { planForSubscription } from './plans.js'
import { BILLING_INTERVALS } from './pricing.js'

// The SKU a one-off Pro purchase carries on its Checkout Session metadata and
// on `users/{uid}.lifetimeEntitlement`. One-off Pro is not sold
// (create-checkout accepts recurring intervals only), but an entitlement
// already on an account stays Pro, and a paid session, refund or dispute for
// one is still handled below and in the webhook.
export const LIFETIME_SKU = 'uil4b_pro_lifetime'

// A Checkout Session's terminal fields (`status`, `payment_status`) are frozen
// the moment the payment completes — they keep reporting 'complete' / 'paid'
// forever, even after a full refund or a lost chargeback. So every grant path
// must ALSO look at the underlying charge, which is retrieved by expanding this
// path on the session.
export const LIFETIME_SESSION_EXPAND = ['payment_intent.latest_charge']

export function parseBillingInterval(value) {
  return typeof value === 'string' && BILLING_INTERVALS.includes(value) ? value : null
}

export function isPaidLifetimeSession(session) {
  return !!session
    && session.mode === 'payment'
    && session.status === 'complete'
    && session.payment_status === 'paid'
    && session.metadata?.entitlementSku === LIFETIME_SKU
    && typeof session.metadata?.firebaseUid === 'string'
    && session.metadata.firebaseUid.length > 0
}

// Retrieves a Checkout Session with the charge expanded, so the caller can see
// the money's CURRENT state rather than its state at purchase time.
export function retrieveSessionWithCharge(stripe, sessionId) {
  return stripe.checkout.sessions.retrieve(sessionId, { expand: LIFETIME_SESSION_EXPAND })
}

export function chargeForSession(session) {
  const intent = session?.payment_intent
  if (!intent || typeof intent === 'string') return null
  const charge = intent.latest_charge
  return charge && typeof charge === 'object' ? charge : null
}

export function chargeIsClean(charge) {
  return !!charge
    && charge.refunded === false
    && charge.amount_refunded === 0
    && charge.disputed !== true
}

// The single gate every lifetime grant must pass. Returns a machine-readable
// reason so the caller can log exactly why money was taken without access being
// granted — the one billing branch an owner always has to see.
export function lifetimeGrantHealth(session) {
  if (!isPaidLifetimeSession(session)) return { ok: false, reason: 'not_a_paid_lifetime_session' }
  const charge = chargeForSession(session)
  if (!charge) return { ok: false, reason: 'charge_not_expanded' }
  if (charge.disputed === true) return { ok: false, reason: 'charge_disputed' }
  if (charge.refunded !== false) return { ok: false, reason: 'charge_refunded' }
  if (charge.amount_refunded !== 0) return { ok: false, reason: 'charge_partially_refunded' }
  return { ok: true, reason: null, charge }
}

// Builds the entitlement fields a revocation writes, given what is already on
// the user document. Pure so it can be unit-tested without Firestore.
//
// A re-revocation keeps the ORIGINAL revokedAt — that is when access actually
// ended — but always adopts the newest reason and ids. The record has to
// describe the most recent thing that happened to the money, because
// disputeRestoreDecision reads revokedReason to decide whether access may ever
// come back: a refund landing after a dispute MUST overwrite 'dispute_created'
// rather than be swallowed as "already revoked", or winning the dispute later
// would hand a refunded customer permanent Pro.
//
// `changed: false` means the document already says exactly this, so the caller
// can skip the write and stay idempotent under webhook re-delivery.
export function revocationUpdate(entitlement, { reason, chargeId = null, disputeId = null }, now = Date.now()) {
  const fields = {
    active: false,
    revokedAt: entitlement?.revokedAt || now,
    revokedReason: reason,
    refundedChargeId: chargeId || entitlement?.refundedChargeId || null,
    disputeId: disputeId || entitlement?.disputeId || null,
    updatedAt: now,
  }
  const alreadyRecorded = entitlement?.active === false
    && !!entitlement?.revokedAt
    && entitlement.revokedReason === fields.revokedReason
    && (entitlement.refundedChargeId || null) === fields.refundedChargeId
    && (entitlement.disputeId || null) === fields.disputeId
  return { changed: !alreadyRecorded, fields }
}

// Decides whether a dispute closed in our favour may restore access. Pure so it
// can be unit-tested without Firestore or Stripe.
//
// The dispute payload says nothing about refunds, so the caller must retrieve
// the charge and pass it here. Without that, this sequence gives away Pro for
// free: dispute opened (revoked) → merchant refunds to settle → dispute closed
// 'won' → restored. The customer has their money AND their access.
export function disputeRestoreDecision(entitlement, charge, disputeId = null) {
  if (!entitlement) return { ok: false, reason: 'no_entitlement' }
  if (entitlement.active === true) return { ok: false, reason: 'already_active' }
  // Only a dispute-driven revocation is reversible here. A refund revocation
  // (or any other reason) stays put — that money did not come back.
  if (!String(entitlement.revokedReason || '').startsWith('dispute')) {
    return { ok: false, reason: 'not_revoked_for_a_dispute' }
  }
  // A second, still-open dispute overwrites disputeId when it revokes, so an
  // older dispute closing in our favour must not undo the newer revocation.
  if (disputeId && entitlement.disputeId && entitlement.disputeId !== disputeId) {
    return { ok: false, reason: 'revoked_for_a_different_dispute' }
  }
  if (!charge) return { ok: false, reason: 'charge_unavailable' }
  // `charge.disputed` is a historical marker: it records that a dispute happened
  // and is not reliably cleared when one closes, so demanding it be false could
  // mean a won dispute never restores access. This path is only reached from
  // charge.dispute.closed/won for THIS dispute — already matched above — so the
  // flag is the very condition being resolved. Every other cleanliness signal
  // chargeIsClean checks (refunded, amount_refunded) still has to hold.
  if (!chargeIsClean({ ...charge, disputed: false })) return { ok: false, reason: 'charge_refunded' }
  return { ok: true, reason: null }
}

export function lifetimeEntitlementFromSession(session, grantedAt = Date.now()) {
  if (!isPaidLifetimeSession(session)) return null
  return {
    active: true,
    sku: LIFETIME_SKU,
    checkoutSessionId: session.id,
    paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id || null,
    customerId: typeof session.customer === 'string' ? session.customer : session.customer?.id || null,
    grantedAt,
    updatedAt: grantedAt,
    revokedAt: null,
    revokedReason: null,
    // Cleared explicitly: these docs are written with { merge: true }, so a
    // stale id from a previous revocation would otherwise survive a repurchase.
    refundedChargeId: null,
    disputeId: null,
  }
}

// Decides whether an entitlement write may proceed, given what is already on
// the user document. Pure so it can be unit-tested without Firestore.
//
// - already active for THIS session → nothing to do (idempotent re-delivery)
// - revoked for THIS session        → refuse; a refunded/disputed purchase must
//                                     never be restored by a webhook re-delivery
// - revoked for a DIFFERENT session → allow; this is a legitimate repurchase,
//                                     and the new session's charge was already
//                                     proved clean by lifetimeGrantHealth
export function lifetimeGrantDecision(current, candidate) {
  const existing = current?.lifetimeEntitlement || null
  if (!candidate) return { action: 'skip', reason: 'no_candidate' }
  if (existing?.active === true && !existing.revokedAt) {
    return existing.checkoutSessionId === candidate.checkoutSessionId
      ? { action: 'noop', reason: 'already_granted' }
      : { action: 'noop', reason: 'already_active_other_session' }
  }
  if (existing?.revokedAt) {
    if (existing.checkoutSessionId === candidate.checkoutSessionId) {
      return { action: 'refuse', reason: 'revoked_session_replay' }
    }
    return { action: 'grant', reason: 'repurchase_after_revocation', grantedAt: candidate.grantedAt }
  }
  return { action: 'grant', reason: 'first_grant', grantedAt: existing?.grantedAt || candidate.grantedAt }
}

// ─────────────────────────────────────────────────────────────────────────────
// SUBSCRIPTION PERIOD END — read it off the ITEM, never off the Subscription
// ─────────────────────────────────────────────────────────────────────────────
// Stripe moved `current_period_end` (and `current_period_start`) OFF the
// Subscription object and ONTO SubscriptionItem in API version
// 2025-03-31.basil. stripe@22.2.0 pins 2026-05-27.dahlia
// (node_modules/stripe/cjs/apiVersion.js), so every Subscription this SDK
// returns has NO top-level `current_period_end`:
//
//   · node_modules/stripe/cjs/resources/Subscriptions.d.ts mentions the name
//     only as a LIST FILTER (`current_period_end?: RangeQueryParam | number`)
//     and as prose inside the `cancel_at_period_end` docstring.
//   · node_modules/stripe/cjs/resources/SubscriptionItems.d.ts:54 declares
//     `current_period_end: number` — required, on the ITEM.
//
// The webhook used to read `sub.current_period_end` directly, so it wrote
// `currentPeriodEnd: null` on every path that goes through the SDK. Three
// things went quiet, and the third is the one that costs money:
//
//   1. Settings.jsx's "renews" / "access until" date disappears.
//   2. billingState.js's cancel-scheduled banner never fires, so a customer
//      who cancelled is never told when access actually ends.
//   3. THE STALE-PERIOD SAFETY NET at api/_lib/plans.js and
//      SubscriptionContext.jsx — "an active subscription whose period end is a
//      day stale is not active" — is INERT against a null. A subscription whose
//      webhooks stop arriving then stays Pro on `status` alone, forever.
//
// The raw `customer.subscription.*` webhook payload is a separate matter: its
// shape follows the API version configured on the endpoint in the Stripe
// dashboard, which cannot be read from here. So the top-level field is still
// honoured as a FALLBACK — an old-version endpoint keeps working — but the item
// is asked first, because that is where a current-version payload keeps it.
//
// The MAXIMUM across items, not the first: a subscription with items on
// different billing cycles has several period ends, and the one that matters
// for "when does access stop" is the last of them. Understating it would revoke
// a paying customer a cycle early.
function periodEndSeconds(sub) {
  const items = Array.isArray(sub?.items?.data) ? sub.items.data : []
  let latest = null
  for (const item of items) {
    const end = item?.current_period_end
    if (Number.isFinite(end) && end > 0 && (latest === null || end > latest)) latest = end
  }
  if (latest !== null) return latest
  const legacy = sub?.current_period_end
  return Number.isFinite(legacy) && legacy > 0 ? legacy : null
}

/** The subscription's period end in MILLISECONDS, or null if Stripe gave none. */
export function subscriptionPeriodEnd(sub) {
  const seconds = periodEndSeconds(sub)
  return seconds === null ? null : seconds * 1000
}

// The exact `subscription` document the webhook writes, as a pure value.
//
// It lives here rather than inside api/stripe-webhook.js because
// api/checkout-status.js has to write the SAME shape when it reconciles a
// subscription checkout the webhook never delivered. Two hand-written copies of
// this object is how the reconcile path and the webhook path drift, and a drift
// here is a customer on the wrong plan.
//
// WHY ONLY A HEALTHY STATUS CLEARS THE FAILURE FLAGS. This used to clear them
// unconditionally, and Stripe sends customer.subscription.updated (status →
// past_due) alongside invoice.payment_failed with no ordering guarantee — so
// whenever the subscription event landed second it wiped the flag the invoice
// event had just set. The visible symptom was the failure banner never
// appearing; the invisible one is that clearing `paymentFailedAt` destroys the
// grace window's anchor and drops a retrying customer straight to Free.
//
// `accessRevoked` is deliberately NOT written here. It is the sticky field that
// records money going back, it is cleared in exactly one place (a dispute closed
// in our favour), and these fields are merged — so a revocation survives every
// subsequent subscription write, which is the entire point of it being separate
// from `status`.
/**
 * The two Stripe statuses that hand out Pro (api/_lib/plans.js). One
 * definition, because two callers now branch on it: the document builder below,
 * which only clears the failure flags on a healthy status, and the charge check
 * further down, which only spends Stripe calls on a write that could grant.
 */
export function subscriptionStatusGrantsAccess(sub) {
  return sub?.status === 'active' || sub?.status === 'trialing'
}

// What a healthy subscription write resets. `paymentFailedEventCreated` is the
// Stripe event time (seconds) of the failure on record (flagPaymentFailed).
const PAYMENT_RECOVERY_FIELDS = Object.freeze({
  paymentFailed: false,
  paymentFailedAt: null,
  hostedInvoiceUrl: null,
  failedInvoiceId: null,
  paymentFailedEventCreated: null,
})

export function subscriptionDocFields(sub, now = Date.now()) {
  const healthy = subscriptionStatusGrantsAccess(sub)
  const start = withdrawalWindowStart(sub)
  const recovery = healthy
    ? { ...PAYMENT_RECOVERY_FIELDS }
    : {}
  return {
    id: sub?.id,
    status: sub?.status,
    priceId: sub?.items?.data?.[0]?.price?.id || null,
    interval: sub?.items?.data?.[0]?.price?.recurring?.interval || null,
    // Quarterly is interval 'month' with interval_count 3; readers need the
    // count to tell it from monthly (src/utils/billingCadence.js).
    intervalCount: sub?.items?.data?.[0]?.price?.recurring?.interval_count || null,
    // Stripe's creation time (seconds), so a write for a different
    // subscription can tell which of the two is newer.
    subscriptionCreated: Number.isFinite(sub?.created) ? sub.created : null,
    currentPeriodEnd: subscriptionPeriodEnd(sub),
    cancelAtPeriodEnd: sub?.cancel_at_period_end || false,
    trialEndsAt: sub?.trial_end ? sub.trial_end * 1000 : null,
    // When the 14-day withdrawal window closes (ms), so Settings knows whether to
    // show the button. The server still decides on every request.
    withdrawUntil: start !== null ? withdrawalWindowClosesAtMs(start) : null,
    ...recovery,
    updatedAt: now,
  }
}

/**
 * Merge the subscription document onto users/{uid}. The one writer.
 *
 * `extra` is how a caller adds the sticky revocation fields that
 * subscriptionDocFields deliberately refuses to know about. It is null on every
 * ordinary write, so the document this produces is unchanged for them.
 */
export function writeSubscriptionDoc(db, uid, sub, now = Date.now(), extra = null) {
  return db.collection('users').doc(uid).set({
    subscription: { ...subscriptionDocFields(sub, now), ...(extra || {}) },
  }, { merge: true })
}

// ─────────────────────────────────────────────────────────────────────────────
// SUBSCRIPTION EVENT ORDERING — the newest state wins
// ─────────────────────────────────────────────────────────────────────────────
// Stripe does not deliver events in order, and retries a failed delivery hours
// later. A subscription write therefore records the `created` time (seconds) of
// the event it came from, and a later delivery is applied only when it could be
// the newer state. Two facts from Stripe's subscription lifecycle hold even when
// timestamps tie (events a second apart share one `created`):
//
//   · `canceled` and `incomplete_expired` are final. Nothing moves a
//     subscription out of them, so once one is stored, only another final
//     status for that subscription may be written.
//   · `incomplete` is only ever the first status. Once a subscription has left
//     it, an `incomplete` payload is an old one.
//
// A delivery for a DIFFERENT subscription id than the stored one may not
// replace a stored subscription that grants access with one that does not: an
// ended subscription must not end a live one. Otherwise it replaces the stored
// subscription only if it is the newer one: created later (Stripe's
// `sub.created`, stored as `subscriptionCreated`), or delivered by an event newer
// than the stored event. A customer who resubscribes is therefore never held on
// Free by an older record, and a delayed event for an old subscription never
// replaces a newer one. Where neither time is known on both sides, it is written.
//
// The stored event time can belong to the previous subscription: a write made
// without an event (checkout-status) merges over it. An event from before the
// stored subscription was created cannot be newer than it, so the event is
// compared against whichever of the two stored times is later.
export const FINAL_SUBSCRIPTION_STATUSES = Object.freeze(['canceled', 'incomplete_expired'])

function differentSubscriptionIsNewer(stored, sub, eventCreated) {
  const storedTimes = [stored.stripeEventCreated, stored.subscriptionCreated].filter(Number.isFinite)
  const pairs = [
    [sub?.created, stored.subscriptionCreated],
    [eventCreated, storedTimes.length ? Math.max(...storedTimes) : null],
  ].filter(([incoming, current]) => Number.isFinite(incoming) && Number.isFinite(current))
  if (!pairs.length) return true
  return pairs.some(([incoming, current]) => incoming > current)
}

export function subscriptionWriteDecision(stored, sub, eventCreated) {
  if (!stored?.id) return { write: true, reason: 'nothing_stored' }
  if (stored.id !== sub?.id) {
    if (subscriptionStatusGrantsAccess(stored) && !subscriptionStatusGrantsAccess(sub)) {
      return { write: false, reason: 'another_subscription_grants_access' }
    }
    if (!differentSubscriptionIsNewer(stored, sub, eventCreated)) {
      return { write: false, reason: 'older_subscription' }
    }
    return { write: true, reason: 'different_subscription' }
  }
  if (FINAL_SUBSCRIPTION_STATUSES.includes(stored.status) && !FINAL_SUBSCRIPTION_STATUSES.includes(sub?.status)) {
    return { write: false, reason: 'subscription_already_ended' }
  }
  if (sub?.status === 'incomplete' && stored.status && stored.status !== 'incomplete') {
    return { write: false, reason: 'subscription_already_started' }
  }
  if (Number.isFinite(eventCreated) && Number.isFinite(stored.stripeEventCreated)
    && eventCreated < stored.stripeEventCreated) {
    return { write: false, reason: 'older_than_stored_event' }
  }
  return { write: true, reason: 'current' }
}

// The payment failure on record was flagged by a later event than this delivery.
function failureIsNewerThanEvent(stored, eventCreated) {
  return stored?.paymentFailed === true
    && Number.isFinite(stored.paymentFailedEventCreated)
    && (!Number.isFinite(eventCreated) || eventCreated < stored.paymentFailedEventCreated)
}

/**
 * Write a subscription delivered by a webhook event, unless what is stored is
 * newer. The read and the write share one transaction, so two deliveries for
 * the same account cannot both pass the check against the same stored state.
 * Returns the decision, so the caller can log a skipped delivery.
 *
 * `extra` (a revocation stamp) is still merged when the delivery is skipped.
 * The stamp is built from the charge behind the event's `latest_invoice`, whose
 * refund and dispute state is fetched from Stripe when the event is handled
 * (unless the event's payload already carries the charge expanded). That
 * invoice comes from the event's snapshot, so for an old event it may not be
 * the subscription's latest one; the stamp still records money that has gone
 * back. A stamp only sets a revocation and never clears one.
 *
 * A healthy delivery created before the payment failure on record was flagged
 * is a stale picture of the subscription: it still writes every other field,
 * but not the recovery fields, so it cannot clear a newer failure.
 */
export function writeSubscriptionForEvent(db, uid, sub, eventCreated, now = Date.now(), extra = null) {
  const ref = db.collection('users').doc(uid)
  return db.runTransaction(async (tx) => {
    const stored = (await tx.get(ref)).data()?.subscription || null
    const decision = subscriptionWriteDecision(stored, sub, eventCreated)
    if (!decision.write) {
      if (extra) tx.set(ref, { subscription: { ...extra } }, { merge: true })
      return decision
    }
    const fields = subscriptionDocFields(sub, now)
    if ('paymentFailed' in fields && failureIsNewerThanEvent(stored, eventCreated)) {
      for (const key of Object.keys(PAYMENT_RECOVERY_FIELDS)) delete fields[key]
    }
    tx.set(ref, {
      subscription: {
        ...fields,
        ...(extra || {}),
        ...(Number.isFinite(eventCreated) ? { stripeEventCreated: eventCreated } : {}),
      },
    }, { merge: true })
    return decision
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// WEBHOOK EVENTS ARE HANDLED ONCE
// ─────────────────────────────────────────────────────────────────────────────
// Stripe may deliver one event more than once. Each event id gets a record in
// `stripeEvents`, claimed in a transaction before the event is handled:
//
//   · `done`        — handled already; the delivery is acknowledged and skipped.
//   · `processing`  — another delivery is handling it right now; this one is
//                     refused so Stripe retries it later. A claim older than the
//                     lease is treated as abandoned (the function that held it
//                     stopped), and is taken over.
//   · no record     — claimed, handled, then marked done. If handling throws,
//                     the claim is released so Stripe's retry runs it again.
//
// Records carry `expiresAt` for a Firestore TTL policy. They are kept for longer
// than Stripe keeps retrying or resending an event.
export const STRIPE_EVENTS_COLLECTION = 'stripeEvents'
export const EVENT_CLAIM_LEASE_MS = 10 * 60 * 1000
export const EVENT_RECORD_TTL_MS = 35 * 24 * 60 * 60 * 1000

function stripeEventRef(db, eventId) {
  return db.collection(STRIPE_EVENTS_COLLECTION).doc(eventId)
}

/** 'claimed', 'duplicate' or 'in_progress'. */
export function claimStripeEvent(db, event, now = Date.now()) {
  const ref = stripeEventRef(db, event.id)
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const record = snap.exists ? snap.data() : null
    if (record?.status === 'done') return 'duplicate'
    if (record?.status === 'processing' && now - (Number(record.claimedAt) || 0) < EVENT_CLAIM_LEASE_MS) {
      return 'in_progress'
    }
    tx.set(ref, {
      type: event.type || null,
      created: Number.isFinite(event.created) ? event.created : null,
      status: 'processing',
      claimedAt: now,
      expiresAt: new Date(now + EVENT_RECORD_TTL_MS),
    })
    return 'claimed'
  })
}

export function completeStripeEvent(db, eventId, now = Date.now()) {
  return stripeEventRef(db, eventId).set({ status: 'done', processedAt: now }, { merge: true })
}

export function releaseStripeEvent(db, eventId) {
  return stripeEventRef(db, eventId).delete()
}

// ─────────────────────────────────────────────────────────────────────────────
// THE MONEY BEHIND A SUBSCRIPTION — asked of Stripe, not of our own document
// ─────────────────────────────────────────────────────────────────────────────
// `subscription.accessRevoked` is sticky ONLY because every later write is a
// { merge: true } onto the document that carries it. That made users/{uid} the
// flag's single point of failure: while firestore.rules allowed the owner to
// delete their own profile, a customer could charge back, delete the document,
// and have the next subscription write rebuild it clean — on Free-to-Pro terms,
// with the money already returned. The rule is closed now; this is the half
// that does not depend on it.
//
// WHY THE LATEST INVOICE'S CHARGE. It is the same question the one-off LIFETIME
// path has always asked (lifetimeGrantHealth → chargeIsClean): a Checkout
// Session's `status` and a Subscription's `status` are both frozen or lagging
// with respect to the money. Stripe commonly keeps reporting `active` right
// through a dispute — and, unless the dashboard's cancel-on-dispute setting is
// switched on, keeps CYCLING the subscription too. The charge is the only object
// that says where the money actually is.
//
// TWO HOPS, and both were chosen against this install rather than from memory.
// Stripe's Basil release removed `Invoice.charge` and `Invoice.payment_intent`;
// stripe@22.2.0 pins 2026-05-27.dahlia, two trains past it. What replaced them
// is `Invoice.payments`, an expandable ApiList<InvoicePayment> whose
// `payment.payment_intent` is the link (node_modules/stripe/cjs/resources/
// Invoices.d.ts:353 and InvoicePayments.d.ts). Expanding
// `latest_invoice.payments` on the subscription and `latest_charge` on the
// intent keeps every expansion two levels deep — the five-segment path a single
// expand would need is past Stripe's limit, and a silently unexpanded field here
// is exactly how the old invoice walk went inert for months.
export const SUBSCRIPTION_CHARGE_EXPAND = ['latest_invoice.payments']

/**
 * The payment ids an expanded invoice points at. Pure, so the shape above can be
 * asserted without Stripe. `is_default` is preferred because Stripe creates that
 * InvoicePayment when the invoice is finalised and keeps it in step with the
 * amount due; the others are partial payments.
 */
export function invoicePaymentRefs(invoice) {
  const payments = Array.isArray(invoice?.payments?.data) ? invoice.payments.data : []
  const chosen = payments.find((p) => p?.is_default) || payments[0] || null
  const payment = chosen?.payment || null
  const intent = payment?.payment_intent
  const charge = payment?.charge
  return {
    paymentIntentId: typeof intent === 'string' ? intent : intent?.id || null,
    chargeId: typeof charge === 'string' ? charge : charge?.id || null,
    intent: intent && typeof intent === 'object' ? intent : null,
  }
}

/** The Charge behind a subscription's latest invoice, or null if there is none. */
export async function latestSubscriptionCharge(stripe, sub) {
  const ref = sub?.latest_invoice
  if (!ref) return null
  let invoice = ref && typeof ref === 'object' ? ref : null
  const invoiceId = typeof ref === 'string' ? ref : ref?.id || null
  if (!invoice?.payments && invoiceId) {
    invoice = await stripe.invoices.retrieve(invoiceId, { expand: ['payments'] })
  }
  const { paymentIntentId, chargeId, intent } = invoicePaymentRefs(invoice)
  // Already expanded by the caller's own expand — no second round trip.
  const expanded = chargeForSession({ payment_intent: intent })
  if (expanded) return expanded
  // InvoicePayment.payment.charge is only surfaced when the charge has no
  // PaymentIntent behind it (Stripe's own note on the field).
  if (chargeId) return await stripe.charges.retrieve(chargeId)
  if (!paymentIntentId) return null
  const fresh = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ['latest_charge'] })
  return chargeForSession({ payment_intent: fresh })
}

/**
 * Whether a subscription charge is money we still hold. Pure.
 *
 * `chargeIsClean` is the shared definition of a clean charge and is asked first.
 * What it CANNOT be used for on its own here is the dirty verdict: it also
 * refuses a partial refund, and on a subscription a partial refund is routinely
 * a goodwill credit to a customer who is still paying. Revoking Pro over one
 * would be a worse bug than the one this closes, so only the two conditions the
 * revocation webhooks themselves act on — a dispute, or a FULL refund
 * (api/stripe-webhook.js `charge.amount_refunded >= charge.amount`) — count as
 * dirty.
 *
 * The reasons are the webhook's own vocabulary on purpose: a refund writes
 * `full_refund`, which is the exact string restoreSubscriptionAfterDisputeWon
 * refuses to lift, so a customer who is refunded AND wins a dispute does not get
 * access back on a technicality.
 */
export function subscriptionMoneyHealth(charge) {
  if (!charge) return { ok: true, dirty: false, reason: 'no_charge_to_inspect' }
  if (chargeIsClean(charge)) return { ok: true, dirty: false, reason: null }
  if (charge.disputed === true) return { ok: false, dirty: true, reason: 'charge_disputed' }
  const refunded = Number(charge.amount_refunded) || 0
  const amount = Number(charge.amount) || 0
  if (charge.refunded === true || (refunded > 0 && refunded >= amount)) {
    return { ok: false, dirty: true, reason: 'full_refund' }
  }
  return { ok: true, dirty: false, reason: 'partial_refund_only' }
}

/**
 * The async wrapper. `dirty` and `ok` are separate answers on purpose, and the
 * two callers treat the gap between them differently:
 *
 *   · dirty  — Stripe positively says the money went back. Both callers stamp
 *              the revocation.
 *   · !ok and !dirty — the charge could not be read at all. The RECONCILE path
 *              refuses to write (it is about to grant access on an unverified
 *              charge, and the webhook remains the primary grant path), while
 *              the WEBHOOK path writes the ordinary document and logs. Stamping
 *              a revocation on a Stripe hiccup would drop a paying customer to
 *              Free, which is the worse of the two errors.
 */
export async function subscriptionChargeHealth(stripe, sub) {
  let charge
  try {
    charge = await latestSubscriptionCharge(stripe, sub)
  } catch (err) {
    return { ok: false, dirty: false, reason: 'charge_unreadable', charge: null, error: err?.message || String(err) }
  }
  return { ...subscriptionMoneyHealth(charge), charge }
}

/**
 * The sticky fields a charge-driven revocation adds to a subscription write.
 *
 * `accessRevokedAt` is deliberately absent. api/stripe-webhook.js stamps it ONCE
 * inside a transaction, on the transition, because it keys the customer's banner
 * and re-stamping re-surfaces a notice they have already read — and this write
 * happens on every subscription event, so it is exactly the caller that must not
 * touch it. A merge leaves any existing value alone.
 *
 * `accessRevokedPaymentIntentId` is only included when the charge names one, for
 * the same reason: it is what restoreSubscriptionAfterDisputeWon matches on, and
 * writing null over a good value would strand a customer who later wins.
 */
export function subscriptionRevocationStamp(sub, health, now = Date.now()) {
  const intent = health?.charge?.payment_intent
  const paymentIntentId = typeof intent === 'string' ? intent : intent?.id || null
  return {
    accessRevoked: true,
    accessRevokedReason: health?.reason || 'charge_disputed',
    accessRevokedSubscriptionId: sub?.id || null,
    ...(paymentIntentId ? { accessRevokedPaymentIntentId: paymentIntentId } : {}),
    updatedAt: now,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 14-DAY WITHDRAWAL — cancel now, refund what was paid, exactly once
// ─────────────────────────────────────────────────────────────────────────────
// A buyer may withdraw from a new subscription within 14 days of the paid start.
// The server action cancels the subscription at once and refunds the FULL amount
// paid, less anything already refunded. A seller may keep a share only when the
// buyer asked, at checkout, for the service to start straight away; checkout
// records no such request, so there is no share to keep. Money moves, so:
//
//   · The eligibility rules and the amount are pure (withdrawalDecision,
//     withdrawalRefundDue) and are tested without Stripe.
//   · "Everything paid" means every succeeded charge behind this subscription's
//     paid invoices, not just the latest: the portal can switch plans, and each
//     switch can raise its own invoice. A payment still going through, a customer
//     credit balance, or a payment history that cannot be read with confidence
//     each REFUSE before anything is cancelled, instead of guessing.
//   · The amounts are fixed ONCE, in a marker written before Stripe is touched. A
//     retry reads the stored amounts back; it never works them out again.
//   · The marker lives at `subscription.withdrawal`, inside a field
//     firestore.rules locks against client writes. A top-level field would be
//     client-writable, and a forged amount would be refunded.
//   · The marker names its subscription, so it stops counting once the account
//     holds a different one: a later subscription can withdraw again.
//   · Each refund carries an idempotency key per subscription and charge, and
//     before creating one the charge's own refunds are read: a refund this action
//     already made is adopted, never repeated.
//   · Every refund is stamped with `metadata.reason` and `metadata.subscriptionId`.
//     That stamp, not the marker, is how the webhook knows a full refund is ours:
//     the marker is one slot that a later withdrawal overwrites.
export const WITHDRAWAL_WINDOW_MS = 14 * 86_400_000
const UTC_DAY_MS = 86_400_000

/**
 * The first millisecond at which a withdrawal is refused, for a window that opened
 * at `startMs`. The 14 days are counted from the charge, and the last day is the
 * UTC day that instant falls on; the window stays open to the end of that day.
 * The trial-start email prints the same UTC date, so a customer is never told a
 * day the server then refuses, and never gets less than 14 full days. Pure.
 */
export function withdrawalWindowClosesAtMs(startMs) {
  return (Math.floor((startMs + WITHDRAWAL_WINDOW_MS) / UTC_DAY_MS) + 1) * UTC_DAY_MS
}
export const WITHDRAWAL_REASON = 'withdrawal_14_day'
// A refund that failed or was cancelled at Stripe is replayed by the same key for
// a day, so each failed attempt moves the key on and the next try is a fresh one.
export const withdrawalIdempotencyKey = (subscriptionId, chargeId, failedAttempts = 0) =>
  `uil4b:withdraw:${subscriptionId}:${chargeId}${failedAttempts > 0 ? `:retry${failedAttempts}` : ''}`

const refundIsDead = (refund) => refund?.status === 'failed' || refund?.status === 'canceled'

/** Whether a refund is one this withdrawal made for this subscription and still stands. Pure. */
export function isWithdrawalRefund(refund, subscriptionId) {
  return !!subscriptionId
    && refund?.metadata?.reason === WITHDRAWAL_REASON
    && refund.metadata.subscriptionId === subscriptionId
    && !refundIsDead(refund)
}

/**
 * Whether any refund on this charge is the withdrawal's refund for this
 * subscription. The webhook asks this before it stamps a revocation for a full
 * refund: only a refund carrying our stamp is exempt, so a hand-made full refund
 * of a live subscription still revokes.
 */
export async function chargeHasWithdrawalRefund(stripe, chargeId, subscriptionId) {
  if (!stripe?.refunds?.list || !chargeId || !subscriptionId) return false
  const listed = await stripe.refunds.list({ charge: chargeId, limit: 100 })
  return (listed?.data || []).some((r) => isWithdrawalRefund(r, subscriptionId))
}

// A refund is the 14-day withdrawal's (api/create-portal.js) when the refund itself
// says so: it carries the withdrawal reason and this subscription's id. Reading it
// off the refund, not off a marker on the user document, is what keeps a late
// event for an earlier withdrawal exempt after a later one has rewritten the marker.
// A full refund made by hand carries neither, so it still revokes.
export const isWithdrawalRefundOf = (stripe, charge, sub) => chargeHasWithdrawalRefund(stripe, charge?.id, sub?.id)

// Set the subscription to end at the period's end, once. Skipped when it has already
// ended or is already set to end; the idempotency key covers a redelivery that raced.
// Returns whether Stripe was called. A Stripe failure throws.
export async function scheduleCancelAtPeriodEnd(stripe, { sub, paymentIntentId, chargeId }) {
  const ended = sub.status === 'canceled' || sub.status === 'incomplete_expired'
  const endScheduled = sub.cancel_at_period_end === true || !!sub.cancel_at
  if (ended || endScheduled) return false
  await stripe.subscriptions.update(
    sub.id,
    { cancel_at_period_end: true },
    { idempotencyKey: `uil4b:refund-period-end:${sub.id}:${chargeId || paymentIntentId}` },
  )
  return true
}

// A full refund of a subscription charge that is not a withdrawal: the period is
// paid for and ends where it was always going to, so access is left alone and the
// subscription is set to end there instead of renewing. Nothing sticky is stamped;
// the ordinary subscription.updated / deleted deliveries end Pro at the period end.
// Safe on redelivery: the Stripe call is skipped once the end is already set or the
// subscription has ended, and carries an idempotency key besides. A Stripe failure
// throws, so the event is retried rather than recorded as handled.
export async function keepProUntilPeriodEnd(stripe, db, { sub, uid, paymentIntentId, chargeId }) {
  const setCancel = await scheduleCancelAtPeriodEnd(stripe, { sub, paymentIntentId, chargeId })

  const ref = db.collection('users').doc(uid)
  await db.runTransaction(async (tx) => {
    const existing = (await tx.get(ref)).data()?.subscription
    // Recorded once: a redelivery keeps the first time and charge.
    if (Number.isFinite(existing?.refundedAt) && existing.refundChargeId === (chargeId || null)) return
    tx.set(ref, {
      subscription: { refundedAt: Date.now(), refundChargeId: chargeId || null, updatedAt: Date.now() },
    }, { merge: true })
  })
  console.warn('billing: full refund of a subscription charge — Pro kept to the period end, plan set not to renew', {
    uid, paymentIntentId, subscriptionId: sub.id, stripeStatus: sub.status, setCancel,
  })
}

/**
 * When the customer started paying, in MILLISECONDS, or null if Stripe gave no
 * start. A subscription with a trial is first charged when the trial ends, so the
 * window runs from there; otherwise from the subscription's own start.
 */
export function withdrawalWindowStart(sub) {
  const seconds = Number.isFinite(sub?.trial_end) && sub.trial_end > 0
    ? sub.trial_end
    : Number.isFinite(sub?.start_date) ? sub.start_date : sub?.created
  return Number.isFinite(seconds) ? seconds * 1000 : null
}

/**
 * What a withdrawal refunds: the whole charge less what has already gone back, in
 * the charge's minor units, never negative. Pure. Null when the charge carries no
 * usable amount (the caller must then refuse rather than guess).
 */
export function withdrawalRefundDue(charge) {
  const paid = Number(charge?.amount_captured ?? charge?.amount)
  const refunded = Number(charge?.amount_refunded) || 0
  if (!Number.isFinite(paid) || paid < 0 || refunded < 0) return null
  return Math.max(Math.floor(paid) - Math.floor(refunded), 0)
}

// Why a withdrawal that refunded nothing refunded nothing, in words the customer
// can read. Keyed by the `noRefund` stored on the marker.
const NO_REFUND_MESSAGES = Object.freeze({
  trial: 'Your trial has been cancelled. Nothing had been charged, so there is nothing to refund.',
  nothing_charged: 'Your subscription has been cancelled. No payment had been taken, so there is nothing to refund.',
  already_refunded: 'Your subscription has been cancelled. Your payment had already been refunded in full.',
  not_refundable: 'Your subscription has been cancelled. Your latest payment cannot be refunded here, so please contact support.',
})

/** The stored withdrawal marker for this subscription, or null. */
export function withdrawalMarkerFor(storedSubscription, subscriptionId) {
  const marker = storedSubscription?.withdrawal
  return marker && subscriptionId && marker.subscriptionId === subscriptionId ? marker : null
}

const withdrawalRefusal = (status, code, message) => ({ ok: false, status, code, message })

// Refused before anything is cancelled, so the customer can try again or be helped.
const PAYMENT_PROCESSING = withdrawalRefusal(409, 'payment_processing', 'Your payment is still going through. Try again in a little while.')
const NEEDS_SUPPORT = withdrawalRefusal(409, 'withdraw_needs_support', 'We cannot work out your refund automatically. Please contact support and we will sort it out.')

/** What is shown for an account with nothing to withdraw from. */
export function withdrawalNoSubscription(userData) {
  if (userData?.lifetimeEntitlement?.active === true) {
    return withdrawalRefusal(409, 'lifetime_not_withdrawable', 'A lifetime purchase is not a subscription, so it cannot be withdrawn here. Please contact support.')
  }
  return withdrawalRefusal(400, 'no_subscription', 'There is no subscription on this account to withdraw from.')
}

/**
 * First look, from our own document alone: is there a subscription, and has this
 * withdrawal already finished? A finished one is answered from the stored result
 * without calling Stripe at all.
 */
export function withdrawalPrecheck(userData) {
  const subscriptionId = userData?.subscription?.id
  if (!subscriptionId) return withdrawalNoSubscription(userData)
  const marker = withdrawalMarkerFor(userData.subscription, subscriptionId)
  if (marker?.state === 'done') return { ok: true, action: 'done', subscriptionId, marker }
  return { ok: true, action: 'proceed', subscriptionId, marker }
}

/**
 * Second look, with the subscription as Stripe reports it. Pure. `action` is
 * 'resume' (a marker exists: finish it, whatever the date now says, because the
 * request that wrote it was in the window) or 'new'.
 */
export function withdrawalDecision({ sub, customerId, marker = null, now = Date.now() }) {
  const subCustomer = typeof sub?.customer === 'string' ? sub.customer : sub?.customer?.id || null
  if (!sub?.id || !customerId || subCustomer !== customerId) {
    return withdrawalRefusal(403, 'subscription_mismatch', 'This subscription is not linked to your account. Please contact support.')
  }
  if (marker) return { ok: true, action: marker.state === 'done' ? 'done' : 'resume' }
  if (FINAL_SUBSCRIPTION_STATUSES.includes(sub.status)) {
    return withdrawalRefusal(409, 'already_canceled', 'This subscription has already ended.')
  }
  // A trial has had nothing charged, so ending it needs no window.
  if (sub.status === 'trialing') return { ok: true, action: 'new' }
  const startMs = withdrawalWindowStart(sub)
  if (startMs === null || now >= withdrawalWindowClosesAtMs(startMs)) {
    return withdrawalRefusal(409, 'withdraw_window_closed', 'The 14-day withdrawal period for this subscription has ended.')
  }
  return { ok: true, action: 'new' }
}

/**
 * Write the marker unless one for this subscription is already there, in one
 * transaction. Returns the marker that is now stored, which on a repeat or a
 * double-click is the FIRST one with its original amount.
 */
export function claimWithdrawal(db, uid, proposed) {
  const ref = db.collection('users').doc(uid)
  return db.runTransaction(async (tx) => {
    const stored = (await tx.get(ref)).data()?.subscription || null
    const existing = withdrawalMarkerFor(stored, proposed.subscriptionId)
    if (existing) return existing
    tx.set(ref, { subscription: { withdrawal: proposed } }, { merge: true })
    return proposed
  })
}

/** Mark the stored marker done. A marker for another subscription is left alone. */
export function completeWithdrawal(db, uid, subscriptionId, fields) {
  const ref = db.collection('users').doc(uid)
  return db.runTransaction(async (tx) => {
    const stored = (await tx.get(ref)).data()?.subscription || null
    const existing = withdrawalMarkerFor(stored, subscriptionId)
    if (!existing) return null
    const marker = { ...existing, ...fields, state: 'done' }
    tx.set(ref, { subscription: { withdrawal: marker } }, { merge: true })
    return marker
  })
}

function withdrawalResult(marker) {
  const refunded = Number.isFinite(marker.refundedAmount) ? marker.refundedAmount : marker.amount
  return {
    status: 200,
    body: {
      ok: true,
      refunded,
      currency: marker.currency || null,
      subscriptionId: marker.subscriptionId,
      // Cancelled but nothing paid back: say why, rather than leave a bare 0.
      ...(refunded > 0 ? {} : { message: NO_REFUND_MESSAGES[marker.noRefund] || NO_REFUND_MESSAGES.already_refunded }),
    },
  }
}

const refusalResult = (r) => ({ status: r.status, body: { error: r.message, code: r.code } })

function chargeCustomerId(charge) {
  return typeof charge?.customer === 'string' ? charge.customer : charge?.customer?.id || null
}

const idOf = (ref) => (typeof ref === 'string' ? ref : ref?.id || null)

async function chargeBehindIntent(stripe, intentRef) {
  const intent = intentRef && typeof intentRef === 'object' && intentRef.latest_charge
    ? intentRef
    : await stripe.paymentIntents.retrieve(idOf(intentRef), { expand: ['latest_charge'] })
  const latest = intent?.latest_charge
  if (latest && typeof latest === 'object') return latest
  return typeof latest === 'string' ? stripe.charges.retrieve(latest) : null
}

/**
 * Everything this subscription has been paid, asked of Stripe invoice by invoice.
 * Returns { charges } (every charge behind a paid invoice, deduplicated),
 * { processing: true } when a payment is still going through, or
 * { unsure: <why> } when the history cannot be read with confidence. The caller
 * refuses on either of the last two before anything is cancelled.
 *
 * "Still going through" is a draft invoice (Stripe finalises it up to an hour
 * after a trial ends), an open invoice nobody has tried to charge yet or whose
 * payment is open, or a charge that is pending (a bank debit).
 */
export async function withdrawalPayments(stripe, sub) {
  const listed = await stripe.invoices.list({ subscription: sub.id, limit: 100, expand: ['data.payments'] })
  if (listed?.has_more) return { unsure: 'too_many_invoices' }
  const invoices = [...(listed?.data || [])]
  // The subscription's own latest invoice is always counted, listed or not.
  const latestId = idOf(sub.latest_invoice)
  if (latestId && !invoices.some((i) => i?.id === latestId)) {
    invoices.push(await stripe.invoices.retrieve(latestId, { expand: ['payments'] }))
  }

  let processing = false
  const charges = new Map()
  for (const invoice of invoices) {
    const payments = Array.isArray(invoice?.payments?.data) ? invoice.payments.data : null
    if (invoice?.status === 'draft') { processing = true; continue }
    if (invoice?.status === 'open') {
      const attempted = Number(invoice.attempt_count) > 0
      if (!attempted || (payments || []).some((p) => p?.status === 'open')) processing = true
      continue
    }
    if (invoice?.status !== 'paid') continue // void or uncollectible: nothing was paid
    if (!payments || invoice.payments.has_more) return { unsure: 'payments_unreadable' }
    let found = 0
    for (const p of payments) {
      if (p?.status !== 'paid') continue
      const ref = p.payment || {}
      let charge = null
      if (ref.payment_intent) charge = await chargeBehindIntent(stripe, ref.payment_intent)
      else if (ref.charge) charge = typeof ref.charge === 'object' ? ref.charge : await stripe.charges.retrieve(ref.charge)
      if (!charge?.id) return { unsure: 'charge_unreadable' }
      charges.set(charge.id, charge)
      found += 1
    }
    // Paid, with money taken, and no charge to show for it: paid some other way.
    if (!found && Number(invoice.amount_paid) > 0) return { unsure: 'paid_without_a_charge' }
  }
  if ([...charges.values()].some((c) => c.status === 'pending')) processing = true
  return processing ? { processing: true } : { charges: [...charges.values()] }
}

/**
 * Make (or adopt) the refund for each charge on a withdrawal marker, then mark it
 * done. Shared by the customer's request and by the webhook that finishes a
 * request which died after the cancel. Safe to run again at any point: a refund
 * already made is adopted, a refund can never exceed what its charge has left, and
 * a refund that Stripe reports as failed is not counted as money paid back.
 */
export async function finishWithdrawalRefund({ stripe, db, uid, subscriptionId, marker, now = Date.now() }) {
  const refundIds = []
  let refundedAmount = 0
  for (const entry of marker.charges || []) {
    if (!(entry?.amount > 0)) continue
    const charge = await stripe.charges.retrieve(entry.id)
    const listed = await stripe.refunds.list({ charge: entry.id, limit: 100 })
    const mine = (listed?.data || []).filter((r) => r?.metadata?.reason === WITHDRAWAL_REASON
      && r.metadata.subscriptionId === subscriptionId)
    const ours = mine.find((r) => !refundIsDead(r))
    if (ours) {
      refundIds.push(ours.id)
      refundedAmount += ours.amount
      continue
    }
    const left = (Number(charge.amount_captured ?? charge.amount) || 0) - (Number(charge.amount_refunded) || 0)
    const amount = Math.min(entry.amount, left)
    if (!(amount > 0)) continue
    const refund = await stripe.refunds.create({
      charge: entry.id,
      amount,
      reason: 'requested_by_customer',
      metadata: { firebaseUid: uid, reason: WITHDRAWAL_REASON, subscriptionId },
    }, { idempotencyKey: withdrawalIdempotencyKey(subscriptionId, entry.id, mine.length) })
    // A refund object that came back failed is not money returned: leave the
    // marker pending so the next attempt (a retry, or the webhook) makes another.
    if (refundIsDead(refund)) {
      throw new Error(`withdraw: the refund of charge ${entry.id} did not go through (${refund.status})`)
    }
    refundIds.push(refund.id)
    refundedAmount += refund.amount
  }
  const done = await completeWithdrawal(db, uid, subscriptionId, {
    refundId: refundIds[0] || null, refundIds, refundedAmount, completedAt: now,
  })
  return done || { ...marker, state: 'done', refundId: refundIds[0] || null, refundIds, refundedAmount }
}

/**
 * The whole withdrawal. Returns { status, body } for the handler to send, and
 * throws on anything unexpected (the handler turns that into failRequest). The
 * caller has already proved the account owns `customerId`.
 *
 * Order, and why it is safe to run again after any step fails:
 *   1. precheck      a finished withdrawal returns its stored result here
 *   2. decision      refuses outside the window, with nothing paid out
 *   3. payments      reads every paid invoice's charge; refuses (409) while a
 *                    payment is going through, when the customer holds a credit
 *                    balance, or when the history cannot be read with confidence
 *   4. claim marker  fixes the amounts once, BEFORE Stripe is touched
 *   5. cancel        tolerates "already canceled"
 *   6. write doc     access drops now rather than when the webhook lands
 *   7. refund        finishWithdrawalRefund: per charge, adopts an earlier
 *                    refund of ours, else creates one under a per-subscription,
 *                    per-charge idempotency key, capped by what the charge has
 *                    left; then marks the marker done with what was refunded
 */
export async function performWithdrawal({ stripe, db, uid, userData, customerId, now = Date.now() }) {
  const pre = withdrawalPrecheck(userData)
  if (!pre.ok) return refusalResult(pre)
  if (pre.action === 'done') return withdrawalResult(pre.marker)
  const subscriptionId = pre.subscriptionId

  let sub
  try {
    sub = await stripe.subscriptions.retrieve(subscriptionId)
  } catch (err) {
    if (err?.code === 'resource_missing') return refusalResult(withdrawalNoSubscription(null))
    throw err
  }
  const decision = withdrawalDecision({ sub, customerId, marker: pre.marker, now })
  if (!decision.ok) return refusalResult(decision)
  if (decision.action === 'done') return withdrawalResult(pre.marker)

  let marker = pre.marker
  if (decision.action === 'new') {
    // Everything that can refuse happens before the marker is written, so a
    // refused request leaves no trace.
    let paid = []
    // A trial has nothing paid: cancel only.
    if (sub.status !== 'trialing') {
      // A credit balance (a downgrade can leave one) means some of what the
      // customer paid was never charged to a card, so the charges alone are not
      // the amount to give back. A person decides that.
      const customer = await stripe.customers.retrieve(customerId)
      if (customer?.deleted || !Number.isFinite(customer?.balance) || customer.balance !== 0) {
        return refusalResult(NEEDS_SUPPORT)
      }
      const found = await withdrawalPayments(stripe, sub)
      if (found.unsure) {
        console.error('withdraw: the payment history could not be read with confidence — sent to support', {
          uid, subscriptionId, reason: found.unsure,
        })
        return refusalResult(NEEDS_SUPPORT)
      }
      if (found.processing) return refusalResult(PAYMENT_PROCESSING)
      paid = found.charges
    }
    if (paid.some((c) => { const owner = chargeCustomerId(c); return owner && owner !== customerId })) {
      throw new Error('withdraw: a charge on this subscription does not belong to this customer')
    }
    // A charge that never succeeded took no money; a disputed one cannot be refunded.
    const succeeded = paid.filter((c) => c.status === 'succeeded')
    const refundable = succeeded.filter((c) => c.disputed !== true)
    const due = refundable.map((c) => ({ id: c.id, currency: c.currency || null, amount: withdrawalRefundDue(c) }))
    if (due.some((d) => d.amount === null)) {
      throw new Error('withdraw: a charge carries no usable amount, so no refund can be worked out')
    }
    if (new Set(due.map((d) => d.currency)).size > 1) return refusalResult(NEEDS_SUPPORT)
    const charges = due.filter((d) => d.amount > 0).map((d) => ({ id: d.id, amount: d.amount }))
    const amount = charges.reduce((sum, c) => sum + c.amount, 0)
    // Why nothing is refunded, when that is the outcome (see NO_REFUND_MESSAGES).
    let noRefund = null
    if (sub.status === 'trialing') noRefund = 'trial'
    else if (!succeeded.length) noRefund = 'nothing_charged'
    else if (!refundable.length) noRefund = 'not_refundable'
    else if (amount === 0) noRefund = 'already_refunded'
    marker = await claimWithdrawal(db, uid, {
      subscriptionId,
      amount,
      currency: due[0]?.currency || null,
      charges,
      noRefund,
      state: 'pending',
      requestedAt: now,
      refundId: null,
    })
    if (marker.state === 'done') return withdrawalResult(marker)
  }

  let canceled = sub
  if (sub.status !== 'canceled') {
    try {
      canceled = await stripe.subscriptions.cancel(subscriptionId, { prorate: false, invoice_now: false })
    } catch (err) {
      const fresh = await stripe.subscriptions.retrieve(subscriptionId)
      if (fresh?.status !== 'canceled') throw err
      canceled = fresh
    }
  }
  await writeSubscriptionDoc(db, uid, canceled, now)

  const done = await finishWithdrawalRefund({ stripe, db, uid, subscriptionId, marker, now })
  return withdrawalResult(done)
}

// ─────────────────────────────────────────────────────────────────────────────
// SUBSCRIPTION RECONCILE — the safety net the one-off path already had
// ─────────────────────────────────────────────────────────────────────────────
// api/checkout-status.js reconciles a paid ONE-OFF session inside a transaction
// precisely because a completed payment must never depend on a single webhook
// delivery. A SUBSCRIPTION checkout had no equivalent: if
// checkout.session.completed and customer.subscription.created both failed to
// arrive (a wrong STRIPE_WEBHOOK_SECRET, a disabled endpoint, a 500 during a
// Firestore blip), a customer who had just paid sat on Free until a Stripe
// retry happened to succeed — while /checkout/return told them "Your Pro
// subscription is active".
//
// This decides whether to reconcile, and it refuses in the two cases where
// writing would be wrong rather than merely redundant.
export function subscriptionReconcileDecision(userData, session) {
  if (session?.mode !== 'subscription') return { reconcile: false, reason: 'not_a_subscription_session' }
  if (session?.status !== 'complete') return { reconcile: false, reason: 'session_not_complete' }
  const subscriptionId = typeof session.subscription === 'string'
    ? session.subscription
    : session.subscription?.id || null
  if (!subscriptionId) return { reconcile: false, reason: 'no_subscription_on_session' }
  const stored = userData?.subscription || null
  // Money that has gone back is not reconciled back into access. `accessRevoked`
  // is sticky for exactly this reason, and re-reading Stripe (which commonly
  // still reports `active` through a dispute) must not be a way around it.
  if (stored?.accessRevoked === true) return { reconcile: false, reason: 'access_revoked' }
  // Already Pro on the strength of this subscription — the webhook landed.
  if (stored?.id === subscriptionId && planForSubscription(stored).id === 'pro') {
    return { reconcile: false, reason: 'already_applied' }
  }
  return { reconcile: true, reason: stored?.id ? 'stored_state_is_stale' : 'webhook_never_landed', subscriptionId }
}

// Retrieve the subscription behind a completed checkout and write it through the
// same shape the webhook writes. Returns whether the account is Pro afterwards.
//
// The session has already been proved to belong to this account by the caller
// (checkout-status 403s on a firebaseUid mismatch before this runs), so this can
// only ever write what the webhook itself would have written — Stripe remains
// the authority on the subscription's status. It cannot fabricate access: a
// subscription Stripe calls `incomplete` reconciles to Free.
export async function reconcileSubscriptionCheckout({ stripe, db, uid, session, userData, customerId = null, now = Date.now() }) {
  const decision = subscriptionReconcileDecision(userData, session)
  if (!decision.reconcile) {
    return { reconciled: false, reason: decision.reason, isPro: planForSubscription(userData?.subscription || null).id === 'pro' }
  }
  let sub
  try {
    sub = await stripe.subscriptions.retrieve(decision.subscriptionId, { expand: SUBSCRIPTION_CHARGE_EXPAND })
  } catch (err) {
    // A paid subscription we could not confirm is a customer on Free with money
    // gone — never silent: an empty catch here would hide it.
    console.error('checkout-status: could not retrieve the subscription behind a paid checkout — the account may still be on Free', {
      uid, sessionId: session?.id, subscriptionId: decision.subscriptionId, error: err?.message, type: err?.type,
    })
    return { reconciled: false, reason: 'retrieve_failed', isPro: false }
  }
  const subCustomer = typeof sub?.customer === 'string' ? sub.customer : sub?.customer?.id || null
  if (customerId && subCustomer && subCustomer !== customerId) {
    console.error('checkout-status: subscription reconcile refused — customer mismatch', {
      uid, sessionId: session?.id, subscriptionId: decision.subscriptionId, subCustomer, customerId,
    })
    return { reconciled: false, reason: 'customer_mismatch', isPro: false }
  }
  // THE MONEY, not just our own flag. `subscriptionReconcileDecision` above
  // refuses on `stored.accessRevoked`, and until now that was the ONLY
  // revocation guard on this path — a flag read off the very document the
  // customer was allowed to delete. Deleting it made `stored` null, which made
  // the guard vacuous, and a Stripe subscription that keeps reporting `active`
  // through a dispute did the rest. So ask Stripe what happened to the charge,
  // which no client can delete.
  //
  // Only for a status that would GRANT: an `incomplete` or `canceled`
  // subscription reconciles to Free on its own and is not worth two API calls.
  let health = { ok: true, dirty: false, reason: 'status_grants_nothing', charge: null }
  if (subscriptionStatusGrantsAccess(sub)) {
    health = await subscriptionChargeHealth(stripe, sub)
  }
  if (!health.ok && !health.dirty) {
    // Could not read the charge. Refusing leaves a paying customer on Free until
    // the webhook lands, which is recoverable and loud; writing would grant Pro
    // on money nobody has verified, which is not.
    console.error('checkout-status: subscription reconcile refused — the charge behind this subscription could not be read', {
      uid, sessionId: session?.id, subscriptionId: sub?.id, reason: health.reason, error: health.error || null,
    })
    return { reconciled: false, reason: health.reason, isPro: false }
  }

  // A dirty charge is still WRITTEN DOWN, with the revocation stamped, rather
  // than skipped. Skipping would leave the document absent and let the next
  // renewal try again; writing puts the sticky flag back where every later
  // merge preserves it.
  //
  // The one exception is a plain full refund (not the 14-day withdrawal's): the
  // webhook keeps Pro to the period end and sets the plan not to renew, so this
  // does the same rather than stamping the sticky flag.
  const withdrawal = health.dirty && health.reason === 'full_refund'
    && await isWithdrawalRefundOf(stripe, health.charge, sub)
  const keepToPeriodEnd = health.dirty && health.reason === 'full_refund' && !withdrawal
  const stamp = health.dirty && !keepToPeriodEnd ? subscriptionRevocationStamp(sub, health, now) : null
  await writeSubscriptionDoc(db, uid, sub, now, stamp)
  if (keepToPeriodEnd) {
    const charge = health.charge || {}
    const paymentIntentId = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id || null
    try {
      await keepProUntilPeriodEnd(stripe, db, { sub, uid, paymentIntentId, chargeId: charge.id || null })
    } catch (err) {
      // Pro to the period end is already what was written; the plan not renewing
      // is what failed, so say so loudly instead of dropping it.
      console.error('checkout-status: a reconcile could not set a fully refunded subscription to end at the period end', {
        uid, sessionId: session?.id, subscriptionId: sub?.id, error: err?.message,
      })
    }
  }
  const isPro = planForSubscription({ ...subscriptionDocFields(sub, now), ...(stamp || {}) }).id === 'pro'
  if (stamp && health.reason === 'charge_disputed' && (health.charge?.refunded === true
    || (Number(health.charge?.amount_refunded) > 0 && Number(health.charge.amount_refunded) >= Number(health.charge.amount)))) {
    // Disputed and then fully refunded: access stays revoked (stamped above), but a
    // Free user must not be charged again, so the plan stops renewing. Non-fatal.
    try {
      await scheduleCancelAtPeriodEnd(stripe, {
        sub, paymentIntentId: typeof health.charge.payment_intent === 'string' ? health.charge.payment_intent : null, chargeId: health.charge.id || null,
      })
    } catch (err) {
      console.error('checkout-status: a reconcile could not stop renewal on a disputed, fully refunded subscription', {
        uid, sessionId: session?.id, subscriptionId: sub?.id, error: err?.message,
      })
    }
  }
  if (keepToPeriodEnd) {
    console.warn('checkout-status: reconciled a fully refunded subscription — Pro kept to the period end', {
      uid, sessionId: session?.id, subscriptionId: sub?.id, stripeStatus: sub?.status, isPro,
    })
    return { reconciled: true, reason: decision.reason, isPro }
  }
  if (stamp) {
    console.error('checkout-status: a reconcile rebuilt a subscription whose money had gone back — access stays REVOKED', {
      uid, sessionId: session?.id, subscriptionId: sub?.id, stripeStatus: sub?.status, reason: health.reason,
    })
    return { reconciled: false, reason: health.reason, isPro }
  }
  console.warn('checkout-status: reconciled a paid subscription the webhook had not applied', {
    uid, sessionId: session?.id, subscriptionId: sub?.id, stripeStatus: sub?.status, reason: decision.reason, isPro,
  })
  return { reconciled: true, reason: decision.reason, isPro }
}

// ─────────────────────────────────────────────────────────────────────────────
// ONE STRIPE CUSTOMER PER ACCOUNT, under concurrency
// ─────────────────────────────────────────────────────────────────────────────
// api/create-checkout.js used to read `stripeCustomerId`, create a customer when
// it was absent, then merge the id back. Two first checkouts in flight — a
// double click, two tabs — both read null, both create, and the second write
// wins. The first customer is orphaned in Stripe with metadata.firebaseUid
// pointing at the same account, and `uidForCustomer` in the webhook (which
// refuses to guess when two documents claim one customer) is not the same guard
// in the other direction: it protects one customer with two accounts, not one
// account with two customers.
//
// TWO GUARDS, because neither alone is enough:
//
//   1. AN IDEMPOTENCY KEY derived from the uid. Stripe replays the FIRST
//      response for a repeated create under the same key, so two concurrent
//      creates collapse to one customer instead of two. This is the half that
//      actually closes the race — a search-then-create still has a window
//      between the search and the create.
//   2. A TRANSACTION that re-reads the document before claiming it. If another
//      request stored an id first, that id wins and this one is discarded, so
//      the document can only ever name one customer. This is the half that
//      stops a lost update if Stripe's key ever expires (they last 24 hours).
export const customerIdempotencyKey = (uid) => `uil4b:create-customer:${uid}`

export async function ensureStripeCustomer(stripe, db, uid, known = null) {
  if (known) return known
  const ref = db.collection('users').doc(uid)
  const existing = (await ref.get()).data()?.stripeCustomerId
  if (existing) return existing
  const customer = await stripe.customers.create(
    { metadata: { firebaseUid: uid } },
    { idempotencyKey: customerIdempotencyKey(uid) },
  )
  return db.runTransaction(async (tx) => {
    const claimed = (await tx.get(ref)).data()?.stripeCustomerId
    // Another request in flight claimed the document first. Its id is the one
    // the webhook's customer lookup will resolve, so it wins; ours is at worst
    // the same customer replayed by the idempotency key.
    if (claimed) return claimed
    tx.set(ref, { stripeCustomerId: customer.id }, { merge: true })
    return customer.id
  })
}
