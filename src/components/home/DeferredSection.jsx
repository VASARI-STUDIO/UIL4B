import { Suspense, useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useOnline from '../../hooks/useOnline'
import { prepareReload } from '../spectrum/usePageAnchors'
import ChunkBoundary from './ChunkBoundary'
import './deferredSection.css'

// THE HOMEPAGE'S BELOW-THE-FOLD SECTIONS LOAD AS THEY APPROACH THE VIEWPORT.
//
// Spectrum.jsx loads each of them with lazyRoute, so their code and their
// stylesheets sit in chunks of their own, not in the entry chunk and the
// render-blocking sheet every route pays for (tests/unit/home-asset-budget.test.js
// holds both sizes). A section's chunks start when its stand-in is within
// NEAR_PX of the viewport, or when `ready` says every section should (a link
// into the page, or the first scroll, touch or key press: see
// useBelowFoldReady). Until then a section is an empty box a little under its
// final height at the current width (deferredSection.css), so the ones already
// mounted barely move when it arrives. The chunks are fetched ahead of this, once the page is idle
// (belowFoldSections.js), so a section mounts without waiting on a download.

// How far outside the viewport, above and below, a stand-in opens its section.
const NEAR_PX = 600

// The stand-in for a section whose chunk has not arrived. `holdId` is set when
// the section renders its own id (so an in-page link has something to land on
// until it does); the sections the page wraps itself already carry theirs.
// `data-deferred-hold` marks it for usePageAnchors and landOnHash, which wait
// until none is left before they land an arriving hash.
function Hold({ holdId, size, holdRef }) {
  return <div ref={holdRef} id={holdId} className={`dsh-${size}`} aria-hidden="true" data-deferred-hold="" />
}

// What a section says when its chunk never arrived. `anchor` is the section's id
// on the page and `heading` the id its own h2 would have had, so links into the
// page and the landmarks around it still work.
const FAILED = {
  bookmarks: { anchor: 'bookmarks', heading: 'bm-h', title: 'The bookmarks didn’t load' },
  move: { anchor: 'bookmarks', heading: 'bm-h', title: 'The tools didn’t load', link: { to: '/tools', label: 'See all the tools' } },
  try: { anchor: 'try', heading: 'try-h', title: 'The tools didn’t load' },
  exports: { anchor: 'exports', heading: 'exports-h', title: 'The exports didn’t load' },
  examples: { anchor: 'examples', heading: 'examples-h', title: 'The examples didn’t load' },
  plans: { anchor: 'plans', heading: 'plans-h', title: 'The plans didn’t load', link: { to: '/plans', label: 'See the plans page' } },
}

// Trying again loads the page afresh at this section, as RouteErrorBoundary does:
// a stylesheet that failed once is not asked for again by the same document.
// Offline that would swap a working page for the browser's error page, so the
// button waits for the connection.
function Failed({ holdId, size }) {
  const online = useOnline()
  const { anchor, heading, title, link } = FAILED[size]
  // A live region is read out when its words change, so it starts empty and fills on the next frame.
  const [told, setTold] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setTold(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  // The button goes when the connection does. React lets go of a ref before it takes the element out,
  // so a keyboard resting on the button moves to the heading instead of the top of the page.
  const titleRef = useRef(null)
  const buttonRef = useRef(null)
  const holdButton = useCallback((el) => {
    if (!el && buttonRef.current === document.activeElement) titleRef.current?.focus({ preventScroll: true })
    buttonRef.current = el
  }, [])
  const Box = holdId ? 'section' : 'div'
  const again = () => {
    prepareReload(`#${anchor}`)
    window.history.replaceState(window.history.state, '', `#${anchor}`)
    window.location.reload()
  }
  return (
    <Box id={holdId} className="dsh-failed" aria-labelledby={holdId ? heading : undefined} data-deferred-failed="">
      <h2 ref={titleRef} id={heading} tabIndex={-1}>{title}</h2>
      <p role="status">{told && (online ? 'Trying again usually fixes it.' : 'You’re offline. Reconnect and you can try again.')}</p>
      <div className="dsh-failed-go">
        {online && <button ref={holdButton} type="button" className="hp-pill" onClick={again}>Try again</button>}
        {link && <Link className="dsh-failed-link ui-pill-out" to={link.to}>{link.label}</Link>}
      </div>
    </Box>
  )
}

/** `children` is a lazy section; `size` names its stand-in height in
 *  deferredSection.css (bookmarks, try, exports, examples or plans). It mounts when `ready` or once its stand-in is
 *  near the viewport, with the stand-in before that and while its chunk
 *  (stylesheet included) downloads. */
export default function DeferredSection({ ready, holdId, size, load, children }) {
  const holdRef = useRef(null)
  const [near, setNear] = useState(false)
  // Without IntersectionObserver nothing can say when a section is near, so load it.
  const open = ready || near || typeof IntersectionObserver === 'undefined'

  useEffect(() => {
    const el = holdRef.current
    if (open || !el) return undefined
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true)
    }, { rootMargin: `${NEAR_PX}px 0px` })
    observer.observe(el)
    return () => observer.disconnect()
  }, [open])

  // Once the chunk is in, re-render at the default lane so the boundary reads the resolved
  // lazy. React retries a suspended boundary at a retry lane, which never expires, and the
  // hero's typed phrase and loop commit default-lane updates often enough on a slow device
  // to throw that retry away, leaving the stand-in up although the section has loaded.
  const [, nudge] = useReducer((n) => n + 1, 0)
  useEffect(() => {
    if (!open || !load) return undefined
    let live = true
    load().then(() => { if (live) nudge() }, () => {})
    return () => { live = false }
  }, [open, load])

  const hold = <Hold holdId={holdId} size={size} holdRef={holdRef} />
  if (!open) return hold
  return (
    <ChunkBoundary fallback={<Failed holdId={holdId} size={size} />}>
      <Suspense fallback={hold}>{children}</Suspense>
    </ChunkBoundary>
  )
}
