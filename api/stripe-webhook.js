import { adminDb } from './_lib/firebase-admin.js'
import { getStripeServer } from './_lib/stripe.js'
import {
  claimStripeEvent,
  completeStripeEvent,
  disputeRestoreDecision,
  lifetimeEntitlementFromSession,
  lifetimeGrantDecision,
  lifetimeGrantHealth,
  releaseStripeEvent,
  retrieveSessionWithCharge,
  revocationUpdate,
  subscriptionChargeHealth,
  subscriptionRevocationStamp,
  subscriptionStatusGrantsAccess,
  writeSubscriptionDoc,
  chargeHasWithdrawalRefund,
  finishWithdrawalRefund,
  withdrawalMarkerFor,
  writeSubscriptionForEvent,
} from './_lib/billing.js'

import { sendTrialReminder } from './_lib/trialReminder.js'
import { legalEmailsEnabled, sendTrialStartEmail, sendWithdrawalConfirmedEmail } from './_lib/legalEmails.js'

export const config = { api: { bodyParser: false } }

async function buffer(readable) {
  const chunks = []
  for await (const chunk of readable) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  return Buffer.concat(chunks)
}

async function upsertSubscription(stripe, subscription, eventCreated) {
  const uid = subscription.metadata?.firebaseUid
  if (!uid) {
    const userUid = await uidForCustomer(subscription.customer)
    if (!userUid) return
    return writeSubscription(userUid, subscription, null, stripe, eventCreated)
  }
  return writeSubscription(uid, subscription, null, stripe, eventCreated)
}

// A refund is the 14-day withdrawal's (api/create-portal.js) when the refund itself
// says so: it carries the withdrawal reason and this subscription's id. Reading it
// off the refund, not off a marker on the user document, is what keeps a late
// event for an earlier withdrawal exempt after a later one has rewritten the marker.
// A full refund made by hand carries neither, so it still revokes.
const isWithdrawalRefundOf = (stripe, charge, sub) => chargeHasWithdrawalRefund(stripe, charge?.id, sub?.id)

// A withdrawal whose request died after the cancel but before the refund finished
// is finished here when Stripe reports the subscription deleted, from the amounts
// stored before anything was cancelled. The same idempotent path as the customer's
// own retry, so it can never refund twice. Throws on failure so Stripe redelivers.
export async function finishStrandedWithdrawal(stripe, sub, db = null, now = Date.now()) {
  const database = db || adminDb()
  const uid = sub?.metadata?.firebaseUid || await uidForCustomer(sub?.customer, database)
  if (!uid) return 'no_account'
  const stored = (await database.collection('users').doc(uid).get()).data()?.subscription
  const marker = withdrawalMarkerFor(stored, sub?.id)
  if (marker?.state !== 'pending') return 'nothing_to_finish'
  try {
    await finishWithdrawalRefund({ stripe, db: database, uid, subscriptionId: sub.id, marker, now })
  } catch (err) {
    console.error('stripe-webhook: a cancelled subscription was NOT refunded — its withdrawal refund could not be finished', {
      uid, subscriptionId: sub.id, error: err?.message,
    })
    throw err
  }
  return 'finished'
}

// The subscription document's SHAPE lives in _lib/billing.js, not here, for two
// reasons that both cost money when they are ignored:
//
//   · `current_period_end` is not a field on Subscription any more. Stripe moved
//     it onto SubscriptionItem in 2025-03-31.basil and stripe@22.2.0 pins
//     2026-05-27.dahlia, so the `sub.current_period_end` this used to read was
//     `undefined` on every SDK path and `currentPeriodEnd` was written null —
//     which silently disables the stale-period safety net in _lib/plans.js. The
//     long note in _lib/billing.js is the evidence.
//   · api/checkout-status.js has to write the SAME document when it reconciles a
//     subscription checkout the webhook never delivered. Two hand-written copies
//     of this object drift, and a drift here puts a customer on the wrong plan.
//
// `db` is injectable so tests/unit/subscription-period-end.test.js can assert
// what THIS CALL SITE writes, not merely what the helper returns.
//
// `stripe` is injectable for the same reason, and it is what makes a RENEWAL
// safe. Every customer.subscription.* delivery lands here, and the write is a
// { merge: true } — which is the only thing that ever made `accessRevoked`
// sticky. Merge onto a document that is not there and the flag is simply gone:
// a charged-back customer whose profile had been deleted was handed Pro back by
// the next renewal, with no action on their part at all. firestore.rules no
// longer lets a client delete that document, and this is the half that does not
// depend on the rule being published.
//
// Only a status that would GRANT access is checked, so an ordinary cancellation
// or past_due delivery costs nothing extra. A clean charge writes exactly the
// document it always wrote — byte for byte, which
// tests/unit/subscription-period-end.test.js pins.
//
// `eventCreated` is the delivering event's `created` time. When it is given, the
// write goes through writeSubscriptionForEvent, which skips a delivery older
// than the stored state (the ordering rules are in _lib/billing.js).
export async function writeSubscription(uid, sub, db = null, stripe = null, eventCreated = null) {
  const database = db || adminDb()
  let extra = null
  if (stripe && subscriptionStatusGrantsAccess(sub)) {
    const health = await subscriptionChargeHealth(stripe, sub)
    if (!health.ok && !health.dirty) {
      // The charge could not be read. Write the document as before — stamping a
      // revocation on a Stripe hiccup would drop a paying customer to Free,
      // which is worse than the gap this closes — but never silently.
      console.error('stripe-webhook: could not read the charge behind a subscription — written WITHOUT a revocation check', {
        uid, subscriptionId: sub?.id, reason: health.reason, error: health.error || null,
      })
    } else if (health.dirty && health.reason === 'full_refund' && await isWithdrawalRefundOf(stripe, health.charge, sub)) {
      // A late delivery of the subscription's pre-cancel state, arriving after the
      // withdrawal refunded its charge. That refund is not a reason to revoke.
      console.warn('stripe-webhook: latest charge refunded by a 14-day withdrawal — no revocation stamped', {
        uid, subscriptionId: sub?.id, stripeStatus: sub?.status,
      })
    } else if (health.dirty && health.reason === 'full_refund') {
      // A full refund of a subscription charge ends the plan at the period's end
      // (keepProUntilPeriodEnd), it does not remove access now. The update that
      // follows that cancel lands here with the refunded charge still the latest,
      // so stamping the sticky flag would undo it. A dispute still stamps below.
      console.warn('stripe-webhook: latest charge fully refunded — access runs to the period end, no revocation stamped', {
        uid, subscriptionId: sub?.id, stripeStatus: sub?.status,
      })
    } else if (health.dirty) {
      console.warn('stripe-webhook: subscription written with access REVOKED — its latest charge has gone back', {
        uid, subscriptionId: sub?.id, stripeStatus: sub?.status, reason: health.reason,
      })
      extra = subscriptionRevocationStamp(sub, health)
    }
  }

  if (eventCreated == null) {
    await writeSubscriptionDoc(database, uid, sub, Date.now(), extra)
    return
  }
  const decision = await writeSubscriptionForEvent(database, uid, sub, eventCreated, Date.now(), extra)
  if (!decision.write) {
    console.warn('stripe-webhook: subscription delivery skipped — the stored state is newer', {
      uid, subscriptionId: sub?.id, stripeStatus: sub?.status, eventCreated, reason: decision.reason,
    })
  }
}

// Resolves the Firebase uid for a Stripe customer id (used by invoice events
// that don't carry firebaseUid in metadata).
//
// `stripeCustomerId` was client-writable until the firestore.rules lock, so a
// second document claiming the same customer id is a tampering signal, not a
// tie to break. Read two and refuse to guess — writing billing state onto the
// wrong account is worse than not writing it, and the log line is the alert.
async function uidForCustomer(customerId, db = null) {
  if (!customerId) return null
  const snap = await (db || adminDb())
    .collection('users')
    .where('stripeCustomerId', '==', customerId)
    .limit(2)
    .get()
  if (snap.empty) return null
  if (snap.size > 1) {
    console.error('stripe-webhook: MULTIPLE user documents claim the same Stripe customer id — refusing to guess', {
      customerId, uids: snap.docs.map((d) => d.id),
    })
    return null
  }
  return snap.docs[0].id
}

// Prefers the uid stamped on the PaymentIntent at checkout creation
// (api/create-checkout.js) over the stripeCustomerId lookup, because that
// metadata is written by Stripe from our server call and was never reachable
// by a client.
async function uidForPaymentIntent(stripe, paymentIntentId, fallbackCustomerId) {
  if (paymentIntentId) {
    try {
      const intent = await stripe.paymentIntents.retrieve(paymentIntentId)
      const uid = intent?.metadata?.firebaseUid
      if (typeof uid === 'string' && uid.length > 0) return uid
    } catch (err) {
      console.error('stripe-webhook: could not retrieve payment intent for uid resolution', {
        paymentIntentId, error: err?.message,
      })
    }
  }
  return uidForCustomer(fallbackCustomerId)
}

function paymentIntentIdOf(object) {
  const intent = object?.payment_intent
  if (typeof intent === 'string') return intent
  return intent?.id || null
}

async function grantLifetimeEntitlement(stripe, rawSession) {
  const uid = rawSession?.metadata?.firebaseUid
  if (!uid) return false

  // The webhook payload is a snapshot from when the event was created. Re-read
  // the session (with the charge expanded) so a replayed or retried delivery
  // cannot re-grant on money that has since been refunded or charged back.
  let session
  try {
    session = await retrieveSessionWithCharge(stripe, rawSession.id)
  } catch (err) {
    console.error('stripe-webhook: could not re-read checkout session before granting', {
      uid, sessionId: rawSession.id, error: err?.message,
    })
    return false
  }

  const health = lifetimeGrantHealth(session)
  if (!health.ok) {
    console.error('stripe-webhook: lifetime grant refused — payment is not clean', {
      uid, sessionId: session.id, reason: health.reason,
    })
    return false
  }

  const candidate = lifetimeEntitlementFromSession(session)
  if (!candidate) return false

  const db = adminDb()
  const ref = db.collection('users').doc(uid)
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const current = snap.exists ? snap.data() : {}

    if (current?.stripeCustomerId && candidate.customerId !== current.stripeCustomerId) {
      // A paid session we refuse to honour is money taken without access, so it
      // must never fail silently — this is the one branch an owner has to see.
      console.error('stripe-webhook: paid lifetime session rejected — customer mismatch', {
        uid, sessionId: session.id, sessionCustomer: candidate.customerId, userCustomer: current.stripeCustomerId,
      })
      return false
    }

    const decision = lifetimeGrantDecision(current, candidate)
    if (decision.action === 'noop') return true
    if (decision.action !== 'grant') {
      console.error('stripe-webhook: lifetime grant refused by entitlement state', {
        uid, sessionId: session.id, reason: decision.reason,
      })
      return false
    }

    tx.set(ref, {
      lifetimeEntitlement: { ...candidate, grantedAt: decision.grantedAt },
    }, { merge: true })
    return true
  })
}

// One revocation implementation for every way money can go back: full refund,
// dispute opened, and dispute funds withdrawn. Keyed on the PaymentIntent so a
// revocation can only ever hit the entitlement that payment actually bought.
async function revokeByPaymentIntent(stripe, {
  paymentIntentId,
  customerId = null,
  chargeId = null,
  disputeId = null,
  reason,
}) {
  if (!paymentIntentId) {
    console.error('stripe-webhook: revocation skipped — no payment intent on the event', { reason, chargeId })
    return false
  }
  const uid = await uidForPaymentIntent(stripe, paymentIntentId, customerId)
  if (!uid) {
    console.error('stripe-webhook: revocation could not resolve a user — access may still be active', {
      reason, paymentIntentId, chargeId, customerId,
    })
    return false
  }

  const db = adminDb()
  const ref = db.collection('users').doc(uid)
  const revoked = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const entitlement = snap.data()?.lifetimeEntitlement
    if (!entitlement || entitlement.paymentIntentId !== paymentIntentId) return false
    // An already-revoked entitlement is still re-written when a NEWER reason
    // arrives (a refund settling an open dispute, say), so the record always
    // names the most recent thing that happened to the money. Only a delivery
    // that says nothing new skips the write.
    const { changed, fields } = revocationUpdate(entitlement, { reason, chargeId, disputeId })
    if (!changed) return true // already recorded
    tx.set(ref, {
      lifetimeEntitlement: { ...entitlement, ...fields },
    }, { merge: true })
    return true
  })
  if (revoked) console.warn('stripe-webhook: lifetime entitlement revoked', { uid, reason, paymentIntentId })
  return revoked
}

// ── Reversed SUBSCRIPTION payments ──────────────────────────────────────────
//
// revokeByPaymentIntent above only ever touches `lifetimeEntitlement`, and only
// when the entitlement's own paymentIntentId matches. A reversed SUBSCRIPTION
// charge has a PaymentIntent belonging to an invoice, not to the one-off
// purchase — so that transaction found nothing, returned false, and the yearly
// entitlement stayed active while the money went back.
//
// THE USER LINK IS THE HARD PART, and it is why this cannot reuse
// uidForPaymentIntent. That helper reads `metadata.firebaseUid` off the
// PaymentIntent, which api/create-checkout.js stamps at checkout — so it is
// there for the FIRST payment and absent from every renewal, because Stripe
// creates a fresh PaymentIntent per invoice and copies none of our metadata. A
// chargeback almost always lands on a renewal. The reliable link is the
// SUBSCRIPTION's own metadata, which checkout does stamp and which Stripe
// carries for the life of the subscription; the customer lookup stays as a
// fallback for subscriptions created before that was true.
//
// THE PAYMENT-TO-SUBSCRIPTION HOP GOES THROUGH InvoicePayment. Stripe's Basil
// API release (2025-03-31) removed `invoice` from the PaymentIntent and Charge
// objects and the top-level `subscription` from the Invoice, so neither can be
// walked. A lookup that tried would get `undefined`, return null on every call
// and leave the revocation path below unreachable, without throwing or logging.
// The SDK in node_modules pins its own ApiVersion and api/_lib/stripe.js passes
// none, so the account's dashboard default does not change this.
//
// InvoicePayment links a payment to an invoice, because an invoice may be paid
// by several payments. The filter is Stripe's documented shape,
// `payment[type]=payment_intent` plus `payment[payment_intent]=<id>`, and the
// subscription is read from `parent.subscription_details.subscription`, guarded
// on `parent.type`, since an invoice can have a different parent entirely. The
// list takes the PaymentIntent id directly, so no PaymentIntent retrieve is
// needed.
//
// The user link is still the subscription's own metadata: this function returns
// the Subscription for the caller to read it from.
// Exported for tests/unit/chargeback-lookup.test.js, the same way
// writeSubscription is. Vercel only ever reads the default export and `config`,
// so a named export costs the handler nothing and the lookup stays testable.
export async function subscriptionForPaymentIntent(stripe, paymentIntentId) {
  if (!paymentIntentId) return null
  try {
    const payments = await stripe.invoicePayments.list({
      payment: { type: 'payment_intent', payment_intent: paymentIntentId },
      limit: 1,
    })
    const invoiceRef = payments?.data?.[0]?.invoice
    const invoiceId = typeof invoiceRef === 'string' ? invoiceRef : invoiceRef?.id
    if (!invoiceId) return null   // a one-off payment, not a subscription charge

    const invoice = await stripe.invoices.retrieve(invoiceId)
    const parent = invoice?.parent
    // `subscription_details` is one of several parent types; an invoice raised
    // for anything else is not a subscription charge and must not be guessed at.
    const subRef = parent?.type === 'subscription_details'
      ? parent?.subscription_details?.subscription
      : undefined
    const subId = typeof subRef === 'string' ? subRef : subRef?.id
    if (!subId) return null

    return await stripe.subscriptions.retrieve(subId)
  } catch (err) {
    console.error('stripe-webhook: could not trace a reversed charge to its subscription', {
      paymentIntentId, error: err?.message,
    })
    return null
  }
}

// A full refund of a subscription charge that is not a withdrawal: the period is
// paid for and ends where it was always going to, so access is left alone and the
// subscription is set to end there instead of renewing. Nothing sticky is stamped;
// the ordinary subscription.updated / deleted deliveries end Pro at the period end.
// Safe on redelivery: the Stripe call is skipped once the end is already set or the
// subscription has ended, and carries an idempotency key besides. A Stripe failure
// throws, so the event is retried rather than recorded as handled.
async function keepProUntilPeriodEnd(stripe, { sub, uid, paymentIntentId, chargeId }) {
  const ended = sub.status === 'canceled' || sub.status === 'incomplete_expired'
  const endScheduled = sub.cancel_at_period_end === true || !!sub.cancel_at
  let setCancel = false
  if (!ended && !endScheduled) {
    await stripe.subscriptions.update(
      sub.id,
      { cancel_at_period_end: true },
      { idempotencyKey: `uil4b:refund-period-end:${sub.id}:${chargeId || paymentIntentId}` },
    )
    setCancel = true
  }

  const db = adminDb()
  const ref = db.collection('users').doc(uid)
  await db.runTransaction(async (tx) => {
    const existing = (await tx.get(ref)).data()?.subscription
    // Recorded once: a redelivery keeps the first time and charge.
    if (Number.isFinite(existing?.refundedAt) && existing.refundChargeId === (chargeId || null)) return
    tx.set(ref, {
      subscription: { refundedAt: Date.now(), refundChargeId: chargeId || null, updatedAt: Date.now() },
    }, { merge: true })
  })
  console.warn('stripe-webhook: full refund of a subscription charge — Pro kept to the period end, plan set not to renew', {
    uid, paymentIntentId, subscriptionId: sub.id, stripeStatus: sub.status, setCancel,
  })
}

// Revoke access bought by a subscription payment that has gone back.
//
// `accessRevoked` is a SEPARATE, STICKY field and not a status, because
// writeSubscription() overwrites `status` from Stripe on every
// customer.subscription.* delivery. A disputed subscription commonly still
// reads `active` in Stripe for a while, so a revocation written into `status`
// would be quietly undone by the next event — in the customer's favour, on
// money we no longer hold. api/_lib/plans.js checks the flag ahead of both the
// active check and the past-due grace.
//
// Stripe's own subscription is deliberately NOT cancelled here. Cancelling is
// an irreversible outward action on a live billing account taken off the back
// of one webhook, so the subscription record is left for a person to act on,
// and the log line below records that it was left alone.
//
// Stripe does not cancel a disputed subscription by default: cancel-on-dispute
// is a Billing dashboard setting (docs.stripe.com/billing/subscriptions/cancel,
// "Configure automatic cancellation after a dispute"). Without it, a disputed
// subscription keeps renewing, invoicing and firing customer.subscription.updated
// at this webhook every period. writeSubscription above therefore re-checks the
// charge whenever a delivery would grant access, instead of trusting the merge
// to carry the flag.
//
// Access stops either way, because the flag below is what plans.js reads.
async function revokeSubscriptionAccess(stripe, { paymentIntentId, customerId = null, chargeId = null, disputeId = null, reason }) {
  const sub = await subscriptionForPaymentIntent(stripe, paymentIntentId)
  if (!sub) return false

  const uid = sub.metadata?.firebaseUid || await uidForCustomer(sub.customer || customerId)
  if (!uid) {
    console.error('stripe-webhook: a subscription payment was reversed and no user could be resolved — ACCESS MAY STILL BE ACTIVE', {
      reason, paymentIntentId, chargeId, disputeId, subscriptionId: sub.id, customerId: sub.customer || customerId,
    })
    return false
  }

  // The 14-day withdrawal (api/create-portal.js) refunds the whole charge, so
  // this is the normal path for it, not an edge case. The action has already
  // cancelled the subscription, and a sticky `accessRevoked` would keep the
  // customer on Free through a later, legitimate resubscription. Only a refund
  // that carries the withdrawal's stamp for THIS subscription is exempt; any
  // other full refund, and every dispute, still stamps.
  if (reason === 'full_refund' && chargeId
    && await isWithdrawalRefundOf(stripe, { id: chargeId }, sub)) {
    console.warn('stripe-webhook: full refund of a withdrawn subscription — already cancelled, no revocation stamped', {
      uid, paymentIntentId, subscriptionId: sub.id,
    })
    // Tell the customer it is done. Off unless LEGAL_EMAILS_ENABLED is set, once per
    // subscription, and never throws, so a mail problem cannot fail this delivery.
    // This delivery is never sent again for the email, so a busy provider is logged
    // with the subscription (never the address) for a resend by hand.
    if (await sendWithdrawalConfirmedEmail(sub, uid, chargeId, { db: adminDb, stripe }) === 'retry') {
      console.error(`legal-email-resend-needed ${JSON.stringify({ kind: 'withdrawal', subscriptionId: sub.id })}`)
    }
    return false
  }

  // Any other full refund of a subscription charge: the buyer keeps Pro to the end
  // of the period already paid for, and the plan does not renew. Only a dispute
  // takes access away at once.
  //
  // A subscription already revoked by a dispute stays revoked: it falls through to
  // the stamp below, which rewrites only the reason to `full_refund` so that a
  // later won dispute cannot lift it (restoreSubscriptionAfterDisputeWon refuses
  // that reason). Nothing is scheduled with Stripe in that case.
  const db = adminDb()
  if (reason === 'full_refund') {
    const stored = (await db.collection('users').doc(uid).get()).data()?.subscription
    if (stored?.accessRevoked !== true) {
      await keepProUntilPeriodEnd(stripe, { sub, uid, paymentIntentId, chargeId })
      return false
    }
  }

  const ref = db.collection('users').doc(uid)
  await db.runTransaction(async (tx) => {
    const existing = (await tx.get(ref)).data()?.subscription
    // Stamped ONCE, on the transition. A dispute produces two events (created,
    // then funds_withdrawn) and Stripe retries deliveries, so re-stamping would
    // move the banner's key and re-surface a notice the user had already read.
    // The reason is still updated, so the record names the most recent thing
    // that happened to the money.
    const revokedAt = existing?.accessRevoked === true && Number.isFinite(existing?.accessRevokedAt)
      ? existing.accessRevokedAt
      : Date.now()
    tx.set(ref, {
      subscription: {
        accessRevoked: true,
        accessRevokedAt: revokedAt,
        accessRevokedReason: reason,
        accessRevokedPaymentIntentId: paymentIntentId,
        accessRevokedSubscriptionId: sub.id,
        updatedAt: Date.now(),
      },
    }, { merge: true })
  })

  console.warn('stripe-webhook: subscription access revoked — the Stripe subscription itself was left alone', {
    uid, reason, paymentIntentId, subscriptionId: sub.id, stripeStatus: sub.status,
  })
  return true
}

// Clear a subscription revocation. Only ever called for a dispute closed in our
// favour, and only when it is THIS dispute's revocation being lifted — a won
// dispute on a subscription that was separately refunded stays revoked.
async function restoreSubscriptionAfterDisputeWon(stripe, dispute, paymentIntentId) {
  const sub = await subscriptionForPaymentIntent(stripe, paymentIntentId)
  if (!sub) return false
  const uid = sub.metadata?.firebaseUid || await uidForCustomer(sub.customer)
  if (!uid) return false

  const db = adminDb()
  const ref = db.collection('users').doc(uid)
  return db.runTransaction(async (tx) => {
    const existing = (await tx.get(ref)).data()?.subscription
    if (existing?.accessRevoked !== true) return false
    if (existing.accessRevokedPaymentIntentId !== paymentIntentId) return false
    // A refund is final; a won dispute does not undo one.
    if (existing.accessRevokedReason === 'full_refund') return false
    tx.set(ref, {
      subscription: {
        accessRevoked: false,
        accessRevokedAt: null,
        accessRevokedReason: null,
        accessRevokedPaymentIntentId: null,
        accessRevokedSubscriptionId: null,
        updatedAt: Date.now(),
      },
    }, { merge: true })
    console.warn('stripe-webhook: subscription access restored after a won dispute', { uid, paymentIntentId })
    return true
  })
}

// A dispute closed in our favour returns the money, so the access it bought
// comes back — but only if it was revoked FOR that dispute and the charge is
// otherwise clean (a won dispute on a separately refunded charge stays revoked).
async function restoreAfterDisputeWon(stripe, dispute) {
  const paymentIntentId = paymentIntentIdOf(dispute) || null
  if (!paymentIntentId) return false
  const uid = await uidForPaymentIntent(stripe, paymentIntentId, null)
  if (!uid) {
    console.error('stripe-webhook: won dispute could not resolve a user — access not restored', {
      disputeId: dispute?.id, paymentIntentId,
    })
    return false
  }

  // The dispute payload carries no refund information, so the charge itself is
  // the only thing that can prove the money is actually ours. Without this read,
  // a merchant who refunds to settle a chargeback and then wins it anyway hands
  // the customer their money AND permanent Pro.
  const chargeId = typeof dispute?.charge === 'string' ? dispute.charge : dispute?.charge?.id || null
  let charge = null
  if (chargeId) {
    try {
      charge = await stripe.charges.retrieve(chargeId)
    } catch (err) {
      console.error('stripe-webhook: could not read the charge behind a won dispute — access not restored', {
        uid, disputeId: dispute?.id, chargeId, error: err?.message,
      })
      return false
    }
  }

  const db = adminDb()
  const ref = db.collection('users').doc(uid)
  let refusal = null
  const restored = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const entitlement = snap.data()?.lifetimeEntitlement
    if (!entitlement || entitlement.paymentIntentId !== paymentIntentId) return false
    const decision = disputeRestoreDecision(entitlement, charge, dispute?.id || null)
    if (!decision.ok) {
      refusal = decision.reason
      return false
    }
    const now = Date.now()
    tx.set(ref, {
      lifetimeEntitlement: {
        ...entitlement,
        active: true,
        revokedAt: null,
        revokedReason: null,
        disputeId: null,
        updatedAt: now,
      },
    }, { merge: true })
    return true
  })
  if (restored) {
    console.warn('stripe-webhook: lifetime entitlement restored after a won dispute', { uid, paymentIntentId })
  } else if (refusal && refusal !== 'already_active') {
    // A won dispute that does NOT restore access is a support case (the buyer
    // stays on Free after we kept the money), so it must be visible in the log.
    console.error('stripe-webhook: won dispute did NOT restore access', {
      uid, disputeId: dispute?.id, chargeId, paymentIntentId, reason: refusal,
    })
  }
  return restored
}

// Whether Stripe now reports the invoice as paid. A failure event can be
// delivered after a retry has already paid the invoice; flagging it then would
// show a paying customer the failure banner and start their grace window. If
// the invoice cannot be read, the flag is written as it always was.
async function invoiceNowPaid(stripe, invoice) {
  if (!stripe || !invoice?.id) return false
  try {
    const current = await stripe.invoices.retrieve(invoice.id)
    return current?.status === 'paid'
  } catch (err) {
    console.error('stripe-webhook: could not read the failed invoice — flagging it as failed', {
      invoiceId: invoice.id, error: err?.message,
    })
    return false
  }
}

// Whether the failure on record belongs to a different invoice that Stripe now
// reports as paid. That failure is over, so a new failing invoice is a new
// failure and gets its own grace window rather than inheriting the old start
// time. A voided invoice was never paid, so it does not restart the window. A
// record without an invoice id, the same invoice failing again, or an invoice
// Stripe says it cannot find all count as "not settled" and keep the original
// start time. A read that may succeed on a retry throws instead, so the event
// is released and Stripe redelivers it.
async function oldFailureSettled(stripe, existing, invoice, uid) {
  const oldId = typeof existing?.failedInvoiceId === 'string' ? existing.failedInvoiceId : null
  if (!stripe || !oldId || oldId === invoice?.id) return false
  try {
    const old = await stripe.invoices.retrieve(oldId)
    return old?.status === 'paid'
  } catch (err) {
    if (isTransientStripeError(err)) throw Object.assign(err, { redeliver: true })
    console.error('stripe-webhook: could not read the earlier failed invoice — keeping its failure start time', {
      uid, invoiceId: oldId, error: err?.message,
    })
    return false
  }
}

/**
 * Flag a failed invoice payment on the customer's account, unless the invoice
 * has been paid since. Returns 'no_account', 'already_paid', 'flagged',
 * 'kept_newer_failure' (a failure created after this event is already recorded)
 * or 'kept_newer_state' (a newer event has stored the same subscription as
 * healthy).
 *
 * `eventCreated` is the Stripe event's `created` (seconds). It is stored as
 * `paymentFailedEventCreated` so writeSubscriptionForEvent can tell a
 * subscription delivery from before this failure from one that follows it, and
 * it orders failures against each other and against a late healthy
 * customer.subscription.updated.
 */
export async function flagPaymentFailed(stripe, invoice, db = null, eventCreated = null) {
  const database = db || adminDb()
  const uid = await uidForCustomer(invoice.customer, database)
  if (!uid) return 'no_account'
  if (await invoiceNowPaid(stripe, invoice)) {
    console.warn('stripe-webhook: payment failure skipped — the invoice has been paid since', {
      uid, invoiceId: invoice.id,
    })
    return 'already_paid'
  }
  const ref = database.collection('users').doc(uid)

  // `paymentFailedAt` is the clock the seven-day grace window runs on
  // (api/_lib/plans.js), so it has to be stamped ONCE — on the transition into
  // failure — and then survive every retry. Stripe fires invoice.payment_failed
  // again on each Smart Retry; re-stamping here would push the window forward
  // each time, which is the same as having no window at all. The exception is a
  // failure whose invoice has since been paid (oldFailureSettled): the
  // next failing invoice is a new failure and starts a fresh window.
  let decidedAt = Date.now()
  let priorFailure = null
  try {
    const existing = (await ref.get()).data()?.subscription
    if (existing?.paymentFailed === true) priorFailure = existing
    if (existing?.paymentFailed === true && Number.isFinite(existing?.paymentFailedAt)
      && !(await oldFailureSettled(stripe, existing, invoice, uid))) {
      decidedAt = existing.paymentFailedAt
    }
  } catch (err) {
    if (err?.redeliver) throw err
    // A read failure must not swallow the failure flag. Stamping "now" can only
    // ever be generous to the customer by at most one retry interval.
    console.error('stripe-webhook: could not read existing payment state', { uid, error: err?.message })
  }

  // The decisions above rest on a read taken before the Stripe lookups, so the
  // write re-reads the record inside a transaction (as clearPaymentFailure
  // does). A failure flagged or cleared in the meantime is taken into account
  // instead of being overwritten with a stale clock.
  const basis = priorFailure
    ? { failedInvoiceId: storedFailedInvoiceId(priorFailure), paymentFailedAt: priorFailure.paymentFailedAt ?? null }
    : null
  // Why planWrite last returned null, for the caller's outcome.
  let skipped = 'kept_newer_failure'
  const planWrite = (current) => {
    // A failure event created BEFORE the newest event stored for the same
    // subscription, which now grants access, is older news: the subscription has
    // recovered since. Events created in the same second are not ordered by their
    // timestamps, so a tie still lands (as in subscriptionWriteDecision). A
    // different or unknown subscription id is never held back by this rule.
    const failedSubscriptionId = invoiceSubscription(invoice).id
    if (failedSubscriptionId && current?.id === failedSubscriptionId
      && subscriptionStatusGrantsAccess(current)
      && Number.isFinite(eventCreated) && Number.isFinite(current.stripeEventCreated)
      && eventCreated < current.stripeEventCreated) {
      console.warn('stripe-webhook: payment failure skipped — the subscription has a newer healthy state', {
        uid, invoiceId: invoice.id, eventCreated, storedEventCreated: current.stripeEventCreated,
      })
      skipped = 'kept_newer_state'
      return null
    }
    skipped = 'kept_newer_failure'
    const failure = current?.paymentFailed === true ? current : null
    // A failure event created BEFORE the failure on record is older news: it
    // must not move the record back to an older invoice or event time, or paying
    // the older invoice would clear a failure it does not settle.
    if (failure && Number.isFinite(eventCreated) && Number.isFinite(failure.paymentFailedEventCreated)
      && eventCreated < failure.paymentFailedEventCreated) {
      console.warn('stripe-webhook: payment failure skipped — a newer failure is already recorded', {
        uid, invoiceId: invoice.id, eventCreated, recordedEventCreated: failure.paymentFailedEventCreated,
      })
      return null
    }
    // The clock decided above holds only while the failure on record is still the
    // one it was decided about; otherwise the record as it is now decides.
    let failedAt = Date.now()
    if (failure && basis && sameFailureOnRecord(failure, basis)) failedAt = decidedAt
    else if (failure && Number.isFinite(failure.paymentFailedAt)) failedAt = failure.paymentFailedAt
    return {
      subscription: {
        paymentFailed: true,
        paymentFailedAt: failedAt,
        // Hosted invoice page the customer can use to retry payment.
        hostedInvoiceUrl: invoice.hosted_invoice_url || null,
        // Which invoice the failure belongs to, so a later invoice.paid only clears
        // the failure it actually settles (clearPaymentFailure). Unlike
        // paymentFailedAt this follows the NEWEST failing invoice.
        failedInvoiceId: invoice.id || null,
        // When Stripe created the failure event, so a healthy
        // customer.subscription.updated created before it cannot clear the
        // failure (writeSubscriptionForEvent).
        ...(Number.isFinite(eventCreated) ? { paymentFailedEventCreated: eventCreated } : {}),
        updatedAt: Date.now(),
      },
    }
  }

  // Only a Firestore handle without runTransaction (an older test double) falls
  // back to a plain re-read, which narrows the window but does not close it.
  if (typeof database.runTransaction !== 'function') {
    const write = planWrite((await ref.get()).data()?.subscription)
    if (!write) return skipped
    await ref.set(write, { merge: true })
    return 'flagged'
  }
  return database.runTransaction(async (tx) => {
    const write = planWrite((await tx.get(ref)).data()?.subscription)
    if (!write) return skipped
    tx.set(ref, write, { merge: true })
    return 'flagged'
  })
}

const TRANSIENT_STRIPE_ERRORS = new Set([
  'StripeConnectionError', 'StripeRateLimitError', 'StripeAPIError',
  'StripeAuthenticationError', 'StripePermissionError',
])

// A read that may succeed on a retry: Stripe's own transient error types, a 5xx,
// a 401 or 403 (a rotated or under-scoped key, which is fixed outside the
// request and then succeeds), or a failure with no status and no Stripe verdict
// at all (the network). Any other 4xx, such as a 404, will answer the same way.
function isTransientStripeError(err) {
  if (TRANSIENT_STRIPE_ERRORS.has(err?.type)) return true
  const status = err?.statusCode ?? err?.raw?.statusCode
  if (Number.isFinite(status)) return status >= 500 || status === 401 || status === 403
  return !err?.type && !err?.code
}

// The subscription an invoice belongs to: an id, or the id and status when it
// was expanded. Basil moved it to parent.subscription_details (see
// subscriptionForPaymentIntent); any other parent type has none.
function invoiceSubscription(invoice) {
  const parent = invoice?.parent
  const ref = parent?.type === 'subscription_details' ? parent?.subscription_details?.subscription : undefined
  if (!ref) return { id: null, status: null }
  return typeof ref === 'string' ? { id: ref, status: null } : { id: ref.id || null, status: ref.status || null }
}

// Whether a failed invoice that is not paid or void is dead anyway: it belongs
// to a cancelled subscription and the paid invoice to a different one.
function failedInvoiceIsAbandoned(failed, paid) {
  const failedSub = invoiceSubscription(failed)
  const paidSub = invoiceSubscription(paid)
  return Boolean(failedSub.id && paidSub.id && failedSub.id !== paidSub.id && failedSub.status === 'canceled')
}

const storedFailedInvoiceId = (sub) =>
  (typeof sub?.failedInvoiceId === 'string' && sub.failedInvoiceId ? sub.failedInvoiceId : null)

// The failure on record is still the one the decision was made about.
const sameFailureOnRecord = (sub, basis) =>
  sub?.paymentFailed === true
  && storedFailedInvoiceId(sub) === basis.failedInvoiceId
  && (sub.paymentFailedAt ?? null) === basis.paymentFailedAt

/**
 * Clear the payment-failure flag when an invoice is paid, but only if that
 * payment settles the failure on record. invoice.paid can arrive late: a paid
 * event for an older invoice delivered after a newer invoice failed must not
 * wipe the newer failure: the banner and the grace anchor are lost, and a
 * past-due subscription with no paymentFailedAt gets no grace period, so the
 * customer reads as Free with nothing on screen saying why.
 *
 * Returns 'no_account', 'nothing_to_clear', 'cleared' or 'kept_newer_failure'.
 *
 * · Paid invoice is the one that failed: clear.
 * · A different failed invoice is on record: ask Stripe about it (one retrieve,
 *   outside the write) and clear only if it is paid or void, or if it belongs to
 *   a subscription that has since been cancelled while the paid invoice belongs
 *   to another one (the customer resubscribed). A transient Stripe error (or a
 *   401/403 from a bad key) THROWS, so the delivery fails, the claim is released
 *   (processStripeEvent) and Stripe retries it. A permanent one (an id Stripe
 *   will never find, any other 4xx) keeps the failure and returns, because
 *   retrying cannot change the answer.
 * · Legacy record (a failure stored before failedInvoiceId existed): clear unless
 *   the invoice was paid before the failure began. No paid_at: clear, as before.
 *
 * The decision is made on a read taken before the Stripe call, so the write
 * re-reads the failure inside a transaction and only clears the one the decision
 * was about. A failure flagged in the meantime stays.
 */
export async function clearPaymentFailure(stripe, invoice, db = null) {
  const database = db || adminDb()
  const uid = await uidForCustomer(invoice.customer, database)
  if (!uid) return 'no_account'
  const ref = database.collection('users').doc(uid)

  const existing = (await ref.get()).data()?.subscription
  if (existing?.paymentFailed !== true) return 'nothing_to_clear'

  const failedInvoiceId = storedFailedInvoiceId(existing)
  const basis = { failedInvoiceId, paymentFailedAt: existing.paymentFailedAt ?? null }

  if (failedInvoiceId && failedInvoiceId !== invoice.id) {
    let failed
    try {
      failed = await stripe.invoices.retrieve(failedInvoiceId, { expand: ['parent.subscription_details.subscription'] })
    } catch (err) {
      if (isTransientStripeError(err)) throw err
      console.error('stripe-webhook: invoice.paid left the payment failure in place — the failed invoice cannot be read and retrying will not help', {
        uid, paidInvoiceId: invoice.id, failedInvoiceId, error: err?.message, type: err?.type ?? null, code: err?.code ?? null,
      })
      return 'kept_newer_failure'
    }
    const settled = failed?.status === 'paid' || failed?.status === 'void'
    if (!settled && !failedInvoiceIsAbandoned(failed, invoice)) {
      console.warn('stripe-webhook: invoice.paid left the payment failure in place — a different invoice is still unpaid', {
        uid, paidInvoiceId: invoice.id, failedInvoiceId, failedInvoiceStatus: failed?.status ?? null,
      })
      return 'kept_newer_failure'
    }
  } else if (!failedInvoiceId) {
    const paidAt = invoice.status_transitions?.paid_at
    if (Number.isFinite(paidAt) && Number.isFinite(existing.paymentFailedAt) && paidAt * 1000 < existing.paymentFailedAt) {
      console.warn('stripe-webhook: invoice.paid left the payment failure in place — it was paid before the failure began', {
        uid, paidInvoiceId: invoice.id, paidAt: paidAt * 1000, paymentFailedAt: existing.paymentFailedAt,
      })
      return 'kept_newer_failure'
    }
  }

  const cleared = {
    // Clear the grace anchor and the retry link too, or a customer who
    // has paid keeps being shown a "fix your card" banner pointing at a
    // settled invoice.
    subscription: {
      paymentFailed: false, paymentFailedAt: null, hostedInvoiceUrl: null, failedInvoiceId: null,
      paymentFailedEventCreated: null,
      updatedAt: Date.now(),
    },
  }
  const keptNewer = (current) => {
    console.warn('stripe-webhook: invoice.paid left the payment failure in place — a newer failure was recorded while it was being handled', {
      uid, paidInvoiceId: invoice.id, decidedOn: basis.failedInvoiceId, nowOnRecord: storedFailedInvoiceId(current),
    })
    return 'kept_newer_failure'
  }

  // A failure may be flagged between the read above and this write (the Stripe
  // lookup sits between them), so the write checks the record is still the
  // failure the decision was about. Only a Firestore handle without
  // runTransaction (an older test double) falls back to a plain re-read, which
  // narrows the window but does not close it.
  if (typeof database.runTransaction !== 'function') {
    const current = (await ref.get()).data()?.subscription
    if (current?.paymentFailed !== true) return 'nothing_to_clear'
    if (!sameFailureOnRecord(current, basis)) return keptNewer(current)
    await ref.set(cleared, { merge: true })
    return 'cleared'
  }
  return database.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data()?.subscription
    if (current?.paymentFailed !== true) return 'nothing_to_clear'
    if (!sameFailureOnRecord(current, basis)) return keptNewer(current)
    tx.set(ref, cleared, { merge: true })
    return 'cleared'
  })
}

async function flagTrialEnding(subscription) {
  const uid = subscription.metadata?.firebaseUid || await uidForCustomer(subscription.customer)
  if (!uid) return
  await adminDb().collection('users').doc(uid).set({
    subscription: {
      trialEndsAt: subscription.trial_end ? subscription.trial_end * 1000 : null,
      trialEndingSoon: true,
      updatedAt: Date.now(),
    },
  }, { merge: true })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!endpointSecret) {
    console.error('STRIPE_WEBHOOK_SECRET is not set — webhook events cannot be verified')
    return res.status(500).json({ error: 'Webhook not configured' })
  }

  let stripe
  try {
    stripe = getStripeServer()
  } catch (err) {
    console.error(err.message)
    return res.status(500).json({ error: 'Stripe not configured' })
  }

  const buf = await buffer(req)
  const sig = req.headers['stripe-signature']

  let event
  try {
    event = stripe.webhooks.constructEvent(buf, sig, endpointSecret)
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message)
    return res.status(400).json({ error: 'Invalid signature' })
  }

  let outcome
  try {
    outcome = await processStripeEvent(event, { db: adminDb(), stripe })
  } catch (err) {
    // A non-2xx makes Stripe retry, and the released claim lets the retry run.
    console.error('stripe-webhook: event handling failed — Stripe will retry', {
      eventId: event.id, type: event.type, error: err?.message,
    })
    return res.status(500).json({ error: 'Event handling failed' })
  }
  if (outcome === 'in_progress') {
    return res.status(409).json({ error: 'Event is already being handled' })
  }
  return res.status(200).json({ received: true, ...(outcome === 'duplicate' ? { duplicate: true } : {}) })
}

/**
 * Handle a verified event at most once: claim its id, dispatch it, then mark it
 * done. Returns 'processed', 'duplicate' (already handled) or 'in_progress'
 * (another delivery holds the claim). A dispatch that throws releases the claim
 * and rethrows. `dispatch` is injectable for tests/unit/stripe-webhook-delivery.test.js.
 */
export async function processStripeEvent(event, { db, stripe, dispatch = dispatchStripeEvent, now = Date.now() }) {
  const claim = await claimStripeEvent(db, event, now)
  if (claim !== 'claimed') return claim

  try {
    await dispatch(stripe, event, { db })
  } catch (err) {
    try {
      await releaseStripeEvent(db, event.id)
    } catch (releaseErr) {
      console.error('stripe-webhook: could not release a failed event — its retry waits for the claim to lapse', {
        eventId: event.id, error: releaseErr?.message,
      })
    }
    throw err
  }

  try {
    await completeStripeEvent(db, event.id)
  } catch (err) {
    // The event WAS handled. Failing the delivery here would make Stripe send
    // it again, so the record is left to lapse and the response stays a 200.
    console.error('stripe-webhook: event handled but not recorded as done', {
      eventId: event.id, type: event.type, error: err?.message,
    })
  }
  return 'processed'
}

// The trial-start email for a new subscription. Once per subscription, off unless
// LEGAL_EMAILS_ENABLED is set. Only a busy or down mail provider (5xx, 429: the
// sender answers 'retry') fails the delivery so Stripe sends it again. Any other
// fault (a lookup, building the email) is logged and the delivery still answers
// 200: a permanent fault must never keep this event failing until Stripe disables
// the endpoint and every access grant stops with it. Exported for tests.
export async function sendTrialStartStep(stripe, subscription, { db = null, lookupUid = uidForCustomer, send = sendTrialStartEmail } = {}) {
  let outcome
  try {
    const uid = subscription.metadata?.firebaseUid || await lookupUid(subscription.customer, db)
    if (!uid) return 'skipped_no_uid'
    outcome = await send(subscription, uid, { db: db || adminDb, stripe })
  } catch (err) {
    console.error(`legal-email-failed ${JSON.stringify({ kind: 'trial-start', subscriptionId: subscription?.id, status: 'error' })}`, err?.message)
    return 'failed'
  }
  if (outcome === 'retry') throw new Error('trial start email: mail provider unavailable, retry')
  return outcome
}

// `db` is the handler's database, passed through by processStripeEvent so the
// invoice handlers (and their tests) use the same one the claim was written to.
// Every other case still opens its own, as before.
async function dispatchStripeEvent(stripe, event, { db = null } = {}) {
  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      await upsertSubscription(stripe, event.data.object, event.created)
      if (event.type === 'customer.subscription.created' && legalEmailsEnabled()) {
        await sendTrialStartStep(stripe, event.data.object, { db })
      }
      break
    }
    case 'customer.subscription.deleted': {
      await upsertSubscription(stripe, event.data.object, event.created)
      await finishStrandedWithdrawal(stripe, event.data.object)
      break
    }
    case 'checkout.session.completed': {
      const session = event.data.object
      if (session.subscription) {
        const sub = await stripe.subscriptions.retrieve(session.subscription)
        await upsertSubscription(stripe, sub, event.created)
      } else {
        await grantLifetimeEntitlement(stripe, session)
      }
      break
    }
    case 'checkout.session.async_payment_succeeded': {
      await grantLifetimeEntitlement(stripe, event.data.object)
      break
    }
    case 'charge.refunded': {
      const charge = event.data.object
      // Partial refunds keep access — only a full refund removes it.
      if (charge && charge.amount_refunded >= charge.amount) {
        const args = {
          paymentIntentId: paymentIntentIdOf(charge),
          customerId: charge.customer || null,
          chargeId: charge.id || null,
          reason: 'full_refund',
        }
        // A one-off or lifetime purchase has no period to run to, so a full refund
        // revokes it at once (revokeByPaymentIntent). A subscription charge keeps
        // Pro to the period end (keepProUntilPeriodEnd, via revokeSubscriptionAccess).
        // Both, not either. A charge belongs to exactly one of the two — a
        // one-off purchase or a subscription invoice — and each call is a no-op
        // for the other, so running both removes the need to guess which kind of
        // charge this was before knowing what to revoke.
        await revokeByPaymentIntent(stripe, args)
        await revokeSubscriptionAccess(stripe, args)
      }
      break
    }
    // Stripe does NOT emit charge.refunded for a chargeback. Without these the
    // buyer keeps Pro after taking the money back.
    case 'charge.dispute.created':
    case 'charge.dispute.funds_withdrawn': {
      const dispute = event.data.object
      const args = {
        paymentIntentId: paymentIntentIdOf(dispute),
        chargeId: typeof dispute?.charge === 'string' ? dispute.charge : dispute?.charge?.id || null,
        disputeId: dispute?.id || null,
        reason: event.type === 'charge.dispute.created' ? 'dispute_created' : 'dispute_funds_withdrawn',
      }
      await revokeByPaymentIntent(stripe, args)
      await revokeSubscriptionAccess(stripe, args)
      break
    }
    case 'charge.dispute.closed': {
      const dispute = event.data.object
      if (dispute?.status === 'won') {
        await restoreAfterDisputeWon(stripe, dispute)
        await restoreSubscriptionAfterDisputeWon(stripe, dispute, paymentIntentIdOf(dispute))
      }
      break
    }
    case 'invoice.payment_failed': {
      await flagPaymentFailed(stripe, event.data.object, db, event.created)
      break
    }
    case 'invoice.paid': {
      // A successful (re)payment clears the failure it settles, and only that one.
      await clearPaymentFailure(stripe, event.data.object, db)
      break
    }
    case 'customer.subscription.trial_will_end': {
      const subscription = event.data.object
      await flagTrialEnding(subscription)
      const uid = subscription.metadata?.firebaseUid || await uidForCustomer(subscription.customer, db)
      // Stripe sends this event once per trial, so a temporary mail failure is
      // thrown: the event is released and Stripe delivers it again.
      if (uid && await sendTrialReminder(subscription, uid, { db: db || adminDb(), stripe }) === 'retry') {
        throw new Error('trial reminder: mail provider unavailable, retry')
      }
      break
    }
  }
}
