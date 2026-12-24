import { useState, useRef, useEffect, useLayoutEffect, useSyncExternalStore } from 'react'
import { DRAFT_KEYS, onDraftsDropped, readKept, writeKept } from '../utils/keptValues'
import { Link, useSearchParams } from 'react-router-dom'
import { useI18n } from '../contexts/I18nContext'
import { useAuth } from '../contexts/AuthContext'
import useOnline from '../hooks/useOnline'
import { saveFeedback } from '../utils/analytics'
import { CONTACT_EMAIL_MAX, isContactEmail } from '../utils/contactEmail'
import { requestIdFor, recoverFeedbackDraft, guardSupportUnload, pageFeedbackSend, SUPPORT_MESSAGE_MAX } from '../utils/supportRequest'
import { feedbackCopyKeys } from '../utils/feedbackCopy'
// The page's own sheet: every selector under .fb-page, on the V3 roles. It
// styles the whole page, so the account and tool-shell sheets this route used
// to pull in are not imported here any more.
import '../styles/pages/feedback.css'

// Delivery acknowledges submission immediately and preserves failed drafts for retry.

// Links from outside the app land here through /support (see legacyRoutes.js):
// `?from=support` marks an arrival that wants help rather than to suggest
// something, and `?reason=` or `?ref=` says why. Any reason or ref at all means
// the same, so a link can name one without also naming `from`. A failed-payment
// link may carry the marker in either parameter, spelt either way.
const PAYMENT_FAILED = new Set(['payment_failed', 'failed-payment'])
const PAYMENT_TITLE = 'Get help'
const PAYMENT_CARD_LINK = 'Update your card'
const PAYMENT_SUBTITLE = "Payment didn't go through? Tell us what happened and we'll sort it."
const PAYMENT_PLACEHOLDER = 'What happened when you tried to pay?'
const PAYMENT_SUBJECT = 'Payment failed'

// Each type carries a one-line description under its label, so the choice is
// made on what the type is for rather than on its name alone.
const TYPES = [
  { id: 'feature', labelKey: 'feedback.featureRequest', desc: "Something UI L4B should do that it doesn't yet." },
  { id: 'bug', labelKey: 'feedback.bugReport', desc: "Something that broke or didn't work as expected." },
  { id: 'general', labelKey: 'feedback.general', desc: 'Anything else you want us to know.' },
  { id: 'help', labelKey: 'feedback.helpRequest', desc: "You're stuck and need a person to reply." },
]

// The character count under the message appears from here to the cap.
const COUNT_FROM = 4500

// The receipt's heading: what went up, or, once a send has failed, that nothing
// did yet.
const RECEIPT_SENT = 'What you sent'
const RECEIPT_FAILED = 'Not sent yet'

// The subject a message goes up with when the person wrote none. It is for the
// inbox, so the receipt leaves it out.
const untitled = (type) => `[${type}] Submission`

// A small glyph in front of the error and offline lines, so neither rests on
// colour alone.
const NoteGlyph = ({ children }) => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
)
const AlertGlyph = () => <NoteGlyph><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></NoteGlyph>
const OfflineGlyph = () => (
  <NoteGlyph>
    <path d="m2 2 20 20" />
    <path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193" />
    <path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07" />
  </NoteGlyph>
)

// The 404's "Report a broken link" opens `?type=bug&page=<path>`, with
// `&referrer=<path>` when the browser named the page that linked there. Only
// same-site paths are taken: anything else is ignored, so a crafted link can
// not put an address of its own into the form.
const sitePath = (value) => (/^\/(?!\/)\S{0,199}$/.test(value || '') ? value : '')

// A message that lands is no longer a draft, even if the page was left meanwhile.
pageFeedbackSend.subscribe(() => {
  if (pageFeedbackSend.getSnapshot().status === 'sent') writeKept(DRAFT_KEYS.feedback, undefined, { session: true })
})

export default function Feedback({ toast }) {
  const { t } = useI18n()
  const online = useOnline()
  const [params] = useSearchParams()
  const reason = params.get('reason') || params.get('ref') || ''
  const typeParam = TYPES.some((x) => x.id === params.get('type')) ? params.get('type') : ''
  // A payment reason keeps priority over a broken-link report.
  const brokenPage = reason ? '' : sitePath(params.get('page'))
  const brokenFrom = brokenPage ? sitePath(params.get('referrer')) : ''
  const paymentFailed = PAYMENT_FAILED.has(params.get('reason')) || PAYMENT_FAILED.has(params.get('ref'))
  const delivery = useSyncExternalStore(pageFeedbackSend.subscribe, pageFeedbackSend.getSnapshot, pageFeedbackSend.getSnapshot)
  const sentHeadingRef = useRef(null)
  const retryRef = useRef(null)
  const visibleRef = useRef(false)
  // A landed message is not kept for the next visit: drop it on arriving (it may
  // have landed while the page was away) and on leaving.
  useLayoutEffect(() => {
    visibleRef.current = true
    pageFeedbackSend.settle()
    return () => { pageFeedbackSend.settle() }
  }, [])
  // A draft kept from a failed send comes back as it was; otherwise the form
  // starts from the link: read once, for the first render, since the form is the
  // user's after that.
  // Failing that, what was being typed comes back after a reload or Back. A
  // link that seeds its own message, or names another type, wins over a draft
  // started somewhere else.
  const [saved] = useState(() => {
    const kept = readKept(DRAFT_KEYS.feedback, { session: true })
    const seeded = !!brokenPage || paymentFailed
    if (!TYPES.some(x => x.id === kept?.type)) return null
    // Typed on this very link: it stays, even if another type was chosen since.
    if (kept.from === window.location.search) return kept
    return !seeded && (!typeParam || kept.type === typeParam) ? kept : null
  })
  const restored = delivery.status === 'sent' || delivery.status === 'sending' ? delivery.draft : delivery.draft ?? saved
  const seedMessage = brokenPage
    ? `The link to ${brokenPage}${brokenFrom ? ` on ${brokenFrom}` : ''} doesn't work.`
    : ''
  const seedSubject = paymentFailed ? PAYMENT_SUBJECT : brokenPage ? `Broken link: ${brokenPage}` : ''
  const [type, setType] = useState(
    () => restored?.type ?? (params.get('from') === 'support' || reason ? 'help' : typeParam || 'feature'),
  )
  // A help request asks a person to answer, so it needs somewhere to send it.
  const replyNeeded = paymentFailed || type === 'help'
  const [message, setMessage] = useState(() => restored?.message ?? seedMessage)
  const [subject, setSubject] = useState(() => restored?.subject ?? seedSubject)
  const [contact, setContact] = useState(() => restored?.contact ?? '')
  const [contactError, setContactError] = useState('')
  const submitted = delivery.status === 'sending' || delivery.status === 'sent'
  // The address carried by the submitted message.
  const [sentTo, setSentTo] = useState(() => delivery.body?.email || '')
  const busy = delivery.status === 'sending'
  const [error, setError] = useState('')
  const nearCap = message.length >= COUNT_FROM
  const atCap = message.length >= SUPPORT_MESSAGE_MAX
  const sendError = delivery.status === 'failed' ? t(delivery.result.status === 429 ? 'feedback.rateLimit' : 'feedback.submitError') : ''
  const messageRef = useRef(null)
  const contactRef = useRef(null)
  const typeRefs = useRef({})
  // Send bookkeeping, in refs so a second submit in the same task sees it:
  //   sendingRef  an attempt is in flight
  //   attemptRef  the request id in use and the exact content it was made for
  const sendingRef = useRef(delivery.status === 'sending')
  const attemptRef = useRef(delivery.status === 'sent' ? null : delivery.draft?.attempt || null)
  const bodyRef = useRef(delivery.body)
  // Moves when the account changes under a mounted page (see App.jsx).
  const accountEpochRef = useRef(pageFeedbackSend.epoch())
  useEffect(() => {
    return () => { visibleRef.current = false }
  }, [])
  useEffect(() => guardSupportUnload(busy || !!sendError), [busy, sendError])
  // Only what the person changed is stored, and only for this tab.
  useEffect(() => {
    if (delivery.status === 'sent') return
    const typed = (message !== seedMessage || subject !== seedSubject || contact !== '') && !!(message || subject || contact)
    // Arriving from a link that seeds its own message leaves an earlier draft alone.
    if (!typed && (seedMessage || seedSubject || typeParam) && readKept(DRAFT_KEYS.feedback, { session: true })?.from !== window.location.search) return
    writeKept(DRAFT_KEYS.feedback, typed ? { type, subject, message, contact, from: window.location.search } : undefined, { session: true })
  }, [type, subject, message, contact, seedMessage, seedSubject, typeParam, delivery.status])
  useEffect(() => onDraftsDropped(() => {
    setType('feature')
    setSubject('')
    setMessage('')
    setContact('')
  }), [])
  useEffect(() => pageFeedbackSend.subscribe(() => {
    const current = pageFeedbackSend.getSnapshot()
    const draft = current.draft
    bodyRef.current = current.body
    sendingRef.current = current.status === 'sending'
    attemptRef.current = current.status === 'sent' ? null : draft?.attempt || null
    if (accountEpochRef.current !== pageFeedbackSend.epoch()) {
      // A different account owns the page now: nothing typed or sent before carries over.
      accountEpochRef.current = pageFeedbackSend.epoch()
      setType('feature')
      setSubject('')
      setMessage('')
      setContact('')
      setSentTo('')
      setError('')
      setContactError('')
      return
    }
    if (draft && current.status !== 'sent') {
      setType(draft.type)
      setContact(draft.contact)
      setSubject(draft.subject)
      setMessage(draft.message)
    } else if (current.status === 'sent') {
      setSubject('')
      setMessage('')
      setContact('')
    }
    if (current.body) setSentTo(current.body.email)
  }), [])
  useEffect(() => {
    if (!visibleRef.current) return
    if (delivery.status === 'failed') retryRef.current?.focus()
    else if (delivery.status === 'sending' || delivery.status === 'sent') sentHeadingRef.current?.focus()
  }, [delivery.status])

  const { user } = useAuth()

  // Signed in, the account's address goes up and always has. Signed out, the
  // field below is the only way one can.
  const accountEmail = user?.email || ''

  // Arrow-key navigation across the type choices, as a radiogroup requires:
  // one tab stop for the group, arrows to move within it.
  const onTypeKeyDown = (e) => {
    const i = TYPES.findIndex(x => x.id === type)
    let next = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % TYPES.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + TYPES.length) % TYPES.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = TYPES.length - 1
    if (next === null) return
    e.preventDefault()
    const id = TYPES[next].id
    setType(id)
    typeRefs.current[id]?.focus()
  }

  const send = (body, retry = true) => {
    const draft = { type, subject, message, contact, attempt: attemptRef.current }
    return pageFeedbackSend.send(body, draft, {
      retry,
      visible: () => visibleRef.current,
      notify: (status, onAction) => toast(
        t(status === 429 ? 'feedback.rateLimit' : 'feedback.submitError'), 'error',
        { action: { label: t('feedback.tryAgain'), onAction } },
      ),
    })
  }

  const submit = (e) => {
    e.preventDefault()
    // A ref, not `busy`: two submit events in the same task both see the state
    // from before the first one re-rendered.
    if (sendingRef.current) return

    if (!message.trim()) {
      // Inline, attached to the field, AND focus moved to it — so the reason is
      // discoverable rather than announced once and lost.
      setError(t('feedback.enterFeedback') || 'Please enter your feedback.')
      messageRef.current?.focus()
      return
    }

    // Checked HERE rather than left to the server, because the server's 400 for
    // a bad address arrives through the same branch as a dropped connection and
    // would be reported as one. Same shape, same cap — see utils/contactEmail.js
    // and the unit test that holds the two together.
    if (!accountEmail && !isContactEmail(contact)) {
      setContactError(replyNeeded
        ? 'That email address does not look right. Correct it so we can reply.'
        : 'That email address does not look right. Correct it, or clear the field to send without one.')
      contactRef.current?.focus()
      return
    }
    // A payment problem or a help request can only be sorted out with an
    // answer, so there the address is not optional for someone signed out.
    if (replyNeeded && !accountEmail && !contact.trim()) {
      setContactError(paymentFailed
        ? 'Add your email so we can reply about your payment.'
        : 'Add your email so we can reply to your request.')
      contactRef.current?.focus()
      return
    }

    setError('')
    setContactError('')

    const email = accountEmail || contact.trim()
    const payload = {
      type,
      subject: subject.trim() || untitled(type),
      message: message.trim(),
      email,
      source: 'feedback-form',
    }

    // One id per message content: a retry of the same content reuses it (the
    // server stores it once), an edit gets a new one.
    const requestId = requestIdFor(attemptRef, payload)

    // Saved locally first, so a failed request still leaves a record the user's
    // own data export can return to them. Keyed by the request id, so resending
    // the same message updates this record rather than adding another.
    saveFeedback({ ...payload, id: requestId })

    bodyRef.current = { ...payload, requestId }
    void send(bodyRef.current)
  }

  // Heading, intro and placeholder follow the chosen type, so switching types
  // in the form changes them both ways. A payment link keeps its own copy.
  const copy = feedbackCopyKeys(type)

  // Once a message has gone up (or failed to), the left column shows what was
  // sent instead of the type list: the held payload, so it is the person's own
  // words, not a re-reading of the form.
  const receipt = (submitted || sendError) ? delivery.body : null
  const receiptType = receipt ? TYPES.find((x) => x.id === receipt.type) : null
  const panelState = sendError ? 'failed' : submitted ? 'sent' : 'form'

  return (
    <div className="fb-page">
      <div className="fb-top">
        <h1>{paymentFailed ? PAYMENT_TITLE : t(copy.title)}</h1>
        <p className="fb-lead">{paymentFailed ? PAYMENT_SUBTITLE : t(copy.subtitle)}</p>
        {/* Billing lives in Settings, which needs an account, so only a
            signed-in visitor is sent there. */}
        {paymentFailed && accountEmail && (
          <p className="fb-fix">
            {/* The Subscription section holds billing; without the state
                Settings opens on whichever section was used last. */}
            <Link className="ui-pill ui-pill-out fb-out" to="/settings" state={{ section: 'support' }}>{PAYMENT_CARD_LINK}</Link>
          </p>
        )}
      </div>

      <div className="fb-cols">
        <div className="fb-left">
          {receipt ? (
            <div className="fb-receipt" role="group" aria-labelledby="fb-rc-label">
              <p className="fb-rc-l fb-ln" id="fb-rc-label">{sendError ? RECEIPT_FAILED : RECEIPT_SENT}</p>
              <p className="fb-rc-t fb-ln">{receiptType ? t(receiptType.labelKey) : receipt.type}</p>
              {receipt.subject !== untitled(receipt.type) && <p className="fb-rc-s fb-ln">{receipt.subject}</p>}
              {/* A failed send shows the message in the panel beside it, where
                  it can be retried or edited. */}
              {!sendError && <p className="fb-rc-m fb-ln">{receipt.message}</p>}
            </div>
          ) : (
            <div>
              <span className="fb-label" id="fb-type-label">{t('common.type')}</span>
              <div
                className="fb-radios"
                role="radiogroup"
                aria-labelledby="fb-type-label"
                onKeyDown={onTypeKeyDown}
              >
                {TYPES.map(({ id, labelKey, desc }) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={type === id}
                    // The name is the label alone; the description is read as
                    // the radio's description.
                    aria-labelledby={`fb-ty-${id}-l`}
                    aria-describedby={`fb-ty-${id}-d`}
                    // Roving tabindex: the group is one tab stop, arrows move
                    // inside it.
                    tabIndex={type === id ? 0 : -1}
                    ref={(el) => { if (el) typeRefs.current[id] = el }}
                    className="fb-ty"
                    onClick={() => setType(id)}
                  >
                    <span className="fb-rg" aria-hidden="true" />
                    <span className="fb-ty-text">
                      <span className="fb-tl" id={`fb-ty-${id}-l`}>{t(labelKey)}</span>
                      <span className="fb-td" id={`fb-ty-${id}-d`}>{desc}</span>
                    </span>
                  </button>
                ))}
              </div>
              {/* The return address. Signed in, the account's address is what
                  goes up and always has; signed out, the Email field is the
                  only way one can. */}
              {accountEmail && <p className="fb-sending-as">Sending as <span className="fb-acct">{accountEmail}</span></p>}
            </div>
          )}
        </div>

        <div className="fb-panel" data-state={panelState}>
          {sendError ? (
            <div className="fb-done fb-fail">
              <p className="fb-error fb-fail-line" role="alert">{sendError}</p>
              <textarea className="fb-textarea" aria-label={t('feedback.yourMessage')} value={message} readOnly />
              <div className="fb-fail-actions">
                <button type="button" className="fb-fill" ref={retryRef} onClick={() => { void send(bodyRef.current, false) }}>{t('feedback.tryAgain')}</button>
                <button type="button" className="ui-pill ui-pill-out fb-out fb-out-lg" onClick={() => {
                  recoverFeedbackDraft(bodyRef, attemptRef)
                  pageFeedbackSend.edit()
                  requestAnimationFrame(() => messageRef.current?.focus())
                }}>{t('feedback.editMessage')}</button>
              </div>
            </div>
          ) : submitted ? (
            <div className="fb-done" role="status">
              <div className="fb-done-mark" aria-hidden="true">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <h2 className="fb-done-title" ref={sentHeadingRef} tabIndex={-1}>{t('feedback.sent')}</h2>
              <p className="fb-done-sub">{busy ? t('feedback.sendingMessage') : t('feedback.sentMessage')}</p>
              {/* Which of the two things just happened. Neither line promises a
                  reply — whether one is written is a person's decision, not the
                  code's — they state whether one is POSSIBLE, which is a fact
                  about the five fields that were sent. */}
              <p className="fb-done-reply">
                {sentTo
                  ? t('feedback.replyAddress', { email: sentTo })
                  : t('feedback.noReplyAddress')}
              </p>
              <button type="button" className="ui-pill ui-pill-out fb-out fb-again" disabled={busy} onClick={() => {
                pageFeedbackSend.reset()
                requestAnimationFrame(() => messageRef.current?.focus())
              }}>{t('feedback.submitAnother')}</button>
            </div>
          ) : (
            <form onSubmit={submit} className="fb-form" noValidate>
              <div>
                <label className="fb-label" htmlFor="fb-subject">Subject</label>
                <input
                  id="fb-subject"
                  type="text"
                  className="fb-input"
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  placeholder="Brief summary (optional)"
                />
              </div>

              {/* `(optional)` sits in the placeholder because that is where the
                  Subject field above already puts it. */}
              {!accountEmail && (
                <div>
                  <label className="fb-label" htmlFor="fb-email">Email</label>
                  <input
                    id="fb-email"
                    ref={contactRef}
                    type="email"
                    className="fb-input"
                    value={contact}
                    onChange={e => { setContact(e.target.value); if (contactError) setContactError('') }}
                    placeholder={replyNeeded ? 'you@example.com' : 'you@example.com (optional)'}
                    autoComplete="email"
                    maxLength={CONTACT_EMAIL_MAX}
                    required={replyNeeded}
                    aria-required={replyNeeded}
                    aria-invalid={!!contactError}
                    aria-describedby={contactError ? 'fb-email-error' : 'fb-email-hint'}
                  />
                  {contactError
                    ? <p className="fb-error" id="fb-email-error" role="alert"><AlertGlyph />{contactError}</p>
                    : <p className="fb-hint" id="fb-email-hint">
                        {replyNeeded
                          ? 'Required. We need your email to reply.'
                          : 'Optional, but without it we can’t reply to you.'}
                      </p>}
                </div>
              )}

              <div>
                <label className="fb-label" htmlFor="fb-message">{t('common.message')}</label>
                <textarea
                  id="fb-message"
                  ref={messageRef}
                  className="fb-textarea"
                  value={message}
                  onChange={e => { setMessage(e.target.value); if (error) setError('') }}
                  placeholder={paymentFailed ? PAYMENT_PLACEHOLDER : t(copy.placeholder)}
                  maxLength={SUPPORT_MESSAGE_MAX}
                  aria-invalid={!!error}
                  aria-describedby={[error && 'fb-error', nearCap && 'fb-count'].filter(Boolean).join(' ') || undefined}
                />
                {error && <p className="fb-error" id="fb-error" role="alert"><AlertGlyph />{error}</p>}
                {/* Quiet until the end is near. The field itself drops anything
                    past the cap, so at the cap the line says so; it is only
                    announced then, not on every keystroke before it. */}
                {nearCap && (
                  <p className="fb-hint" id="fb-count" role="status" aria-live={atCap ? 'polite' : 'off'}>
                    {`${message.length.toLocaleString('en-AU')} of ${SUPPORT_MESSAGE_MAX.toLocaleString('en-AU')} characters.${atCap ? ' Anything past this was cut.' : ''}`}
                  </p>
                )}
              </div>

              {/* Offline, the message stays in the form and Send waits for the
                  connection. */}
              {!online && (
                <p className="fb-hint fb-offline" id="fb-offline" role="status"><OfflineGlyph />{t('feedback.offline')}</p>
              )}
              {/* On a phone this is the bar that stays above the tab bar. */}
              <div className="fb-send">
                <button
                  className="fb-fill fb-submit"
                  type="submit"
                  disabled={busy || !online}
                  aria-busy={busy}
                  aria-describedby={online ? undefined : 'fb-offline'}
                >
                  {busy ? 'Sending…' : t('feedback.send')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
