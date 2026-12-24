import { useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { useSubscription } from '../contexts/SubscriptionContext'
import { billingOpenError, useHostedBillingNotice } from '../utils/hostedBillingNotice'

// The front end for billing state the Stripe webhook has always collected and
// nothing ever read. See src/utils/billingState.js for the rules; this file
// only decides how to SAY them.
//
// On a phone, or with very large text, it is a card in the page itself, under
// the top bar: it pushes the page down, scrolls away with it and covers nothing.
// For that it needs a place near the top of the document, so it is drawn into a
// slot straight after the notice strip, where Tab also reaches it first.
//
// On a wider screen it floats, bottom-LEFT deliberately: bottom-right already holds the toast
// (global.css .toast) and the feedback FAB (.global-feedback-btn), and a
// payment warning that lands underneath a "Copied!" toast is a payment warning
// nobody reads.
//
// Dismissal is sessionStorage, not localStorage, and keyed on the alert's own
// key. So: it stops nagging within a visit, it comes back next visit, and a
// NEW failure re-surfaces even if an older one was dismissed. Nothing about
// money gets permanently silenced by one click.

const DISMISS_PREFIX = 'vs-billing-dismissed:'

function readDismissed(key) {
  if (!key) return false
  try {
    return sessionStorage.getItem(DISMISS_PREFIX + key) === '1'
  } catch {
    return false   // private mode / storage disabled — show the banner
  }
}

function writeDismissed(key) {
  try {
    sessionStorage.setItem(DISMISS_PREFIX + key, '1')
  } catch {
    /* the banner still closes for this render; it just returns on reload */
  }
}

function formatDate(ms) {
  if (!Number.isFinite(ms)) return null
  try {
    return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })
  } catch {
    return null
  }
}

function plural(n, one, many) {
  return n === 1 ? one : many
}

// Copy per alert kind. Every string states what happened, what it costs, and
// what fixes it — in that order — because a billing notice that only says
// "there was a problem" sends the user to support instead of to their card.
function contentFor(alert, cancelled) {
  const { kind, daysLeft } = alert
  // A refund or chargeback. Deliberately does NOT say "update your card": the
  // money came back, which is a different situation from a card that declined,
  // and offering the wrong fix is how a billing notice sends someone to support.
  // It also does not accuse — a refund issued by us lands here too.
  if (kind === 'payment-reversed') {
    return {
      title: 'Pro is off — that payment was reversed',
      body: 'Your projects and saved work are all still here. Subscribing again switches Pro back on; if you think this is wrong, get in touch and we’ll sort it.',
      cta: 'See plans',
    }
  }
  if (kind === 'payment-failed') {
    return {
      title: 'Your last payment didn’t go through',
      body: daysLeft > 0
        ? `Pro stays on for ${daysLeft} more ${plural(daysLeft, 'day', 'days')} while you update your card.`
        : 'Pro pauses today unless your card is updated.',
      cta: 'Update payment method',
    }
  }
  if (kind === 'payment-lapsed') {
    return {
      title: 'Pro is paused — payment failed',
      body: 'Your projects and saved work are all still here. Updating your card switches Pro back on.',
      cta: 'Update payment method',
    }
  }
  if (kind === 'trial-ending') {
    const on = formatDate(alert.trialEndsAt)
    return {
      title: daysLeft === 0
        ? 'Your free trial ends today'
        : `Your free trial ends in ${daysLeft} ${plural(daysLeft, 'day', 'days')}`,
      // A cancelled trial is never charged, so it must not be told billing starts.
      body: cancelled ? 'You cancelled it, so you won’t be charged. Your saved projects stay.' : on
        ? `Pro billing starts on ${on}. Cancel any time before then and you won’t be charged.`
        : 'Cancel any time before it ends and you won’t be charged.',
      cta: 'Manage billing',
    }
  }
  // cancel-scheduled
  const on = formatDate(alert.endsAt)
  return {
    title: on ? `Pro ends on ${on}` : 'Pro is scheduled to end',
    body: 'Your saved projects stay. After that, new ones follow Free’s limit.',
    cta: 'Keep Pro',
  }
}

function useSlot() {
  const [slot, setSlot] = useState(null)
  useLayoutEffect(() => {
    const el = document.createElement('div')
    el.className = 'bill-slot'
    const strip = document.querySelector('.notice-stack')
    if (strip) strip.after(el)
    else document.body.prepend(el)
    setSlot(el)
    return () => el.remove()
  }, [])
  return slot
}

export default function BillingBanner() {
  const { billingAlert: alert, openPortal, subscription } = useSubscription()
  const navigate = useNavigate()
  const hostedKey = useHostedBillingNotice()
  const slot = useSlot()
  const [dismissedKey, setDismissedKey] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!alert || !slot) return null
  // Only a scheduled end is ever handed to a page: payment and trial notices always show here.
  if (alert.kind === 'cancel-scheduled' && hostedKey === alert.key) return null
  if (dismissedKey === alert.key || readDismissed(alert.key)) return null

  const { title, body, cta } = contentFor(alert, Boolean(subscription?.cancelAtPeriodEnd))
  const urgent = alert.severity === 'urgent'

  const dismiss = () => {
    writeDismissed(alert.key)
    setDismissedKey(alert.key)
  }

  // The retry link Stripe gave us is always the shortest path — it opens the
  // exact unpaid invoice with a card form on it. The portal is the fallback for
  // every other kind of alert, and for a failure whose invoice URL never
  // arrived.
  const openBilling = async () => {
    // A reversed payment has nothing to fix in the portal — the money is back
    // and the subscription may already be gone. The only real next step is to
    // subscribe again, so the CTA goes to the plans page rather than opening a
    // billing portal that would show the user nothing actionable.
    if (alert.kind === 'payment-reversed') {
      navigate('/plans')
      return
    }
    if (alert.hostedInvoiceUrl) {
      window.location.href = alert.hostedInvoiceUrl
      return
    }
    setBusy(true)
    setError('')
    try {
      await openPortal()
    } catch (err) {
      setBusy(false)
      setError(billingOpenError(err))
    }
  }

  return createPortal(
    <div
      className={`bill-banner${urgent ? ' bill-banner--urgent' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="bill-banner-body">
        <p className="bill-banner-title">{title}</p>
        <p className="bill-banner-text">{body}</p>
        {error && <p className="bill-banner-err" role="alert">{error}</p>}
        <div className="bill-banner-actions">
          <button type="button" className="bill-banner-cta" onClick={openBilling} disabled={busy}>
            {busy ? 'Opening…' : cta}
          </button>
          <Link to="/settings" className="bill-banner-link" onClick={dismiss}>Settings</Link>
        </div>
      </div>
      <button type="button" className="bill-banner-x" onClick={dismiss} aria-label="Dismiss this notice">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>,
    slot,
  )
}
