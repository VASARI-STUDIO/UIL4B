// Two emails that carry the 14-day withdrawal right: one when a free trial
// starts (the renewal terms and the withdrawal right, on a durable medium) and
// one when a withdrawal has been processed.
//
// Files in /api/_lib are underscore-prefixed and NOT deployed as routes, so this
// adds nothing to the 12-function budget.
//
// ── HOW SENDING IS GUARDED ───────────────────────────────────────────────────
//
// Same path as the trial reminder: Resend, through RESEND_API_KEY and mailFrom().
// On top of that these two are OFF unless LEGAL_EMAILS_ENABLED is set to "1" in
// the environment, so deploying this code sends nothing until the owner turns
// it on. Each email is claimed once per subscription inside a transaction, the
// claim is released if the provider refuses, and nothing here ever throws: a
// mail problem must not fail the Stripe webhook that triggered it. The only
// outcome the webhook acts on is 'retry'.
//
// The builders are pure. The senders take their collaborators (database, fetch,
// env, Stripe) so tests run with stubs and never reach a provider.

import { cleanKey } from './env.js'
import { mailFrom, REPLY_TO } from './mail.js'
import { CANCEL_URL, dateParts, money, escapeHtml, recipientFor } from './trialReminder.js'
import { adminAuth } from './firebase-admin.js'

export const TERMS_URL = 'https://uil4b.com/terms'
const OUTBOUND_TIMEOUT_MS = 5000
const DAY_SECONDS = 86400
const WITHDRAWAL_DAYS = 14
const INTERVAL_WORD = { year: 'a year', month: 'a month', week: 'a week', day: 'a day' }
const DEFAULT_LOCALE = 'en-CA'
const DEFAULT_TIME_ZONE = 'Australia/Sydney'

/** True only when the owner has switched the two emails on. Off by default. */
export function legalEmailsEnabled(env = process.env) {
  return cleanKey(env.LEGAL_EMAILS_ENABLED) === '1'
}

const longDate = (seconds, timeZone) => {
  const d = dateParts(seconds, timeZone)
  return `${d.weekday} ${d.day} ${d.month} ${d.year}`
}

const wrap = (paragraphs, linkUrls = []) => {
  const p = 'margin:0 0 16px;font-size:16px;line-height:1.5;color:#1f2328;'
  const body = paragraphs.map((line) => {
    let html = escapeHtml(line)
    for (const url of linkUrls) {
      const safe = escapeHtml(url)
      html = html.split(safe).join(`<a href="${safe}" style="color:#1f2328;">${safe}</a>`)
    }
    return `<p style="${p}">${html}</p>`
  })
  return [
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;">',
    ...body,
    '</div>',
  ].join('\n')
}

/**
 * The email for the day a free trial starts. `trialEnd` is Stripe's `trial_end`
 * (seconds): the day of the first charge, and the day the 14-day withdrawal
 * window starts. `trialDays` and `amount` are left out of the copy when unknown,
 * never guessed.
 */
export function buildTrialStartEmail({ trialEnd, trialDays, amount, currency, interval, locale = DEFAULT_LOCALE, timeZone = DEFAULT_TIME_ZONE }) {
  const firstCharge = longDate(trialEnd, timeZone)
  // The last day is the UTC day the 14 x 24 h instant falls on, and the server keeps
  // the window open to the end of that UTC day (withdrawalWindowClosesAtMs), so the
  // date is the same for every customer and never later than what is enforced.
  const windowEnd = longDate(trialEnd + WITHDRAWAL_DAYS * DAY_SECONDS, 'UTC')
  const price = money(amount, currency, locale)
  const per = INTERVAL_WORD[interval]
  const days = Number.isInteger(trialDays) && trialDays > 0 ? trialDays : null

  const subject = 'Your UI L4B free trial has started'
  const lines = [
    'Hi,',
    days ? `Your ${days}-day free trial of UI L4B Pro has started.` : 'Your free trial of UI L4B Pro has started.',
    price && per
      ? `Your first charge is ${price} on ${firstCharge}. After that, Pro renews at ${price} ${per} until you cancel.`
      : `Your first charge is on ${firstCharge}. After that, Pro renews until you cancel.`,
    'To cancel, open your settings. If you cancel before the trial ends, nothing is charged:',
    CANCEL_URL,
    `If you are a consumer in the EU or the UK, you can withdraw from your subscription within ${WITHDRAWAL_DAYS} days of your first charge, without giving a reason. That is until the end of ${windowEnd} (UTC). To withdraw, email ${REPLY_TO} from your account email address and say you are withdrawing.`,
    `The full terms are in section 6A of our Terms: ${TERMS_URL}`,
    'Questions? Reply to this email.',
    'UI L4B',
  ]
  return { subject, text: lines.join('\n\n'), html: wrap(lines, [CANCEL_URL, TERMS_URL]) }
}

/**
 * The email for a processed withdrawal. `refunded` is the amount refunded in
 * the currency's smallest unit; without one the amount is left out.
 */
export function buildWithdrawalConfirmedEmail({ refunded, currency, locale = DEFAULT_LOCALE }) {
  const amount = money(refunded, currency, locale)
  const subject = 'Your UI L4B withdrawal is confirmed'
  const lines = [
    'Hi,',
    'We have received your withdrawal from UI L4B Pro, and your subscription is cancelled. Nothing more will be charged.',
    amount
      ? `We have refunded ${amount} to the payment method you used. Your bank may take a few days to show it.`
      : 'We have refunded your payment to the payment method you used. Your bank may take a few days to show it.',
    'You keep everything you made. Your account stays open on the free plan.',
    `If this was not you, or something looks wrong, reply to this email or write to ${REPLY_TO}.`,
    'UI L4B',
  ]
  return { subject, text: lines.join('\n\n'), html: wrap(lines) }
}

const defaultAuthEmail = async (uid) => (await adminAuth().getUser(uid))?.email || ''

// Claim an email for this subscription inside a transaction. True when this call
// took it; false when it was already sent (or claimed).
async function claim(db, uid, field, subscriptionId) {
  const ref = db.collection('users').doc(uid)
  return db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data?.()?.subscription?.[field]
    if (current === subscriptionId) return false
    tx.set(ref, { subscription: { [field]: subscriptionId } }, { merge: true })
    return true
  })
}

async function release(db, uid, field, subscriptionId) {
  const ref = db.collection('users').doc(uid)
  await db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data?.()?.subscription?.[field]
    if (current === subscriptionId) tx.set(ref, { subscription: { [field]: null } }, { merge: true })
  })
}

// The shared send. `build` runs after the claim so a failure to build releases it.
async function sendOnce({ name, field, subscription, uid, build, db: dbOrGetter, stripe, doFetch, env, authEmail }) {
  let claimed = false
  let db = null
  const subscriptionId = subscription?.id
  try {
    if (!legalEmailsEnabled(env)) return 'skipped_disabled'
    // The webhook passes the database as a getter so nothing opens one while sending is off.
    db = typeof dbOrGetter === 'function' ? dbOrGetter() : dbOrGetter
    if (!uid || !subscriptionId) return 'skipped_no_subscription'

    const resendKey = cleanKey(env.RESEND_API_KEY)
    if (!resendKey) {
      console.warn(`${name}: RESEND_API_KEY is not set, no email sent`)
      return 'skipped_no_key'
    }

    const to = await recipientFor({ subscription, uid, db, stripe, authEmail })
    if (!to) return 'skipped_no_email'

    if (!(await claim(db, uid, field, subscriptionId))) return 'already_sent'
    claimed = true

    const { subject, html, text } = await build()
    const res = await doFetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(OUTBOUND_TIMEOUT_MS),
      body: JSON.stringify({ from: mailFrom(env), reply_to: REPLY_TO, to: [to], subject, html, text }),
    })
    if (!res.ok) {
      console.error(`${name}: email was refused by the provider`, res.status)
      await release(db, uid, field, subscriptionId)
      return res.status >= 500 || res.status === 429 ? 'retry' : 'failed'
    }
    return 'sent'
  } catch (err) {
    console.error(`${name}: could not send`, err?.message)
    if (claimed) {
      try { await release(db, uid, field, subscriptionId) } catch { /* the claim lapses with the next attempt */ }
      return 'retry'
    }
    return 'failed'
  }
}

/**
 * Email the customer once when their free trial starts. Resolves a short outcome
 * string and never rejects. Only a trialing subscription with a trial end counts.
 */
export async function sendTrialStartEmail(subscription, uid, {
  db, stripe, fetch: doFetch = globalThis.fetch, env = process.env, authEmail = defaultAuthEmail,
} = {}) {
  if (subscription?.status !== 'trialing' || !Number.isFinite(subscription?.trial_end)) return 'skipped_no_trial'
  const price = subscription.items?.data?.[0]?.price
  const started = subscription.trial_start || subscription.start_date
  const trialDays = Number.isFinite(started) ? Math.round((subscription.trial_end - started) / DAY_SECONDS) : null
  return sendOnce({
    name: 'trial-start-email', field: 'trialStartEmailSentFor', subscription, uid, db, stripe, doFetch, env, authEmail,
    build: async () => buildTrialStartEmail({
      trialEnd: subscription.trial_end,
      trialDays,
      amount: price?.unit_amount,
      currency: price?.currency,
      interval: price?.recurring?.interval,
    }),
  })
}

/**
 * Email the customer once when a withdrawal has been processed (the refund that
 * carries the withdrawal's stamp). The amount is read off the charge; if that
 * read fails the email goes without a figure rather than not at all.
 */
export async function sendWithdrawalConfirmedEmail(subscription, uid, chargeId, {
  db, stripe, fetch: doFetch = globalThis.fetch, env = process.env, authEmail = defaultAuthEmail,
} = {}) {
  return sendOnce({
    name: 'withdrawal-email', field: 'withdrawalEmailSentFor', subscription, uid, db, stripe, doFetch, env, authEmail,
    build: async () => {
      let refunded
      let currency
      try {
        const charge = chargeId ? await stripe.charges.retrieve(chargeId) : null
        refunded = charge?.amount_refunded
        currency = charge?.currency
      } catch { /* sent without a figure */ }
      return buildWithdrawalConfirmedEmail({ refunded, currency })
    },
  })
}
