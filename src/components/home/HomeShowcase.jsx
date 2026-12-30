import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { prefersReducedMotion } from '../spectrum/reducedMotion'
import { DEFAULT_KIND_ID, SHOWCASE_KINDS, SHOWCASE_RUN, SHOWCASE_SLOTS, SHOWCASE_START, showcaseImage, viewerKit } from './showcaseImages'
import { preloadPage } from './showcasePreload'
import ShowcaseViewer from './ShowcaseViewer'
import usePageSlider from './usePageSlider'
import { whenSettled } from '../../hooks/useCloseOnBack'
import '../../styles/pages/home-showcase.css'

// "Pick a page, compare the kits": a sliding pill of page kinds over one row of large pages, one in the middle and the next
// showing at each side. Each page belongs to a sample brand in one of today's kits (showcaseImages.js), so a pick shows the same
// page as each brand would have it. The row is the browser's own sideways scroll (usePageSlider.js); a press on a page at the side
// brings it to the middle, and on the middle one opens it large.
// Only the pages near the middle have a picture in the DOM, and only of the picked kind (bar the old page for a moment while it
// fades out). A pick swaps them in one commit, once every new page has loaded, or after SLOW_SWAP_MS with the ones that have.
// When the section first scrolls into view the pages rise in the same way. Reduced motion drops the slide and the rise.

const capitalise = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

// The brands in the order they slide past; `index` is the place's own number in SHOWCASE_SLOTS.
const RUN = SHOWCASE_RUN.map((id) => {
  const index = SHOWCASE_SLOTS.findIndex((p) => p.id === id)
  return { place: SHOWCASE_SLOTS[index], index }
})
const START = SHOWCASE_RUN.indexOf(SHOWCASE_START)
// How many pages either side of the middle one have their picture: the ones in view, and the next.
const NEAR = 2
const isNear = (pos, at) => Math.abs(pos - at) <= NEAR

const INTENT_DELAY_MS = 80
// How long a pick waits for every page before swapping the ones it has.
const SLOW_SWAP_MS = 600
// A page crossfades in over FADE_MS (the same in home-showcase.css); each tile, in list order,
// starts FADE_STEP_MS after the one before it.
const FADE_MS = 240
const FADE_STEP_MS = 24
// The scroll-in reveal: each tile moves for REVEAL_MS (the same in the CSS), REVEAL_STEP_MS apart.
const REVEAL_MS = 300
const REVEAL_STEP_MS = 32
const REVEAL_LAST = NEAR
const kindIndex = (id) => SHOWCASE_KINDS.findIndex((k) => k.id === id)
const kindLabel = (id) => SHOWCASE_KINDS[kindIndex(id)].label

// ── Page loading ─────────────────────────────────────────────────────────────
//
// A page is "ready" once its thumbnail is in the browser's cache (see preloadPage), so
// the visible image is served from cache. A failed load is forgotten, so it can retry.

const loads = new Map()
const ready = new Set()
const pageKey = (place, kindId) => `${place.id}/${kindId}`

// The picture in the row, with the larger file for a sharper screen. A page is 500px tall, up to 800px on a very
// wide screen, or as wide as a tablet lets it be.
function rowImage(place, kindId) {
  const small = showcaseImage(place, kindId)
  const large = showcaseImage(place, kindId, 'l')
  const width = Math.round(500 * place.ratio)
  const wide = `(min-width: 2100px) ${Math.round(800 * place.ratio)}px, `
  return {
    ...small,
    srcSet: `${small.webp} ${small.width}w, ${large.webp} ${large.width}w`,
    sizes: `${wide}(max-width: 1002px) calc(100vw - 114px), ${width}px`,
  }
}

function loadPage(place, kindId) {
  const key = pageKey(place, kindId)
  if (loads.has(key)) return loads.get(key)
  const promise = preloadPage(rowImage(place, kindId)).then((ok) => {
    if (ok) ready.add(key)
    else loads.delete(key)
    return ok
  })
  loads.set(key, promise)
  return promise
}

const loadKind = (kindId, at) => RUN.forEach(({ place }, pos) => { if (isNear(pos, at)) loadPage(place, kindId) })

// ── One page ─────────────────────────────────────────────────────────────────

// The kind a tile showed before its last swap, while the new page fades in over it; null
// once the fade is done. It is derived from the kind changing, so the old page is in the
// same commit as the new one.
function useLeavingKind(kindId, place) {
  const [seen, setSeen] = useState({ kind: kindId, leaving: null })
  if (seen.kind !== kindId) setSeen({ kind: kindId, leaving: seen.kind })
  const { leaving } = seen
  useEffect(() => {
    if (leaving === null) return undefined
    const timer = window.setTimeout(() => {
      setSeen((prev) => (prev.leaving === leaving ? { ...prev, leaving: null } : prev))
    }, FADE_MS + place * FADE_STEP_MS + 60)
    return () => window.clearTimeout(timer)
  }, [leaving, place])
  const drop = useCallback(() => setSeen((prev) => (prev.leaving === null ? prev : { ...prev, leaving: null })), [])
  return [leaving, drop]
}

const ShowcaseTile = memo(function ShowcaseTile({ slot, pos, current, near, away, eager, kindId, failed, onFailed, onOpen, onShow }) {
  const { place, index } = slot
  const alt = `${place.brand} ${kindLabel(kindId).toLowerCase()} page, ${place.kit} kit`
  const thumb = rowImage(place, kindId)
  const [leaving, dropLeaving] = useLeavingKind(kindId, away)
  const out = leaving !== null && !failed ? rowImage(place, leaving) : null
  return (
    <li
      style={{
        '--ar': place.ratio,
        '--fade-delay': `${away * FADE_STEP_MS}ms`,
        '--reveal-delay': `${away * REVEAL_STEP_MS}ms`,
      }}
    >
      <figure className="hsc-fig">
        <button
          type="button"
          id={`hsc-tile-${index}`}
          className="hsc-open"
          data-side={current ? undefined : ''}
          aria-haspopup={current ? 'dialog' : undefined}
          aria-label={current ? `Enlarge ${alt}` : `Show ${alt}`}
          tabIndex={current ? 0 : -1}
          onClick={(event) => {
            // Safari doesn't focus a button when it is tapped, and focus is what returns here on close.
            event.currentTarget.focus({ preventScroll: true })
            if (current) onOpen(index, kindId)
            else onShow(pos)
          }}
        >
          <span className="hsc-page">
            {!near ? null : failed ? (
              <span className="hsc-fail">Page didn’t load</span>
            ) : (
              <>
                {out && (
                  <img key={`out-${leaving}`} src={out.webp} srcSet={out.srcSet} sizes={out.sizes} alt="" width={out.width} height={out.height} className="hsc-out" data-pin-nopin="true" onError={dropLeaving} />
                )}
                <img
                  key={kindId}
                  sizes={thumb.sizes}
                  srcSet={thumb.srcSet}
                  src={thumb.webp}
                  alt={alt}
                  width={thumb.width}
                  height={thumb.height}
                  className={out ? 'hsc-in' : undefined}
                  data-pin-nopin="true"
                  loading={eager || leaving !== null ? 'eager' : 'lazy'}
                  decoding="async"
                  onError={() => onFailed(index)}
                />
              </>
            )}
          </span>
          <span className="hsc-zoom" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
            </svg>
          </span>
        </button>
        <figcaption className="hsc-cap">
          <span className="hsc-cap1">
            <span className="hsc-name">{place.kit}</span>
            <span className={place.tier === 'free' ? 'hsc-tier hsc-tier--free' : 'hsc-tier'}>{capitalise(place.tier)}</span>
          </span>
          <span className="hsc-cap2">{place.brand}, {place.business}</span>
        </figcaption>
      </figure>
    </li>
  )
})

// ── The section ──────────────────────────────────────────────────────────────

export default function HomeShowcase() {
  const rootRef = useRef(null)
  const barRef = useRef(null)
  const tabRefs = useRef([])
  const intentTimer = useRef(0)
  const swapTimer = useRef(0)
  const swapToken = useRef(0)
  // `kindId` is the picked kind. `shown` is the kind each page currently displays: it
  // trails the pick until the new pages have loaded, and stays put for a page that fails.
  const [kindId, setKindId] = useState(DEFAULT_KIND_ID)
  const [shown, setShown] = useState(() => SHOWCASE_SLOTS.map(() => DEFAULT_KIND_ID))
  const [failed, setFailed] = useState(() => SHOWCASE_SLOTS.map(() => false))
  const [announce, setAnnounce] = useState('')
  // What the viewer shows while it is open: every page of the place that was pressed.
  const [viewer, setViewer] = useState(null)
  const opened = useRef(null)
  // The page's own scroll setting, kept while the viewer has it switched off.
  const restoration = useRef(null)
  // The scroll-in reveal: off (no motion, or already on screen when mounted), armed (tiles
  // held back until the panel scrolls near), in (tiles moving), done (all at rest).
  const [reveal, setReveal] = useState('off')
  const revealed = useRef(false)
  // However the row was moved, the brand now in the middle and its number are read out.
  const announceAt = useCallback((pos) => {
    const { place } = RUN[pos]
    setAnnounce(`${place.brand}, ${place.business}. ${place.kit} kit, ${capitalise(place.tier)}. ${pos + 1} of ${RUN.length}.`)
  }, [])
  const { trackRef, at, atRef, go } = usePageSlider(RUN.length, START, announceAt)
  // Until the row is on screen or has been moved, its pictures wait for the browser to need them.
  const eager = reveal === 'in' || reveal === 'done' || at !== START

  // The filled pill is a second copy of the words, light on dark, seen only through a pill-shaped window over the picked
  // tab. The window slides, so every word is readable inside the pill and outside it. It is measured, because the words differ in
  // width, and measured again when the bar changes size (a wider window, a late font, enlarged text).
  useLayoutEffect(() => {
    const bar = barRef.current
    const place = () => {
      const tab = tabRefs.current[kindIndex(kindId)]
      if (!bar || !tab) return
      bar.style.setProperty('--pill-top', `${tab.offsetTop}px`)
      bar.style.setProperty('--pill-right', `${bar.clientWidth - tab.offsetLeft - tab.offsetWidth}px`)
      bar.style.setProperty('--pill-bottom', `${bar.clientHeight - tab.offsetTop - tab.offsetHeight}px`)
      bar.style.setProperty('--pill-left', `${tab.offsetLeft}px`)
    }
    place()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(place)
    observer.observe(bar)
    return () => observer.disconnect()
  }, [kindId])

  // Armed before the first paint, so a tile is never seen and then hidden. Without an
  // observer, or with motion off, the tiles are simply there.
  useLayoutEffect(() => {
    const panel = rootRef.current?.querySelector('.hsc-panel')
    if (!panel || typeof IntersectionObserver === 'undefined' || prefersReducedMotion() || revealed.current) return undefined
    if (panel.getBoundingClientRect().top < window.innerHeight * 0.85) return undefined
    let settle = 0
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer.disconnect()
      // Once: this effect runs again if the section is hidden and shown while something else loads.
      revealed.current = true
      setReveal('in')
      settle = window.setTimeout(() => setReveal('done'), REVEAL_MS + REVEAL_LAST * REVEAL_STEP_MS + 80)
    }, { rootMargin: '0px 0px -12% 0px' })
    observer.observe(panel)
    // The layout effect runs before paint, so this arms the tiles in the same frame; it needs the DOM measure above.
    setReveal('armed')
    return () => {
      observer.disconnect()
      window.clearTimeout(settle)
      if (revealed.current) setReveal('done')
    }
  }, [])

  useEffect(() => () => {
    if (restoration.current) window.history.scrollRestoration = restoration.current
    window.clearTimeout(intentTimer.current)
    window.clearTimeout(swapTimer.current)
    swapToken.current += 1
  }, [])

  const markFailed = useCallback((index) => {
    setFailed((prev) => (prev[index] ? prev : prev.map((f, i) => (i === index ? true : f))))
  }, [])

  const openViewer = useCallback((index, openKindId) => {
    opened.current = index
    // Set before the viewer adds its history entry, so stepping back off it leaves the page where it is.
    restoration.current ??= window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    setViewer(viewerKit(SHOWCASE_SLOTS[index], openKindId))
  }, [])
  const closeViewer = useCallback(() => setViewer(null), [])

  // Closing the viewer steps back in the history, and at /home#examples the browser answers that step by moving focus to the
  // heading, after it has already gone back to the tile. Once the step has landed, a lost focus is put back.
  useEffect(() => {
    if (viewer || opened.current === null) return undefined
    const tile = document.getElementById(`hsc-tile-${opened.current}`)
    opened.current = null
    let frame = 0
    let live = true
    whenSettled(() => {
      if (!live) return
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          const at = document.activeElement
          if (!at || at === document.body || at.id === 'examples-h') tile?.focus({ preventScroll: true })
          window.history.scrollRestoration = restoration.current
          restoration.current = null
        })
      })
    })
    return () => { live = false; cancelAnimationFrame(frame) }
  }, [viewer])

  const swapTo = useCallback((id) => {
    const token = ++swapToken.current
    window.clearTimeout(swapTimer.current)
    const current = () => token === swapToken.current
    // `results[i]` says whether place i's new page is ready to show.
    const apply = (results) => {
      setShown((prev) => prev.map((k, i) => (results[i] ? id : k)))
      setFailed((prev) => prev.map((f, i) => (results[i] ? false : f)))
    }
    // A page out of reach has no picture to wait for: it takes the new kind now and loads it when it comes near.
    const waits = SHOWCASE_SLOTS.map((p) => SHOWCASE_RUN.includes(p.id) && isNear(SHOWCASE_RUN.indexOf(p.id), atRef.current))
    if (SHOWCASE_SLOTS.every((p, i) => !waits[i] || ready.has(pageKey(p, id)))) {
      apply(SHOWCASE_SLOTS.map(() => true))
      return
    }
    const loading = SHOWCASE_SLOTS.map((p, i) => (waits[i] ? loadPage(p, id) : Promise.resolve(true)))
    let swapped = false
    // Not everything arrived in time: swap the pages that are ready. Each of the others keeps
    // its old image, and swaps on its own as soon as its new one has loaded.
    swapTimer.current = window.setTimeout(() => {
      if (!current() || swapped) return
      swapped = true
      const results = SHOWCASE_SLOTS.map((p, i) => !waits[i] || ready.has(pageKey(p, id)))
      apply(results)
      loading.forEach((load, n) => {
        if (results[n]) return
        load.then((ok) => {
          if (!ok || !current()) return
          setShown((prev) => prev.map((k, i) => (i === n ? id : k)))
          setFailed((prev) => prev.map((f, i) => (i === n ? false : f)))
        })
      })
    }, SLOW_SWAP_MS)
    Promise.all(loading).then((results) => {
      if (!current() || swapped) return
      swapped = true
      window.clearTimeout(swapTimer.current)
      apply(results)
    })
  }, [atRef])

  const pick = useCallback((id, { focus = false } = {}) => {
    if (focus) tabRefs.current[kindIndex(id)]?.focus()
    if (id === kindId) return
    setKindId(id)
    setAnnounce(`Showing the ${kindLabel(id).toLowerCase()} page for all ${RUN.length} brands.`)
    swapTo(id)
  }, [kindId, swapTo])

  // Intent to pick a kind: the pointer rests on its tab, the tab takes focus, or it is pressed.
  const preload = useCallback((id) => { loadKind(id, atRef.current) }, [atRef])
  const onTabEnter = (id) => {
    window.clearTimeout(intentTimer.current)
    intentTimer.current = window.setTimeout(() => preload(id), INTENT_DELAY_MS)
  }
  const onTabLeave = () => window.clearTimeout(intentTimer.current)

  const onTabKeyDown = (event, at) => {
    const last = SHOWCASE_KINDS.length - 1
    const to = {
      ArrowLeft: at === 0 ? last : at - 1,
      ArrowRight: at === last ? 0 : at + 1,
      Home: 0,
      End: last,
    }[event.key]
    if (to === undefined) return
    event.preventDefault()
    pick(SHOWCASE_KINDS[to].id, { focus: true })
  }

  const show = useCallback((pos, { focus = false } = {}) => {
    const to = RUN[pos]
    if (!to || pos === atRef.current) return
    go(pos)
    if (focus) document.getElementById(`hsc-tile-${to.index}`)?.focus({ preventScroll: true })
  }, [atRef, go])

  const onRowKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const to = { ArrowLeft: atRef.current - 1, ArrowRight: atRef.current + 1, Home: 0, End: RUN.length - 1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    show(to, { focus: true })
  }

  const step = (by, label, path) => {
    const end = !RUN[at + by]
    return (
      // aria-disabled, not disabled: at the last page the button keeps the focus it has.
      <button type="button" className="hsc-step ui-pill-out" aria-label={label} aria-controls="hsc-row" aria-disabled={end || undefined} onClick={() => show(atRef.current + by)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={path} />
        </svg>
      </button>
    )
  }

  return (
    <div className="hsc" ref={rootRef} data-hsc-reveal={reveal}>
      <div className="hsc-inner">
        <div className="hsc-head">
          <h2 id="examples-h" className="hsc-h" tabIndex={-1}>
            <span className="hsc-h-line">Don’t believe us?</span>{' '}
            <span className="hsc-h-line">See it for yourself.</span>
          </h2>
        </div>

        <div className="hsc-bar" role="tablist" aria-label="Choose a page to compare" ref={barRef}>
          {SHOWCASE_KINDS.map((kind, at) => (
            <button
              key={kind.id}
              ref={(el) => { tabRefs.current[at] = el }}
              type="button"
              role="tab"
              id={`hsc-tab-${kind.id}`}
              className="hsc-tab"
              aria-selected={kind.id === kindId}
              aria-controls="hsc-panel"
              tabIndex={kind.id === kindId ? 0 : -1}
              onClick={() => pick(kind.id)}
              onKeyDown={(event) => onTabKeyDown(event, at)}
              onPointerEnter={() => onTabEnter(kind.id)}
              onPointerLeave={onTabLeave}
              onPointerDown={() => preload(kind.id)}
              onFocus={() => preload(kind.id)}
            >
              {kind.label}
            </button>
          ))}
          <span className="hsc-over" aria-hidden="true">
            {SHOWCASE_KINDS.map((kind) => <span key={kind.id} className="hsc-tab">{kind.label}</span>)}
          </span>
        </div>
        <p className="hsc-note">Four sample brands, one in each of our four kits. Toolbook guidelines are free.</p>
        <p className="sr-only" role="status" aria-live="polite">{announce}</p>
      </div>

      <div className="hsc-panel" id="hsc-panel" role="tabpanel" aria-labelledby={`hsc-tab-${kindId}`} data-kind={kindId}>
        <ul className="hsc-row" id="hsc-row" role="list" aria-label="Sample brands" data-hsc-rail="" ref={trackRef} onKeyDown={onRowKeyDown}>
          {RUN.map((slot, pos) => (
            <ShowcaseTile
              key={slot.place.id}
              slot={slot}
              pos={pos}
              current={pos === at}
              near={isNear(pos, at)}
              away={Math.min(NEAR, Math.abs(pos - at))}
              eager={eager}
              kindId={shown[slot.index]}
              failed={failed[slot.index]}
              onFailed={markFailed}
              onOpen={openViewer}
              onShow={show}
            />
          ))}
        </ul>
        <div className="hsc-steps">
          {step(-1, 'Previous brand', 'M15 5l-7 7 7 7')}
          <p className="hsc-at">{at + 1} of {RUN.length}</p>
          {step(1, 'Next brand', 'M9 5l7 7-7 7')}
        </div>
      </div>

      <div className="hsc-foot">
        <Link className="hsc-cta ui-pill-out" to="/projects">
          Open the toolkit
        </Link>
      </div>
      {viewer && <ShowcaseViewer kit={viewer} onClose={closeViewer} />}
    </div>
  )
}
