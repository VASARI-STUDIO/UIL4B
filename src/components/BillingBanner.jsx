import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useSubscription } from '../contexts/SubscriptionContext'
import { billingOpenError, useBackFromBilling, useHostedBillingNotice } from '../utils/hostedBillingNotice'

// The front end for billing state the Stripe webhook has always collected and
// nothing ever read. See src/utils/billingState.js for the rules; this file
// only decides how to SAY them.
//
// It is one slim row in the notice strip under the top bar (NoticeStack), at
// every width. The strip measures its own height and every page makes room for
// it, so the notice covers nothing and a one-screen tool shrinks to fit. With
// very large text, or on a very short phone, a fixed row would take too much of
// the screen, so the strip then joins the page and scrolls away with it
// (html[data-bill-inpage], global.css).
//
// Closing it keeps it closed on this device for a week, and following its link
// hides it for the visit. Four things bring it back sooner: a new event (the
// alert's own key), Pro or a trial being about to end (once), a failed payment
// turning into a paused plan, and a reversed payment's plan ending. Nothing
// about money is silenced for good.

const DISMISS_PREFIX = 'vs-billing-dismissed:'
const CLOSED_FOR_MS = 7 * 86_400_000

// What was closed: this event, at this point in it.
function closeKey(alert, ended) {
  if (!alert) return null
  const nearDays = alert.kind === 'trial-ending' ? 1 : 2
  const near = Number.isFinite(alert.daysLeft) && alert.daysLeft <= nearDays
  const stage = alert.kind === 'payment-lapsed' ? ':paused'
    : alert.kind === 'payment-reversed' && ended ? ':ended'
      : near ? ':near' : ''
  return alert.key + stage
}

const isFresh = (closedAt) => {
  const age = Date.now() - Number(closedAt)
  return age >= 0 && age < CLOSED_FOR_MS
}

// A close that has run out is removed, whoever is signed in, so the record goes
// too and not only its effect.
function sweepExpired() {
  try {
    for (const name of Object.keys(localStorage)) {
      if (name.startsWith(DISMISS_PREFIX) && !isFresh(localStorage.getItem(name))) localStorage.removeItem(name)
    }
  } catch { /* storage disabled: nothing was kept */ }
}

function readDismissed(key) {
  if (!key) return false
  try {
    if (sessionStorage.getItem(DISMISS_PREFIX + key) === '1') return true
    const closedAt = localStorage.getItem(DISMISS_PREFIX + key)
    return !!closedAt && isFresh(closedAt)
  } catch {
    return false   // private mode / storage disabled — show the banner
  }
}

function writeDismissed(key, lasting) {
  const at = Date.now()
  try {
    if (lasting) localStorage.setItem(DISMISS_PREFIX + key, String(at))
    else sessionStorage.setItem(DISMISS_PREFIX + key, '1')
  } catch {
    /* the banner still closes for this render; it just returns on reload */
  }
  return { key, lasting, at }
}

// A subscription in one of these is over for good.
const ENDED = ['canceled', 'incomplete_expired']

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
function contentFor(alert, cancelled, ended) {
  const { kind, daysLeft } = alert
  // A refund or chargeback. Deliberately does NOT say "update your card": the
  // money came back, which is a different situation from a card that declined,
  // and offering the wrong fix is how a billing notice sends someone to support.
  // It also does not accuse — a refund issued by us lands here too.
  if (kind === 'payment-reversed') {
    return {
      title: 'Pro is off because that payment was reversed',
      // While that plan is still open, buying again is not the way back: a person sorts it out.
      ...(ended ? {
        body: 'Your saved work is still here. That plan has ended, so choose a new one, or contact support if this is wrong.',
        short: 'Pro is off: that payment was reversed. Your saved work stays. If this is wrong, contact support.',
        cta: 'See plans',
      } : {
        body: 'You still have your projects, your saved work and the Free tools. Contact support and we’ll help you turn Pro back on.',
        short: 'Pro is off: that payment was reversed. Your saved work is still here.',
        cta: 'Contact support',
        shortCta: 'Get help',
        link: 'Plan and billing',
      }),
    }
  }
  if (kind === 'payment-failed') {
    return {
      title: 'Your last payment didn’t go through',
      body: daysLeft > 0
        ? `Pro stays on for ${daysLeft} more ${plural(daysLeft, 'day', 'days')} while you update your card.`
        : 'Pro pauses today unless your card is updated.',
      short: daysLeft > 0
        ? `Payment didn’t go through. Pro stays on for ${daysLeft} more ${plural(daysLeft, 'day', 'days')}.`
        : 'Payment didn’t go through. Pro pauses today.',
      cta: 'Update your card',
      shortCta: 'Update card',
    }
  }
  if (kind === 'payment-lapsed') {
    return {
      title: 'Pro is paused because your payment failed',
      body: 'Your projects and saved work are all still here. Update your card and pay what’s due to turn Pro back on.',
      short: 'Pro is paused: payment failed. Your saved work stays. Pay what’s due to turn Pro back on.',
      cta: 'Update your card',
      shortCta: 'Update card',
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
      short: cancelled ? `Your trial ends${on ? ` on ${on}` : ' soon'}. You won’t be charged.` : on
        ? `Pro billing starts on ${on}. Cancel before then and you won’t be charged.`
        : 'Your trial ends soon. Cancel before then and you won’t be charged.',
      cta: 'Manage billing',
      shortCta: 'Billing',
    }
  }
  // cancel-scheduled
  const on = formatDate(alert.endsAt)
  return {
    title: on ? `Pro ends on ${on}` : 'Pro is scheduled to end',
    body: 'Your saved projects stay. After that, new ones follow Free’s limit.',
    short: `${on ? `Pro ends on ${on}` : 'Pro is set to end'}. Your saved projects stay. After that, new ones follow Free’s limit.`,
    cta: 'Keep Pro',
  }
}

// The strip this row is drawn into. It is mounted for the life of the app.
function useStrip() {
  const [strip, setStrip] = useState(null)
  useLayoutEffect(() => { setStrip(document.querySelector('.notice-stack')) }, [])
  return strip
}

// The row's own letter, measured: text enlarged by the browser or the phone
// shows up in no media query. 18px tall at the usual size.
const LARGE_LETTER_PX = 26
// Too short to give a one-screen tool's room to the row.
const SHORT_PHONE = '(max-width: 767px) and (max-height: 599px)'

// Palette scrolls on every phone, so there the row can leave with the page on taller ones too.
const PHONE_ON_PALETTE = '(max-width: 767px) and (max-height: 699px)'

function useLargeText(ref, shown, palette) {
  useEffect(() => {
    const el = ref.current
    const root = document.documentElement
    if (!shown || !el || typeof ResizeObserver === 'undefined') return undefined
    const short = window.matchMedia(palette ? PHONE_ON_PALETTE : SHORT_PHONE)
    const read = () => {
      const large = el.offsetHeight >= LARGE_LETTER_PX
      root.toggleAttribute('data-bill-large', large)
      root.toggleAttribute('data-bill-inpage', large || short.matches)
    }
    const watch = new ResizeObserver(read)
    watch.observe(el)
    short.addEventListener('change', read)
    return () => {
      watch.disconnect()
      short.removeEventListener('change', read)
      root.removeAttribute('data-bill-large')
      root.removeAttribute('data-bill-inpage')
    }
  }, [ref, shown, palette])
}

// Tools that fill the screen measure their own room when the window resizes.
// The row arriving, growing or going changes that room too, so it says so, once
// the strip's new height has been laid out.
function useTellThePage(ref, shown) {
  useEffect(() => {
    const el = ref.current
    if (!shown || !el || typeof ResizeObserver === 'undefined') return undefined
    let frame = 0
    const tell = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => window.dispatchEvent(new Event('resize'))) })
    }
    const watch = new ResizeObserver(tell)
    watch.observe(el)
    return () => { watch.disconnect(); tell() }
  }, [ref, shown])
}

const CLOSE_MS = 200
// The id of the Plan and billing section in Settings.
const BILLING = { section: 'support' }

export default function BillingBanner() {
  const { billingAlert: alert, openPortal, subscription } = useSubscription()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const hostedKey = useHostedBillingNotice()
  const strip = useStrip()
  const letterRef = useRef(null)
  const rowRef = useRef(null)
  const [closing, setClosing] = useState(false)
  // Also held here, for a browser that keeps no storage.
  const [closed, setClosed] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(sweepExpired, [])
  useBackFromBilling(useCallback(() => setBusy(false), []))

  const ended = ENDED.includes(subscription?.status)
  const key = closeKey(alert, ended)
  const closedHere = closed?.key === key && (!closed.lasting || isFresh(closed.at))
  const shown = !!alert && !!strip
    // Only a scheduled end is ever handed to a page: payment and trial notices always show here.
    && !(alert.kind === 'cancel-scheduled' && hostedKey === alert.key)
    && !closedHere && !readDismissed(key)
  useLargeText(letterRef, shown, pathname === '/create/palette')
  useTellThePage(rowRef, shown)

  if (!shown) return null

  const { title, body, short, cta, shortCta = cta, link = 'Settings' } = contentFor(alert, Boolean(subscription?.cancelAtPeriodEnd), ended)
  const urgent = alert.severity === 'urgent'

  const dismiss = (lasting) => {
    setClosed(writeDismissed(key, lasting))
  }

  // The row folds shut, so the page moves up once instead of jumping, and focus
  // goes to the page rather than to the document.
  const close = () => {
    setClosing(true)
    setTimeout(() => { setClosing(false); dismiss(true) }, CLOSE_MS)
    const main = document.getElementById('main')
    if (!main) return
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1')
    main.focus({ preventScroll: true })
  }

  // The retry link Stripe gave us is always the shortest path — it opens the
  // exact unpaid invoice with a card form on it. The portal is the fallback for
  // every other kind of alert, and for a failure whose invoice URL never
  // arrived.
  const openBilling = async () => {
    // A reversed payment has nothing to fix in the portal: the money is back.
    // If that plan has ended, a new one is the way back; while it is still open
    // a person has to sort it out, so the button goes to support.
    if (alert.kind === 'payment-reversed') {
      if (ended) navigate('/plans')
      else navigate('/feedback?type=help')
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

  // The short line's first statement carries the colour; the rest reads as plain text.
  const lead = short.search(/[.:] /) + 1

  return createPortal(
    <div className={`bill-banner${urgent ? ' bill-banner--urgent' : ''}${closing ? ' is-closing' : ''}`} inert={closing || undefined}>
      <div className="bill-banner-row" ref={rowRef}>
        <span className="bill-banner-letter" ref={letterRef} aria-hidden="true">A</span>
        <div className="bill-banner-line">
          <div className="bill-banner-body">
            <div role="status">
              <p className="bill-banner-full"><strong className="bill-banner-title">{title}</strong> <span className="bill-banner-text">{body}</span></p>
              <p className="bill-banner-short"><span className="bill-banner-lead">{short.slice(0, lead)}</span>{short.slice(lead)} <Link to="/settings" state={BILLING} className="bill-banner-inline" onClick={() => dismiss(false)}>{link}</Link></p>
            </div>
          </div>
          <Link to="/settings" state={BILLING} className="bill-banner-link" onClick={() => dismiss(false)}>{link}</Link>
          <button type="button" className="bill-banner-cta" onClick={openBilling} disabled={busy}>
            {busy ? 'Opening…' : <><span className="bill-banner-full">{cta}</span><span className="bill-banner-short">{shortCta}</span></>}
          </button>
          <button type="button" className="bill-banner-x" onClick={close} aria-label="Dismiss this notice">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        {error && <p className="bill-banner-err" role="alert">{error}</p>}
      </div>
    </div>,
    strip,
  )
}
