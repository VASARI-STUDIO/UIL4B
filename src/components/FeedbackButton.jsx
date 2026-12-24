import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import FeedbackContextMenu from './FeedbackContextMenu'
import { chromelessRoutes } from '../data/toolTree'
import { TOOL_VOTES_ON } from '../data/toolVotes'
import { REPORT_PROBLEM_EVENT } from '../utils/errorReport'
import { REPORT_CONTENT_EVENT } from '../utils/contentReport'
// `lazy` here is lazyRoute, not React's: a dialog file that failed to download
// waits for the recovery reload instead of crashing the page.
import { lazyRoute as lazy } from '../utils/lazyRoute'

// The two dialogs are only wanted after a click, so their code (the form, its
// validation and the support client) stays out of the entry chunk. It is
// fetched on first use, or earlier when the pointer or focus reaches the button.
const loadFeedbackModal = () => import('./FeedbackModal')
const FeedbackModal = lazy(loadFeedbackModal)
// A warm-up that fails is ignored: the click path retries through lazyRoute.
const warmFeedbackModal = () => { loadFeedbackModal().catch(() => {}) }
const ContentReportDialog = lazy(() => import('./ContentReportDialog'))

// Listens for the content-report request from the start, so a click on a Report
// control is not missed while the dialog's code downloads. The first request is
// claimed here (preventDefault, as the dialog does) and handed to the dialog as
// its starting target; the dialog's own listener takes every request after that.
function ContentReportHost() {
  const [seed, setSeed] = useState(null)
  useEffect(() => {
    if (seed) return undefined
    const onAsk = (event) => {
      if (!event.detail?.target) return
      event.preventDefault()
      setSeed(event.detail.target)
    }
    window.addEventListener(REPORT_CONTENT_EVENT, onAsk)
    return () => window.removeEventListener(REPORT_CONTENT_EVENT, onAsk)
  }, [seed])
  if (!seed) return null
  return (
    <Suspense fallback={null}>
      <ContentReportDialog initialTarget={seed} />
    </Suspense>
  )
}

// Persistent, low-profile way to reach the feedback form from anywhere in the app.
// Clicking it opens a modal (rather than navigating) so the user keeps their place.
// Hidden on the feedback page itself to avoid redundancy.
//
// This component owns the ONE FeedbackModal instance, and both ways in go
// through it: the button, and the right-click menu. That is deliberate. Two
// entry points that built their own payloads would be two feedback pipelines
// wearing one name, and an admin triaging a queue would have to know which of
// them a given report came from to know what it does and does not contain.
// Here the gesture only decides two things — which type is preselected and
// whether an element name is offered — and everything after that is one path,
// one payload shape, one `source: 'inline'`, one store.

// WHERE THE FLOATING BUTTON DOES NOT GO.
//
// This component is mounted app-wide (App.jsx, beside the billing and offline
// banners) so the RIGHT-CLICK MENU reaches every route. The button is a
// different question: it is fixed in the bottom-right corner, and that corner
// is contended — global.css documents it colliding with the footer attribution
// on short pages and with the /seo device toggle, and the Create tools own
// their own full-screen layout.
//
// So the button keeps exactly the reach it had when it was mounted inside
// AppInner's shell, and this list is that shell's complement: every route that
// returns BEFORE it. Chromeless routes come from the same exported list App.jsx
// matches on, so adding a Create tool cannot put a button somewhere nobody
// designed for one; the rest are App.jsx's named early returns, plus /feedback
// where the page already IS the form.
const NO_BUTTON = new Set([
  ...chromelessRoutes(),
  // The dashboard has Send feedback in its footer and account menu, and no floating button.
  '/projects',
  // '/spectrum' HAS GONE FROM THIS LIST because the route has gone. Spectrum is
  // the sales page at '/' and '/home' now, and both were already named here —
  // they are chromeless marketing surfaces that mount their own nav and their
  // own footer, so neither takes the fixed bottom-right button.
  //
  // Not optional, and not tidiness: tests/unit/feedback-reach.test.js requires
  // every path App.jsx early-returns on BY NAME to appear here, and equally
  // fails on a name App.jsx no longer returns on, because hoisting the feedback
  // mount out of the app shell would otherwise give a new early-return route a
  // button it never had, in a corner global.css already records as colliding
  // with the footer attribution.
  // '/plans' and '/mobile' are Spectrum screens now, with the marketing nav and
  // footer like '/', so they take no fixed button either.
  '/', '/home', '/plans', '/mobile', '/tools', '/sitemap', '/welcome', '/onboarding', '/feedback',
  // The roadmap page is a Spectrum screen with its own footer; it exists only while voting is on.
  ...(TOOL_VOTES_ON ? ['/roadmap'] : []),
])

// ROUTES WHERE THE BUTTON STAYS BUT STEPS ASIDE ON A SMALL SCREEN.
//
// The sign-in and payment forms fill a small screen, so the fixed bubble would
// sit over their fields and submit button. global.css draws it there only where
// there is room, and on a small screen a quiet "Report a problem" link
// (ReportProblemLink) in the form itself opens this same dialog. The right-click
// menu is no substitute there: a touch-only phone does not offer it.
// A pattern, not a second literal list: the test beside NO_BUTTON reads every
// quoted path in this file as a route the button is absent from.
const FORM_ROUTE = /^\/(?:login|checkout)$/

// Routes whose page column reaches further right, so the button needs a wider
// window before it can sit beside the content (widths in global.css).
const WIDER = { '/community': 'w1720' }

export default function FeedbackButton() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  // What the gesture knew, if anything. Held in state (not rebuilt per render)
  // so its identity is stable — FeedbackModal's open-effect keys off it, and a
  // fresh object every render would reset the form under the user's hands.
  const [seed, setSeed] = useState(null)
  // The modal's code is requested the first time it is wanted and the modal
  // stays mounted after that, as it was when it was always mounted.
  const [wanted, setWanted] = useState(false)

  const openFromButton = useCallback(() => { setSeed(null); setWanted(true); setOpen(true) }, [])
  const openFromMenu = useCallback((next) => { setSeed(next); setWanted(true); setOpen(true) }, [])
  const close = useCallback(() => setOpen(false), [])

  // The crash screen's "Report this" (components/RouteErrorBoundary.jsx) asks
  // for this same dialog, prefilled with the route and the error. Cancelling
  // the event tells it the dialog opened, so it does not fall back to /feedback.
  useEffect(() => {
    const onReport = (event) => {
      event.preventDefault()
      setSeed(event.detail || null)
      setWanted(true)
      setOpen(true)
    }
    window.addEventListener(REPORT_PROBLEM_EVENT, onReport)
    return () => window.removeEventListener(REPORT_PROBLEM_EVENT, onReport)
  }, [])

  // Normalised the same way App.jsx normalises before its chromeless check, so
  // a trailing slash or a capital cannot leak a chromeless route past this and
  // paint a button on a Create tool.
  const path = location.pathname.toLowerCase().replace(/\/+$/, '') || '/'
  const showButton = useMemo(() => !NO_BUTTON.has(path), [path])
  const onForm = FORM_ROUTE.test(path)

  return (
    <>
      {showButton && (
        <button
          type="button"
          className={'global-feedback-btn ui-ring' + (onForm ? ' global-feedback-btn--form' : '') +
            (Object.hasOwn(WIDER, path) ? ` global-feedback-btn--${WIDER[path]}` : '')}
          onClick={openFromButton}
          onPointerEnter={warmFeedbackModal}
          onFocus={warmFeedbackModal}
          title="Share feedback, or right-click anywhere to report what is under your pointer"
          aria-label="Share feedback"
          aria-haspopup="dialog"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span>Feedback</span>
        </button>
      )}
      {/* The menu stays live everywhere the button does not — on /feedback,
          where the button would be redundant next to the form, and on every
          chromeless Create tool, where there is no button by design. "Right-click
          the thing that is wrong" is the fastest way to file about a page, and
          the tools are where there is most to file about. It is
          suppressed while the dialog is open so a right-click inside the form
          reaches the browser's own menu, where Paste lives. */}
      <FeedbackContextMenu onReport={openFromMenu} suppressed={open} />
      {wanted && (
        <Suspense fallback={null}>
          <FeedbackModal open={open} onClose={close} seed={seed} />
        </Suspense>
      )}
      {/* The content-report form, opened by any Report control on a community item. */}
      <ContentReportHost />
    </>
  )
}
