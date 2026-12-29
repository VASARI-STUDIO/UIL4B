import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { NavLink, useNavigate, useSearchParams } from 'react-router-dom'
import { FontCatalogLoading, FontCatalogNotice } from '../components/FontCatalogState'
import LibrarySearch from '../components/library/LibrarySearch'
import LibraryEmpty from '../components/library/LibraryEmpty'
import { clearLabel } from '../components/library/clearReset'
import { focusAfterReset } from '../utils/focusAfterReset'
import useModalDialog from '../hooks/useModalDialog'
import { whenSettled } from '../hooks/useCloseOnBack'
import {
  ToolLayout, ToolToolbar, ToolButton, ToolPills, ToolSelect,
} from '../components/tool/ToolLayout'
import FiltersSheet, { ViewToggle } from '../components/FontGalleryFilters'
import FontDetailDialog from '../components/FontDetailDialog'
import { useFontCatalog } from '../hooks/useFontCatalog'
import { useProject } from '../contexts/ProjectContext'
import { useTheme } from '../contexts/ThemeContext'
import { useStored } from '../utils/keptValues'
import { typeToolsBarItems } from '../components/tool/TypeToolsBar'
import { trackFontCopy } from '../utils/analytics'
import {
  bodyWeight, fontStack, getFontImportUrl, headingWeight, loadFont,
} from '../utils/googleFonts'
import { fontImportLine } from '../utils/fontImport'
import useFaceStatus from '../hooks/useFaceStatus'
import ToolIcon from '../components/tool/ToolIcon'
import { BRAND, TYPE } from '../components/home/uil4bKit'
import { GALLERY_CATEGORIES, categoryWord, familyMatches, filterGalleryListTypefaces, importWeights, ladderWeights } from '../utils/fontGallery'
import { FONT_STYLES, fontStyleCounts, matchesFontStyle } from '../utils/fontStyles'
import { bandHeight } from '../utils/galleryBand'
import useWordFit from '../hooks/useWordFit'
import useLargeText from '../hooks/useLargeText'
import { ownFont, ownTypeScale, setPairDraft, setScaleDraft } from '../utils/typeHandoff'
import { pickFonts } from '../utils/typeSave'
import {
  backdropFor, backdropKind, backdropReady, backdropUrls, backdropVars, loadBackdrop, loadBackdropsInTurn,
} from '../utils/galleryBackdrop'
// The stylesheet families this surface needs, split out of the one
// render-blocking global sheet (see src/styles/deferred/). They ride this
// route's own lazy chunk, so they arrive with it and never with the homepage.
import '../styles/deferred/colour.css'
import '../styles/deferred/library.css'
import '../styles/deferred/tool-shell.css'
import '../styles/deferred/type.css'
// The page's own sheet, scoped under `.fg-page`, the page root.
import '../styles/pages/font-gallery.css'

// Font Gallery — the standalone /create/font-gallery page. Browse the Google Fonts
// catalogue, read a specimen, then carry the choice into Font Pair or Type
// Scale. This is the entry point of the typography suite, so it is the one that
// has to survive a bad network gracefully.
//
// Three things this rebuild fixes, all logged as `font-gallery-readiness` in
// src/data/pipeline.js before the route was activated:
//
//   1. PREVIEW FOUT. Each catalogue row renders a skeleton in the exact reserved
//      box until verifyFontLoaded confirms the face is painting. No fallback
//      text ever masquerades as the selected family.
//
//   2. RESERVED METRICS. Every preview box has a fixed height and its text is
//      clipped, so a family whose metrics differ wildly from the fallback
//      cannot change a card's height. The grid geometry is settled at first
//      paint and never moves as faces stream in.
//
//   3. KEYBOARD + DIALOG ACCESSIBILITY. Cards are real buttons. The detail and
//      compare overlays are `role="dialog" aria-modal="true"` with a focus
//      trap, Escape to close, and focus returned to the card that opened them.
//
// Murphy's law: the catalogue degrades to the bundled list with a visible
// notice and a working retry (useFontCatalog); an individual face that is
// blocked is reported per-font in the detail dialog with its own retry, and
// never silently rendered as a system fallback pretending to be the real thing.

const CATS = GALLERY_CATEGORIES

// What the type-tools switcher shows until the project has faces of its own:
// the same sample pair Font Pair and Type Scale open on.
const SAMPLE_HEADING = { family: TYPE.family, weight: TYPE.headingWeight, category: 'sans-serif' }
const SAMPLE_BODY = { family: TYPE.family, weight: 400, category: 'sans-serif' }

const SORTS = [
  { id: 'popularity', label: 'Popular' },
  { id: 'alphabetical', label: 'A to Z' },
  { id: 'weights', label: 'Most weights' },
]

const PANGRAM = 'The quick brown fox jumps over the lazy dog'
// 24, not 48. A page of results is a scroll distance, not a card count: one
// specimen per row makes each result about twice as tall, so keeping 48 would
// have doubled the run to the "Show more" control and to the tools below it.
// Twenty-four full-width rows are about the height forty-eight cards were in
// three columns. The infinite-scroll sentinel fills in on approach up to AUTO_PAGES, so
// this changes how much arrives at once, not how much is reachable.
const PAGE_SIZE = 24
// Scrolling loads this many pages on its own; after that only the "Show more"
// button adds rows, so the end of the page (and what sits below it) is reachable.
const AUTO_PAGES = 2
const MAX_COMPARE = 3
const isCompareList = list => Array.isArray(list) && list.length <= MAX_COMPARE && list.every(f => typeof f?.family === 'string')

// The three layouts. `name` is the band's name size and the size the list
// opens at; `floor` is how far a long name may shrink before it is clipped;
// `band` turns the size into the band's height (the name's box plus the room
// above and below it, never under a minimum), so changing the size moves the
// whole list once and never one band on its own.
const LAYOUTS = {
  wide: { name: 96, floor: 72, grid: 44, band: n => bandHeight('wide', n) },
  tablet: { name: 96, floor: 48, grid: 44, band: n => bandHeight('tablet', n) },
  phone: { name: 48, floor: 32, grid: 28, band: n => bandHeight('phone', n) },
}
const SIZE_MIN = 24
const SIZE_MAX = 120
const SIZE_CHOICES = [24, 32, 40, 48, 56, 64, 72, 80, 96, 112, 120]

// Category names as they read in running text come from the shared helper, so
// the pop-up, the browser and Font Pair spell them the same.
const catWord = categoryWord
const sentence = (word) => word.charAt(0).toUpperCase() + word.slice(1)

function layoutFor() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'wide'
  if (window.matchMedia('(min-width: 1024px)').matches) return 'wide'
  return window.matchMedia('(min-width: 768px)').matches ? 'tablet' : 'phone'
}

// Which of the three layouts the viewport is in. The toolbar carries a
// different set of controls in each, so the page needs to know.
function useLayoutName() {
  const [name, setName] = useState(layoutFor)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const queries = [window.matchMedia('(min-width: 1024px)'), window.matchMedia('(min-width: 768px)')]
    const update = () => setName(layoutFor())
    queries.forEach(mq => mq.addEventListener?.('change', update))
    update()
    return () => queries.forEach(mq => mq.removeEventListener?.('change', update))
  }, [])
  return name
}

// Fits are batched: every name queued in a frame is reset, then measured, then
// written, so a page of bands costs one layout rather than one per band. A font
// loading or a resize can queue every band at once; they all settle in one frame.
const pendingFits = new Set()
let fitFrame = 0
function runFits() {
  fitFrame = 0
  const queued = Array.from(pendingFits).filter(job => !job.dead)
  pendingFits.clear()
  const tileJobs = queued.filter(job => job.tile || job.wrap)
  const jobs = queued.filter(job => !job.tile && !job.wrap)
  if (tileJobs.length) fitTiles(tileJobs)
  jobs.forEach(job => { job.el.classList.remove('fg-card-name--lines'); job.el.style.removeProperty('overflow-wrap'); job.el.style.setProperty('--fg-fit', '1') })
  jobs.forEach(job => {
    job.room = job.box.clientWidth
    job.natural = job.el.scrollWidth
  })
  jobs.forEach(job => {
    job.scale = job.room > 0 && job.natural > job.room ? Math.max(job.room / job.natural, job.floor) : 1
    job.el.style.setProperty('--fg-fit', String(job.scale))
  })
  // Width is not exactly linear in font size: hinting and rounding can leave a
  // scaled name a few pixels over. Measure again and shrink by what is left,
  // still never below the floor.
  for (let pass = 0; pass < 2; pass++) {
    const over = jobs.filter(job => job.scale < 1 && job.scale > job.floor)
      .map(job => ({ job, width: job.el.scrollWidth }))
      .filter(({ job, width }) => width > job.room)
    if (!over.length) break
    over.forEach(({ job, width }) => {
      job.scale = Math.max(job.scale * (job.room / width), job.floor)
      job.el.style.setProperty('--fg-fit', String(job.scale))
    })
  }
  fitLines(jobs)
  markMore(queued)
}
// Words still wider than the row at the smallest size fade at its edge, and words past a
// tile's two lines end in an ellipsis, so nobody sees half a letter.
function markMore(jobs) {
  const more = jobs.map(job => !job.wrap && (job.tile
    ? nameLines(job.el) > 2
    : job.el.scrollWidth > job.box.clientWidth + 1))
  jobs.forEach((job, i) => { job.box.classList.toggle('has-more', more[i]) })
}
// On a phone, a name or typed words still too wide at the floor take more than one line
// inside the same box, at the largest size that shows them whole. The row keeps its height.
function fitLines(jobs) {
  const cut = jobs.filter(job => job.lines && job.room > 0 && job.el.scrollWidth > job.room + 1)
  cut.forEach(job => { job.el.classList.add('fg-card-name--lines') })
  let open = cut
  for (let pass = 0; pass < 24 && open.length; pass++) {
    open = open.filter(job => job.el.scrollWidth > job.el.clientWidth + 1 || job.el.offsetHeight > job.box.clientHeight + 1)
    open.forEach(job => {
      job.scale *= 0.94
      job.el.style.setProperty('--fg-fit', String(job.scale))
      // One very long word: break it rather than shrink it out of reading.
      if (job.scale < 0.32) job.el.style.setProperty('overflow-wrap', 'anywhere')
    })
  }
}
// How many lines a name wraps to. The text's own line fragments are counted, not the
// element's scroll height: a face with tall ascent and descent metrics (Anek Bangla,
// Sumana) paints a one-line name with an inline box far taller than its line, and
// scrollHeight reports that overhang as extra lines.
function nameLines(el) {
  const range = document.createRange()
  range.selectNodeContents(el)
  return range.getClientRects().length
}
// A grid tile's name wraps to two lines, so it fits when two lines hold it: shrink
// in small steps until the name wraps to no more than two lines and no word is
// wider than the box, never below the floor. Each tile fits on its own, so one long
// family name does not shrink the other tiles on a page of two dozen.
// With large text (`wrap`) a name takes the lines it needs, so only its longest word counts.
function fitTiles(jobs) {
  jobs.forEach(job => { job.scale = 1; job.el.style.removeProperty('overflow-wrap'); job.el.style.setProperty('--fg-fit', '1') })
  let open = jobs
  for (let pass = 0; pass < 20 && open.length; pass++) {
    open = open.filter(job => job.scale > job.floor
      && ((!job.wrap && nameLines(job.el) > 2) || job.el.scrollWidth > job.el.clientWidth + 1))
    open.forEach(job => {
      job.scale = Math.max(job.scale * 0.94, job.floor)
      job.el.style.setProperty('--fg-fit', String(job.scale))
    })
  }
  // One typed word can be wider than the row at any readable size. It breaks, rather than being cut.
  jobs.filter(job => job.wrap && job.el.scrollWidth > job.el.clientWidth + 1)
    .forEach(job => job.el.style.setProperty('overflow-wrap', 'anywhere'))
}
// `now` fits synchronously, for the first measure after a name mounts, so it
// never paints at the wrong size.
function queueFit(job, now) {
  if (now) {
    pendingFits.add(job)
    runFits()
    return
  }
  pendingFits.add(job)
  if (!fitFrame) fitFrame = requestAnimationFrame(runFits)
}

// Shrinks a long name to fit its band, down to `floor`, and no further. Past the
// floor the name is clipped by its box, never ended with an ellipsis. The scale
// is written as `--fg-fit`, which the name's font-size multiplies, so the
// natural width is measured at fit 1 each time. The name is only in the DOM
// once its face is confirmed, so it is measured in the right face.
// In the grid view `size` is the tile's name size and the cell's width is the
// room, so a long name shrinks to its cell rather than breaking mid-word.
function useFitName(active, label, size, floor, tile, wrap, lines) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    const box = el && el.parentElement
    if (!el || !box) return undefined
    const job = {
      el,
      box,
      floor: wrap ? 0.3 : Math.min(floor, size) / size,
      natural: 0,
      room: 0,
      tile: !!tile,
      wrap: !!wrap,
      lines: !!lines,
    }
    const fit = () => queueFit(job)

    queueFit(job, true)
    // A face can still land after this, such as a subset for typed preview
    // text. Ask for this name's own face and fit again when it is in.
    if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
      const cs = getComputedStyle(el)
      document.fonts.load(`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, el.textContent)
        .then(() => { if (!job.dead) queueFit(job, true) }, () => {})
    }
    const fonts = typeof document !== 'undefined' ? document.fonts : null
    // A face that arrives after the first measure changes the name's width, so
    // the fit runs again for it. Only a face this name is set in counts.
    const onLoaded = (event) => {
      const faces = event && event.fontfaces
      if (faces && faces.length) {
        const stack = getComputedStyle(el).fontFamily
        if (!faces.some(face => stack.includes(face.family.replace(/^["']|["']$/g, '')))) return
      }
      fit()
    }
    if (fonts) {
      fonts.addEventListener?.('loadingdone', onLoaded)
      if (fonts.ready) fonts.ready.then(fit, () => {})
    }
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    if (ro) ro.observe(box)
    return () => {
      job.dead = true
      pendingFits.delete(job)
      if (fonts) fonts.removeEventListener?.('loadingdone', onLoaded)
      if (ro) ro.disconnect()
    }
  }, [active, label, size, floor, tile, wrap, lines])
  return ref
}

// Set CSS custom properties on a node — the no-inline-styles route for values
// that are genuinely per-item (a family, a weight, a size).
function varsRef(vars) {
  return (el) => {
    if (!el) return
    for (const key of Object.keys(vars)) el.style.setProperty(key, vars[key])
  }
}

// Wait until a family is genuinely painting before revealing text in it.
// Returns true only on a confirmed 'ok'; 'unknown' and 'failed' both keep the
// placeholder up, because both mean "don't show this yet".
//
// `extraWeights` are the cuts a caller is going to PAINT rather than merely
// name — the row ladder's numerals. They have to be in the same css2 request as
// the heading and body weights, because a weight the stylesheet never asked for
// is drawn with the nearest one that did arrive, and a numeral reading 200
// painted in the 400 cut is exactly the fallback-masquerading-as-the-family
// problem this hook exists to prevent.
function useFontReady(font, weight, { defer = true, extraWeights } = {}) {
  const ref = useRef(null)
  // A new array identity on every render would restart the effect on every
  // render, so the weights travel as a stable string and are parsed back inside.
  const extraKey = extraWeights ? extraWeights.join(',') : ''

  // A deferred specimen asks for its face only once it is near the viewport.
  const [near, setNear] = useState(false)
  const extra = extraKey ? extraKey.split(',').map(Number) : []
  const [status, retry] = useFaceStatus(
    font?.family || '',
    font ? [bodyWeight(font), weight, ...extra] : [weight],
    !!font && (!defer || near),
  )

  useEffect(() => {
    if (!font || !defer) return undefined
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') { setNear(true); return undefined }
    const obs = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      obs.disconnect()
      setNear(true)
    }, { rootMargin: '200px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [font, defer])

  return [status === 'ready', ref, status === 'failed', retry]
}

// This tool's dialog plumbing — focus trap, Escape, background scroll lock and
// focus restoration — moved to hooks/useModalDialog.js when the font browser
// needed the same contract. It was the only correct implementation of it in the
// app, so it became the shared one rather than being copied a second time.
const useModal = useModalDialog

const NEED_MORE = 'Pick 1 or 2 more to compare'

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

/* ── The open band ────────────────────────────────────────────────────────── */

// The page's ground, read from the theme the app has set on <html>.
const subscribeGround = (notify) => {
  const observer = new MutationObserver(notify)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}
const readGround = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark')
function useGround() {
  return useSyncExternalStore(subscribeGround, readGround, () => 'dark')
}

// How long a pointer rests on a band before it opens, how long it may be off
// every band before the first one re-opens, and how long the list stays warm
// after one opens (a warm list swaps bands with no wait).
const OPEN_INTENT_MS = 250
const REOPEN_MS = 180
const WARM_MS = 320
const COOL_MS = 600

// Which band is open: the one the pointer rests on, else the one with keyboard
// focus, else the one a tap opened, else the first.
function useOpenBand(firstFamily) {
  const [hot, setHot] = useState('')
  const [focused, setFocused] = useState('')
  const [tapped, setTapped] = useState('')
  const timers = useRef({ intent: 0, leave: 0, warm: 0, cool: 0, isWarm: false })
  useEffect(() => {
    const t = timers.current
    return () => { clearTimeout(t.intent); clearTimeout(t.leave); clearTimeout(t.warm); clearTimeout(t.cool) }
  }, [])
  const enter = useCallback((family) => {
    const t = timers.current
    clearTimeout(t.intent); clearTimeout(t.cool); clearTimeout(t.leave)
    const go = () => {
      setHot(family)
      clearTimeout(t.warm)
      t.warm = setTimeout(() => { t.isWarm = true }, WARM_MS)
    }
    if (t.isWarm) go()
    else t.intent = setTimeout(go, OPEN_INTENT_MS)
  }, [])
  const leave = useCallback(() => {
    const t = timers.current
    clearTimeout(t.intent); clearTimeout(t.cool)
    t.leave = setTimeout(() => setHot(''), REOPEN_MS)
    t.cool = setTimeout(() => { t.isWarm = false }, COOL_MS)
  }, [])
  const focus = useCallback((family) => setFocused(family), [])
  const blur = useCallback(() => setFocused(''), [])
  return { openFamily: hot || focused || tapped || firstFamily || '', enter, leave, focus, blur, tap: setTapped }
}

/* ── Catalogue band ───────────────────────────────────────────────────────── */

// One band per family: the name at band size in its own face, a meta line
// along the bottom, and a pick button on the right. The open band swaps its
// flat fill for the family's strip, so showing it never moves a box.
function GalleryCard({
  font, rank, onOpen, inCompare, onToggleCompare, previewText, nameSize, gridName, floor, tiles, large, phone,
  open, ground, bands, onCopy, onToTray,
}) {
  // No hover on a touch screen or a phone-width window: Copy CSS shows on every row.
  const heading = headingWeight(font)
  // The open band's image fades in once it is in, then holds. It is only asked
  // for when the band first opens (or is about to), so a long list never fetches
  // a strip nobody has seen.
  const backdrop = backdropFor(font.family, font.category, ground)
  const wantsBackdrop = !tiles && open && !!backdrop
  const [backdropSeen, setBackdropSeen] = useState(null)
  useEffect(() => {
    if (!wantsBackdrop || backdropReady(backdrop)) return undefined
    let live = true
    loadBackdrop(backdrop).then(ok => { if (live && ok) setBackdropSeen(backdrop) })
    return () => { live = false }
  }, [wantsBackdrop, backdrop])
  const backdropIn = !tiles && !!backdrop && (backdropSeen === backdrop || backdropReady(backdrop))
  // Once the fade has played, later opens swap with no fade.
  const [faded, setFaded] = useState(false)
  useEffect(() => {
    if (!(open && backdropIn)) return undefined
    const id = setTimeout(() => setFaded(true), 340)
    return () => clearTimeout(id)
  }, [open, backdropIn])
  const body = bodyWeight(font)
  const ladder = useMemo(() => ladderWeights(font.variants), [font.variants])
  const [ready, ref, failed, retry] = useFontReady(font, heading, { extraWeights: ladder })
  const weights = font.variants.length
  const typed = previewText.trim()
  const nameRef = useFitName(
    ready,
    `${typed}|${font.family}`,
    tiles ? gridName : nameSize,
    tiles ? Math.max(18, Math.round(gridName * 0.6)) : floor,
    tiles,
    large,
    phone && !tiles,
  )
  const weightLabel = `${weights} weight${weights === 1 ? '' : 's'}`
  // With the reader's own words in the name, the family name moves to the meta
  // line so it is still on the band.
  const meta = [
    rank != null ? String(rank).padStart(2, '0') : null,
    sentence(catWord(font.category)),
    weightLabel,
  ].filter(Boolean)
  const [copied, setCopied] = useState(false)
  const copyCss = () => {
    const url = getFontImportUrl([{ family: font.family, weights: importWeights(font) }])
    trackFontCopy(font.family)
    Promise.resolve(onCopy?.(`@import url('${url}');\n\nfont-family: ${fontStack(font)};`)).then(ok => {
      if (!ok) return
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }
  const classes = ['fg-card']
  if (inCompare) classes.push('fg-card--comparing')
  if (!tiles && open) classes.push('is-open')
  if (!backdrop) classes.push('fg-card--own-colours')
  if (backdropIn) classes.push('has-backdrop')
  if (faded) classes.push('has-seen')
  if (typed) classes.push('has-label')

  return (
    <article
      className={classes.join(' ')}
      ref={varsRef({
        '--fg-ff': fontStack(font),
        '--fg-fw-h': String(heading),
        '--fg-fw-b': String(body),
        ...(backdropIn ? backdropVars(backdrop) : { '--fg-bgimg': 'none', '--fg-bgimg-m': 'none' }),
      })}
      onMouseEnter={tiles ? undefined : () => bands.enter(font.family)}
      onMouseLeave={tiles ? undefined : bands.leave}
      onFocus={tiles ? undefined : (e) => { if (e.target.matches?.(':focus-visible')) bands.focus(font.family) }}
      onBlur={tiles ? undefined : (e) => { if (!e.currentTarget.contains(e.relatedTarget)) bands.blur() }}
    >
      <button
        type="button"
        className="fg-card-open"
        ref={ref}
        title={font.family}
        onClick={() => { if (!tiles) bands.tap(font.family); onOpen(font) }}
        aria-label={`Open the ${font.family} specimen: ${sentence(catWord(font.category))}, ${weightLabel}`}
      >
        {/* The band is decorative to assistive tech: the button's own label
            already names the family, its category and its weight count, so the
            name, pangram and weights would only say them again. */}
        <span className={ready ? 'fg-card-preview' : `fg-card-preview fg-card-preview--pending${failed ? ' fg-card-preview--failed' : ''}`} aria-hidden="true">
          {ready
            ? <span className="fg-card-name fg-card-sample" ref={nameRef}>{typed || font.family}</span>
            : <span className="fg-card-name fg-card-name--pending">{typed || font.family}</span>}
        </span>
        {typed && <span className="fg-card-label" aria-hidden="true">{font.family}</span>}
        {/* Each part stays on one line, so a narrow tile breaks between them, not inside. */}
        <span className="fg-card-meta" aria-hidden="true">
          {meta.map((part, i) => (
            <Fragment key={part}>
              <span className={rank != null && i === 0 ? 'fg-card-part fg-card-rank' : 'fg-card-part'}>{part}{i < meta.length - 1 && ' ·'}</span>
              {i < meta.length - 1 && ' '}
            </Fragment>
          ))}
        </span>
      </button>
      {failed && (
        <p className="fg-card-fail">
          <span role="status">Font didn&rsquo;t load.</span>
          <button type="button" onClick={retry} aria-label={`Retry loading ${font.family}`}>Retry</button>
        </p>
      )}
      <button
        type="button"
        className={inCompare ? 'fg-card-compare fg-card-compare--on' : 'fg-card-compare'}
        onClick={() => onToggleCompare(font)}
        aria-pressed={inCompare}
        aria-label={inCompare ? `Remove ${font.family} from comparison` : `Add ${font.family} to comparison`}
        data-tip={inCompare ? "Remove from compare" : "Add to compare"}
      >
        <svg className="fg-ico-plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        <svg className="fg-ico-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </button>
      {onToTray && (
        <button type="button" className="fg-card-totray" onClick={onToTray}>Go to compare</button>
      )}
      {!tiles && (
        <button
          type="button"
          className={copied ? 'fg-card-copy ui-ring is-done' : 'fg-card-copy ui-ring'}
          onClick={copyCss}
          aria-label={`Copy CSS for ${font.family}`}
          tabIndex={0}
        >
          {copied ? 'Copied' : 'Copy CSS'}
        </button>
      )}
    </article>
  )
}

// The picked fonts in a phone's bar: every name when they all fit on the line, and
// the first name with "+2" when they do not.
function PickedNames({ fonts, short: alwaysShort }) {
  const ref = useRef(null)
  const [fits, setFits] = useState(true)
  const names = fonts.map(f => f.family).join(', ')
  useLayoutEffect(() => {
    const line = ref.current
    if (!line || alwaysShort) return undefined
    const all = line.querySelector('.fg-compare-tray-all')
    const measure = () => setFits(all.offsetWidth <= line.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    // Also answers a name whose own font arrives late and is wider.
    const ro = new ResizeObserver(measure)
    ro.observe(line)
    ro.observe(all)
    return () => ro.disconnect()
  }, [names, alwaysShort])
  const face = (f) => <span className="fg-compare-tray-name" ref={varsRef({ '--fg-ff': fontStack(f) })}>{f.family}</span>
  const short = alwaysShort || !fits
  return (
    <span className="fg-compare-tray-nm" ref={ref} aria-hidden="true">
      {!alwaysShort && (
        <span className={short ? 'fg-compare-tray-all is-out' : 'fg-compare-tray-all'}>
          {fonts.map((f, i) => <Fragment key={f.family}>{i > 0 && <i>, </i>}{face(f)}</Fragment>)}
        </span>
      )}
      {short && (
        <span className="fg-compare-tray-first">
          {face(fonts[0])}
          {fonts.length > 1 && <i> +{fonts.length - 1}</i>}
        </span>
      )}
    </span>
  )
}

// The first pick button in view, clear of the bars pinned at the top and bottom.
function pickOnScreen() {
  const all = [...document.querySelectorAll('.fg-page .fg-card-compare')]
  return all.find(el => {
    const { left, top, width, height } = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(left + width / 2, top + height / 2))
  }) || all[0]
}

// Says when the reader's own text size is above normal. Its own component, so it
// is measured from the moment the results are on the page.
function LargeTextProbe({ onChange }) {
  const ref = useRef(null)
  const large = useLargeText(ref) !== ''
  useEffect(() => { onChange(large) }, [large, onChange])
  return <span ref={ref} className="fg-text-probe" aria-hidden="true">M</span>
}

// The reserved band geometry, drawn empty. Shown while the catalogue is still
// in flight so the list arrives into a shape the reader has already seen,
// instead of a centred spinner collapsing into a full page.
//
// Four, not a screenful: each is a full band, and a screen of shimmer promises
// more than the first paint can deliver.
function SkeletonRows({ count = 4, vars }) {
  return (
    <div className="fg-grid fg-grid--skeleton" aria-hidden="true" ref={vars}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="fg-skel-row">
          <span className="fg-card-skeleton fg-card-skeleton--sample" />
        </div>
      ))}
    </div>
  )
}

/* ── Compare dialog ────────────────────────────────────────────────────────── */

// A row leaves over this long (opacity and an 8px lift) before it unmounts.
const ROW_LEAVE_MS = 150

function prefersStill() {
  if (typeof document === 'undefined') return true
  const flag = document.documentElement.getAttribute('data-reduced-motion')
  if (flag === 'true') return true
  if (flag === 'false') return false
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function CompareName({ font, large, onOpen }) {
  const ref = useRef(null)
  useWordFit(ref, large, font.family)
  return <button type="button" className="fg-row-name" ref={ref} onClick={() => onOpen(font)}>{font.family}</button>
}

// Specimen rows: one row per face (name and meta, then the sample at the chosen
// size), divided by a hairline. No cards.
function CompareDialog({ large, fonts, onClose, onRemove, onOpen, onCopy, onClear }) {
  const ref = useModal(onClose)
  const [text, setText] = useState('')
  const [size, setSize] = useState(24)
  const [leaving, setLeaving] = useState([])
  const timers = useRef([])

  useEffect(() => {
    fonts.forEach(f => loadFont(f.family, [headingWeight(f), bodyWeight(f)]))
  }, [fonts])

  useEffect(() => {
    const held = timers.current
    return () => held.forEach(clearTimeout)
  }, [])

  const remove = (font) => {
    if (prefersStill()) { onRemove(font); return }
    setLeaving(list => [...list, font.family])
    timers.current.push(setTimeout(() => {
      setLeaving(list => list.filter(f => f !== font.family))
      onRemove(font)
    }, ROW_LEAVE_MS))
  }

  return (
    <div className="fg-overlay" onPointerDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div
        className="fg-compare"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fg-compare-title"
        tabIndex={-1}
        ref={ref}
      >
        <div className="fg-compare-head">
          <h2 className="fg-compare-title" id="fg-compare-title"><span className="fg-compare-title-lead">Comparing </span>{fonts.length} typefaces</h2>
          <div className="fg-compare-head-actions">
            {onClear && <button type="button" className="fg-more-btn ui-ring fg-compare-clear" onClick={onClear}>Clear</button>}
            <button type="button" className="fg-detail-close fg-compare-close" onClick={onClose} aria-label="Close the comparison">
              <CloseIcon />
            </button>
          </div>
        </div>

        <div className="fg-compare-controls">
          <input
            className="fg-compare-input"
            type="text"
            value={text}
            placeholder={large ? 'Your words' : 'Type to preview…'}
            maxLength={60}
            aria-label="Comparison preview text"
            onChange={e => setText(e.target.value)}
          />
          <div className="fg-compare-control">
            <label htmlFor="fg-compare-size">Size</label>
            <input
              id="fg-compare-size"
              type="range"
              min="14"
              max="88"
              value={size}
              onChange={e => setSize(+e.target.value)}
            />
            <span>{size}px</span>
          </div>
        </div>

        <ul className="fg-rows">
          {fonts.map(font => (
            <li
              key={font.family}
              className={leaving.includes(font.family) ? 'fg-row is-leaving' : 'fg-row'}
              ref={varsRef({
                '--fg-ff': fontStack(font),
                '--fg-fw-h': String(headingWeight(font)),
                '--fg-size': `${size}px`,
              })}
            >
              <div className="fg-row-meta">
                <CompareName font={font} large={large} onOpen={onOpen} />
                <span className="fg-row-cat">{sentence(catWord(font.category))} · {font.variants.length} weight{font.variants.length === 1 ? '' : 's'}</span>
              </div>
              <p className="fg-row-sample">{text.trim() || PANGRAM}</p>
              <div className="fg-row-acts">
                <button
                  type="button"
                  className="fg-compare-copy"
                  onClick={() => {
                    trackFontCopy(font.family)
                    onCopy?.(fontImportLine(getFontImportUrl([{ family: font.family, weights: importWeights(font) }])))
                  }}
                >
                  Copy import
                </button>
                <button
                  type="button"
                  className="fg-row-remove"
                  onClick={() => remove(font)}
                  aria-label={`Remove ${font.family} from the comparison`}
                >
                  <CloseIcon />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

// The phone More sheet's Project row: the sample project, opening onto the one
// line that says how to use a project of your own.
function MoreProject() {
  const [open, setOpen] = useState(false)
  return (
    <div className="fg-more-proj">
      <span className="ttb-menu-label">Project</span>
      <button type="button" className="fg-more-proj-row" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <ToolIcon name="swatches" size={16} />
        <span className="fg-more-proj-name">{BRAND}<span className="fg-more-proj-tag"> · Sample</span></span>
        <ToolIcon name="caret-down" size={16} className="fg-more-proj-caret" />
      </button>
      {open && <p className="fg-more-proj-note">Sign in to use your own project</p>}
    </div>
  )
}

/* ── Page ──────────────────────────────────────────────────────────────────── */

export default function FontGallery({ onCopy, toast }) {
  const navigate = useNavigate()
  const mode = useLayoutName()
  const { updateDesign, design } = useProject()
  const { setTheme } = useTheme()
  const { fonts: catalog, status, degraded, online, retry, retrying } = useFontCatalog()

  // Arriving via /create/font-gallery?font=Family (e.g. a deep link) seeds the search
  // so the family is already on screen rather than buried in the grid.
  // Search and category are also written to the address (replace), so a reload
  // or Back returns to them.
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState(() => searchParams.get('q') ?? searchParams.get('font') ?? '')
  const [category, setCategory] = useState(() => {
    const asked = searchParams.get('category')
    return CATS.some(c => c.id === asked) ? asked : 'all'
  })
  useEffect(() => {
    const next = new URLSearchParams(searchParams)
    if (query !== next.get('font')) {
      next.delete('font')
      if (query) next.set('q', query); else next.delete('q')
    }
    if (category === 'all') next.delete('category'); else next.set('category', category)
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true })
  }, [query, category, searchParams, setSearchParams])
  const [style, setStyle] = useState('any')
  const [sort, setSort] = useState('popularity')
  const [previewText, setPreviewText] = useState('')
  // The specimen size is the reader's choice once they make one; until then
  // each layout opens at its own band size.
  const [sizeOverride, setSizeOverride] = useState(null)
  const [page, setPage] = useState(1)
  // THE PAGE RESET, ADJUSTED DURING RENDER RATHER THAN IN AN EFFECT.
  // `useEffect(() => { setPage(1) }, [query, category, sort])` was the third
  // `react-hooks/set-state-in-effect` warning in this file, and the effect shape
  // also meant one committed render of page 3 of the OLD filter's length under
  // the new filter before the reset landed. React's documented answer for
  // "adjust some state when a prop changes" is this: compare, set, and let React
  // re-run the render before it commits anything. IconEmojiLibrary.jsx uses the
  // same pattern for its keep-alive tab set, with the same reasoning.
  const filterKey = `${query}|${category}|${style}|${sort}`
  const [pageKey, setPageKey] = useState(filterKey)
  if (pageKey !== filterKey) {
    setPageKey(filterKey)
    setPage(1)
  }
  const [selected, setSelected] = useState(null)
  const [compare, setCompare] = useStored('vs-font-compare', [], { accept: isCompareList })
  const [showCompare, setShowCompare] = useState(false)
  const [view, setView] = useStored('vs-font-view', 'list', { accept: v => v === 'list' || v === 'grid' })
  const [sheetOpen, setSheetOpen] = useState(false)
  const sentinelRef = useRef(null)

  const compareIds = useMemo(() => new Set(compare.map(f => f.family)), [compare])

  const galleryCatalog = useMemo(() => filterGalleryListTypefaces(catalog), [catalog])
  // Each category's family count, for the Filters sheet's pills.
  const catCounts = useMemo(() => {
    const out = { all: galleryCatalog.length }
    for (const f of galleryCatalog) out[f.category] = (out[f.category] || 0) + 1
    return out
  }, [galleryCatalog])

  // The filtered figures are derived from the catalogue actually on screen, so
  // a degraded fallback list scopes the search honestly rather than quoting the
  // full catalogue's number. Both the count line and the search placeholder
  // follow the category.
  const inCategory = useMemo(
    () => (category === 'all' ? galleryCatalog : galleryCatalog.filter(f => f.category === category)),
    [galleryCatalog, category],
  )
  // The Style filter offers the styles of the chosen category (all of them
  // under "All"); a category with none hides it. A style left over from
  // another category reads as "Any" rather than emptying the list.
  const styleOptions = useMemo(() => {
    const own = FONT_STYLES.filter(s => category === 'all' || s.category === category)
    return own.length ? [{ id: 'any', label: 'Any' }, ...own] : []
  }, [category])
  const activeStyle = styleOptions.some(s => s.id === style) ? style : 'any'
  const styleCounts = useMemo(() => ({ any: inCategory.length, ...fontStyleCounts(inCategory) }), [inCategory])
  const rankOf = useMemo(() => new Map(galleryCatalog.map((f, i) => [f.family, i + 1])), [galleryCatalog])
  const catPhrase = category === 'all' ? '' : `${catWord(category)} `
  const searchPlaceholder = inCategory.length
    ? `Search ${inCategory.length.toLocaleString()} ${catPhrase}${inCategory.length === 1 ? 'family' : 'families'}`
    : 'Search families'

  const filtered = useMemo(() => {
    let out = galleryCatalog
    if (query.trim()) out = out.filter(f => familyMatches(f.family, query))
    if (category !== 'all') out = out.filter(f => f.category === category)
    if (activeStyle !== 'any') out = out.filter(f => matchesFontStyle(f, activeStyle))
    if (sort === 'alphabetical') out = [...out].sort((a, b) => a.family.localeCompare(b.family))
    else if (sort === 'weights') out = [...out].sort((a, b) => b.variants.length - a.variants.length)
    return out
  }, [galleryCatalog, query, category, activeStyle, sort])

  const paged = useMemo(() => filtered.slice(0, page * PAGE_SIZE), [filtered, page])
  const hasMore = paged.length < filtered.length
  const ground = useGround()
  const openBand = useOpenBand(paged[0]?.family)
  const bandHandlers = useMemo(
    () => ({ enter: openBand.enter, leave: openBand.leave, focus: openBand.focus, blur: openBand.blur, tap: openBand.tap }),
    [openBand.enter, openBand.leave, openBand.focus, openBand.blur, openBand.tap],
  )

  // Infinite scroll, with an explicit button underneath as the keyboard route —
  // an observer alone strands anyone who never scrolls with a pointer.
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasMore) return undefined
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setPage(p => (p < AUTO_PAGES ? p + 1 : p))
    }, { rootMargin: '400px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [hasMore, paged.length])

  const toggleCompare = useCallback((font) => {
    setCompare(prev => {
      if (prev.some(f => f.family === font.family)) return prev.filter(f => f.family !== font.family)
      if (prev.length >= MAX_COMPARE) {
        toast?.(`You can compare ${MAX_COMPARE} fonts at a time.`, 'warning')
        return prev
      }
      return [...prev, font]
    })
  }, [toast, setCompare])

  const compareFromDetail = useCallback((font) => {
    toggleCompare(font)
    setSelected(null)
  }, [toggleCompare])

  // Hand-offs. Both carry the CURRENT selection into the destination, so the
  // next tool never opens empty, and both also write the choice into the
  // project kit so a reload keeps it.
  const sendToPair = useCallback((heading, body) => {
    const draft = {
      heading: { family: heading.family, weight: headingWeight(heading), category: heading.category },
      body: body ? { family: body.family, weight: bodyWeight(body), category: body.category } : null,
    }
    updateDesign(pickFonts(design, {
      heading: draft.heading,
      ...(draft.body ? { body: draft.body } : {}),
    }))
    if (!setPairDraft(draft)) { toast?.('Couldn’t carry that selection over. Try again.', 'error'); return }
    setSelected(null)
    navigate('/create/font-pair')
  }, [design, navigate, updateDesign, toast])

  const sendToScale = useCallback((font) => {
    const draft = {
      heading: { family: font.family, weight: headingWeight(font), category: font.category },
      body: { family: font.family, weight: bodyWeight(font), category: font.category },
    }
    updateDesign(pickFonts(design, draft))
    if (!setScaleDraft(draft)) { toast?.('Couldn’t carry that selection over. Try again.', 'error'); return }
    setSelected(null)
    navigate('/create/type-scale')
  }, [design, navigate, updateDesign, toast])

  // "Use as body" writes the body slot of the project's fonts, the same write
  // the switcher reads, and hands back the slot it replaced so the sheet can
  // undo it. The heading slot is left alone.
  const setAsBody = useCallback((font) => {
    const before = design?.fonts?.body ? { body: design.fonts.body, picked: design.source?.picked } : null
    updateDesign(pickFonts(design, { body: { family: font.family, weight: bodyWeight(font), category: font.category } }))
    return before
  }, [design, updateDesign])
  const undoBody = useCallback((before) => {
    if (before) updateDesign({ fonts: { body: before.body }, source: { picked: before.picked } })
  }, [updateDesign])

  const ready = status !== 'loading'

  // A new search or filter starts from its first result: further down the page,
  // the best matches would sit above the screen, behind the pinned search. The
  // Filters sheet pins the page while it is open, so its choices wait for it to
  // close; a passive effect here runs after the sheet has let go.
  const resultsRef = useRef(null)
  const listKey = `${query.trim()}|${category}|${style}|${sort}`
  const shownKey = useRef(listKey)
  useEffect(() => {
    if (sheetOpen || shownKey.current === listKey) return
    shownKey.current = listKey
    const toFirst = () => {
      const el = resultsRef.current
      if (!el) return
      const clear = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
      if (el.getBoundingClientRect().top < clear) el.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
    // On a phone, closing the sheet also steps history back, and the browser
    // then restores the old scroll position; the next frame is after that.
    whenSettled(() => { toFirst(); requestAnimationFrame(toFirst) })
  }, [listKey, sheetOpen])

  // The switcher's two answers: the project's own faces, or the sample pair the
  // other two tools open on. The faces are loaded so the switcher paints in them.
  const switchHeading = ownFont(design, 'heading') || SAMPLE_HEADING
  const switchBody = ownFont(design, 'body') || SAMPLE_BODY
  useEffect(() => {
    loadFont(switchHeading.family, [switchHeading.weight])
    loadFont(switchBody.family, [switchBody.weight])
  }, [switchHeading.family, switchHeading.weight, switchBody.family, switchBody.weight])

  // Once the page is idle the rest of the ground's strips come in one at a
  // time, the first band's kind first, so a hover never meets a blank band and
  // a phone on a slow link never has several in flight. Switching ground
  // restarts it with the other set.
  const firstCategory = paged[0]?.category
  useEffect(() => {
    if (!ready) return undefined
    const dark = ground === 'light' ? 'light' : 'dark'
    const urls = [...new Set([
      ...(firstCategory ? backdropUrls(dark, backdropKind(firstCategory)) : []),
      ...backdropUrls(dark),
    ])]
    let stopped = false
    const start = () => { loadBackdropsInTurn(urls, () => stopped) }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(start)
      return () => { stopped = true; window.cancelIdleCallback(id) }
    }
    const id = setTimeout(start, 1200)
    return () => { stopped = true; clearTimeout(id) }
  }, [ready, ground, firstCategory])

  const [largeText, setLargeText] = useState(false)
  // Above-normal text on a phone: rows, bars and dialogs grow and wrap (`fg-page--large`).
  const large = largeText && mode === 'phone'
  // On a wider screen only the rows, the tiles and the font window's foot need to grow.
  const largeClass = large ? ' fg-page--large' : largeText ? ' fg-page--large-wide' : ''

  // Large text and a keyboard leave a strip of the screen. While the search field has focus,
  // the title row and the count scroll away and the first result sits right under the field.
  // Tapping the field from far down the list keeps the place; typing goes to the first result.
  const toFirstCard = (keepPlace) => {
    const bar = document.querySelector('.fg-page .fg-bar2--phone')
    const first = resultsRef.current?.querySelector('.fg-card')
    if (!bar || !first || !bar.contains(document.activeElement)) return
    const pinned = parseFloat(getComputedStyle(bar).top) + bar.offsetHeight
    const top = first.getBoundingClientRect().top - pinned
    if (keepPlace && top < 0) return
    window.scrollBy({ top, behavior: 'instant' })
  }
  useEffect(() => {
    if (!large) return undefined
    const id = requestAnimationFrame(() => requestAnimationFrame(() => toFirstCard()))
    return () => cancelAnimationFrame(id)
  }, [large, query])

  // A keyboard shrinks the window. The results keep the full window's height, so when it
  // closes the page is still long enough to stay where it is.
  useEffect(() => {
    if (!large) return undefined
    const root = document.documentElement
    let width = 0
    let tallest = 0
    const measure = () => {
      if (window.innerWidth !== width) { width = window.innerWidth; tallest = 0 }
      tallest = Math.max(tallest, window.innerHeight)
      root.style.setProperty('--fg-window-h', `${tallest}px`)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => { window.removeEventListener('resize', measure); root.style.removeProperty('--fg-window-h') }
  }, [large])

  // The tray is a bar fixed to the foot of the screen (on the tab bar at 390).
  // Toasts and the feedback button read this class to ride above it. A phone and
  // a tablet only show it once there is something to compare.
  const trayShown = compare.length > 0 && !showCompare
  // On a phone the next step takes the count's line, so neither is cut beside Clear.
  const hintUnder = mode === 'phone' && !large && compare.length < 2
  const pickedLine = `${compare.length} of ${MAX_COMPARE} picked`
  useEffect(() => {
    if (!trayShown) return undefined
    const root = document.documentElement
    root.classList.add('fg-tray')
    return () => root.classList.remove('fg-tray')
  }, [trayShown])
  // The bar comes after every row in the page, so the font just picked offers a way
  // straight to it, and Escape goes back to that font.
  // A search or filter can hide that font, and then the first one shown has it.
  const newest = compare[compare.length - 1]?.family
  const toTrayFrom = trayShown && compare.length >= 2
    ? (paged.some(f => f.family === newest) ? newest : paged[0]?.family)
    : null
  const toTray = useCallback(() => { document.querySelector('.fg-compare-tray .fg-dock-ink')?.focus() }, [])
  const leaveTray = (e) => {
    const back = e.key === 'Escape' && document.querySelector('.fg-card-totray')
    if (!back) return
    e.stopPropagation()
    back.focus()
  }
  // The bar is off the page while the Compare window is open, so the window has no
  // button to hand focus back to. Once the bar is back, its button takes it: also
  // when a font was opened from the window and then closed.
  const comparedRef = useRef(false)
  useEffect(() => {
    if (showCompare) { comparedRef.current = true; return undefined }
    if (!comparedRef.current || selected) return undefined
    const id = requestAnimationFrame(() => {
      comparedRef.current = false
      const next = document.querySelector('.fg-compare-tray .fg-dock-ink')
        || document.querySelector('.fg-compare-tray button')
        || pickOnScreen()
      next?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(id)
  }, [showCompare, selected])
  // Taking a font out of the bar takes its button too. Focus goes to the next font's
  // cross, and a keyboard with nothing left in the bar goes to that font's card.
  const focusAfterRemoving = (event, family, at) => {
    const byKeyboard = event.detail === 0
    requestAnimationFrame(() => {
      const crosses = document.querySelectorAll('.fg-compare-chip-x')
      if (crosses.length) { crosses[Math.min(at, crosses.length - 1)].focus(); return }
      if (!byKeyboard) return
      const open = document.querySelector(`.fg-card-open[title="${CSS.escape(family)}"]`)
      const card = open?.closest('.fg-card') || document.querySelector('.fg-page .fg-card')
      card?.querySelector('.fg-card-compare')?.focus()
    })
  }
  // With large text the bar is as tall as its words, so everything that clears it is
  // told the real height.
  const trayRef = useRef(null)
  useEffect(() => {
    const el = trayRef.current
    if (!trayShown || !largeText || !el || typeof ResizeObserver === 'undefined') return undefined
    const root = document.documentElement
    const ro = new ResizeObserver(() => root.style.setProperty('--fg-tray-h', `${el.offsetHeight}px`))
    ro.observe(el)
    return () => { ro.disconnect(); root.style.removeProperty('--fg-tray-h') }
  }, [trayShown, largeText])

  const tiles = view === 'grid'
  // The sheet is a phone and tablet surface, so growing to the wide layout closes it.
  if (mode === 'wide' && sheetOpen) setSheetOpen(false)
  const sheetShown = sheetOpen && mode !== 'wide'
  // How many of the sheet's choices are off their defaults: the badge on the
  // Filters button. Preview text and the view show in the page itself.
  const filtersOn = (category !== 'all' ? 1 : 0) + (activeStyle !== 'any' ? 1 : 0) + (sort !== 'popularity' ? 1 : 0) + (sizeOverride !== null ? 1 : 0)
  // The empty state clears what narrows the list (search and category); the
  // sheet's own Clear puts back the sheet's controls and leaves the search alone.
  const clearFilters = () => { setQuery(''); setCategory('all'); setStyle('any') }
  const sheetDirty = category !== 'all' || activeStyle !== 'any' || sort !== 'popularity' || sizeOverride !== null || view !== 'list' || previewText !== ''
  const clearSheet = () => {
    setCategory('all')
    setStyle('any')
    setSort('popularity')
    setSizeOverride(null)
    setView('list')
    setPreviewText('')
  }

  // A phone's own text size: the rows give the small line a place of its own.
  const layout = LAYOUTS[mode]
  const nameSize = sizeOverride ?? layout.name
  const floor = Math.min(layout.floor, nameSize)
  const band = layout.band(nameSize)
  // The grid name follows the same Size choice, scaled to its cell.
  const gridName = Math.max(16, Math.round(nameSize * layout.grid / layout.name))
  const bandVars = varsRef({ '--fg-name': `${nameSize}px`, '--fg-band': `${band}px`, '--fg-gname': `${gridName}px` })

  // The wide toolbar has room for a menu that reads "Size 96"; a tablet and a
  // phone set the size with the slider in the Filters sheet.
  const sizeSelect = (
    <ToolSelect
      label="Size"
      ariaLabel="Specimen size"
      value={nameSize}
      options={SIZE_CHOICES.map(n => ({ value: n, label: String(n) }))}
      onChange={v => setSizeOverride(Number(v))}
    />
  )
  const categoryPills = (
    <ToolPills
      label="Filter by category"
      className="fg-cats"
      options={CATS.map(c => ({ value: c.id, label: c.label }))}
      value={category}
      onChange={setCategory}
    />
  )
  const styleSelect = (
    <ToolSelect
      label="Style"
      ariaLabel="Filter by style"
      value={activeStyle}
      options={styleOptions.map(s => ({ value: s.id, label: s.label }))}
      onChange={setStyle}
      disabled={!ready}
    />
  )
  const sortSelect = (
    <ToolSelect
      label="Sort"
      ariaLabel="Sort families"
      value={sort}
      options={SORTS.map(s => ({ value: s.id, label: s.label }))}
      onChange={setSort}
      disabled={!ready}
    />
  )
  const searchField = (
    <LibrarySearch
      className="fg-search"
      value={query}
      onChange={setQuery}
      placeholder={largeText ? 'Search fonts' : searchPlaceholder}
      label="Search font families"
    />
  )
  // `true` is the Filters sheet's own label; 'row' is the short "Preview" tag the
  // second toolbar row draws before the field (the input keeps its full aria-label).
  const previewField = (labelled) => (
    <label className={labelled === true ? 'fg-preview-field fg-preview-field--labelled' : 'fg-preview-field'}>
      {labelled === true && <span className="fg-preview-k">Preview text</span>}
      {labelled === 'row' && <span className="fg-preview-k" aria-hidden="true">Preview</span>}
      <input
        type="text"
        value={previewText}
        maxLength={72}
        spellCheck="false"
        placeholder={largeText ? 'Your words' : 'Type your own words'}
        aria-label={labelled === true ? undefined : 'Preview text'}
        onChange={e => setPreviewText(e.target.value)}
      />
    </label>
  )
  const pairLink = (
    <ToolButton as={NavLink} to="/create/font-pair" variant="accent" icon="caret-right" className="fg-pair-link">
      Build a font pair
    </ToolButton>
  )
  const viewToggle = <ViewToggle view={view} onChange={setView} />
  const filtersButton = (
    <ToolButton
      className="fg-filt"
      icon="sliders-horizontal"
      iconSize={18}
      onClick={() => setSheetOpen(true)}
      disabled={!ready}
      aria-haspopup="dialog"
      aria-expanded={sheetShown}
      aria-label={filtersOn > 0 ? `Filters, ${filtersOn} on` : 'Filters'}
      title="Filters"
    >
      <span className="fg-filt-word">Filters</span>
      {filtersOn > 0 && <span className="fg-filt-badge" aria-hidden="true">{filtersOn}</span>}
    </ToolButton>
  )
  // The phone's category chips: one scrolling row beside Filters, as the board
  // draws it. The tablet and wide layouts keep the pills on the toolbar.
  const categoryChips = (
    <div className="fg-chips" role="group" aria-label="Filter by category">
      {CATS.map(c => (
        <button
          key={c.id}
          type="button"
          className="fg-chip"
          aria-pressed={category === c.id}
          onClick={() => setCategory(c.id)}
        >
          {c.label}
        </button>
      ))}
    </div>
  )
  // The onward link is the first thing to fold into More.
  const pairItem = {
    id: 'pair',
    priority: 0,
    render: () => pairLink,
    menu: { label: 'Build a font pair', icon: 'caret-right', onSelect: () => navigate('/create/font-pair') },
  }
  const categoryItem = { id: 'category', priority: 5, render: () => categoryPills, menu: () => categoryPills }

  // The shared type-tools bar leads every layout; the ground control is its
  // Dark/Light pair and drives the app theme, which is what the bands follow.
  const bar = typeToolsBarItems({
    current: 'gallery',
    heading: switchHeading,
    body: switchBody,
    scale: ownTypeScale(design)?.ratio || 1.618,
    headingStack: fontStack(switchHeading),
    bodyStack: fontStack(switchBody),
    projectName: '',
    ground: ground === 'light' ? 'l' : 'd',
    onGround: g => setTheme(g === 'l' ? 'light' : 'dark'),
  })
  const groundItem = bar.find(it => it.id === 'ttb-ground')
  const barLead = bar.filter(it => it !== groundItem)

  // One item set per layout. A row never wraps: whatever does not fit goes into
  // that row's overflow menu, lowest priority first.
  //   wide    two rows. The tool bar (it scrolls away) carries Back, the project
  //           chip, the switcher, the ground and the view toggle. The sticky
  //           second row carries category, search, preview text, Sort, Size and
  //           the onward link; Size leaves it first, then Sort, then the preview.
  //   tablet  category pills and Filters on the row; search and the view toggle
  //           sit on a second row
  //   phone   search and Filters on a second row; the rest is in the Filters
  //           sheet
  let items
  let rowItems = null
  if (mode === 'wide') {
    items = [
      ...barLead,
      { ...groundItem, align: 'end' },
      { id: 'view', priority: 3, render: () => viewToggle, menu: () => viewToggle },
    ]
    rowItems = [
      categoryItem,
      { id: 'search', priority: 4, render: () => searchField, menu: () => searchField },
      { id: 'preview', priority: 3, render: () => previewField('row'), menu: () => previewField(true) },
      ...(styleOptions.length ? [{ id: 'style', priority: 2, measure: activeStyle, render: () => styleSelect, menu: () => styleSelect }] : []),
      { id: 'sort', priority: 2, measure: sort, render: () => sortSelect, menu: () => sortSelect },
      { id: 'size', priority: 1, measure: nameSize, render: () => sizeSelect, menu: () => sizeSelect },
      { ...pairItem, align: 'end' },
    ]
  } else if (mode === 'tablet') {
    // Filters is the only way to Sort, Size and Preview text on a tablet, so it
    // outranks the pills and the ground. The row is too short for its word at the
    // narrow end (see .fg-filt-word), and the count badge changes its width, so
    // `measure` folds again when it does. Its overflow entry opens the same sheet.
    items = [
      ...barLead,
      categoryItem,
      {
        id: 'filters',
        priority: 10,
        align: 'end',
        measure: filtersOn,
        render: () => filtersButton,
        menu: {
          label: 'Filters',
          icon: 'sliders-horizontal',
          hint: filtersOn > 0 ? `${filtersOn} on` : undefined,
          disabled: !ready,
          onSelect: () => setSheetOpen(true),
        },
      },
      { ...groundItem, align: 'end' },
    ]
  } else {
    // The phone's More sheet: Project, Specimen ground, View (the ground is the
    // bar's own item). Overflow-only items keep the order they are listed in.
    items = [
      { id: 'project', inline: false, menu: () => <MoreProject /> },
      ...bar,
      {
        id: 'view',
        inline: false,
        menu: () => (
          <div className="ttb-menu-ground">
            <span className="ttb-menu-label">View</span>
            <div className="ttb-seg ttb-seg--full" role="group" aria-label="View">
              {[['list', 'List'], ['grid', 'Grid']].map(([id, label]) => (
                <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>
              ))}
            </div>
          </div>
        ),
      },
    ]
  }

  // The wide layout's sticky second row. It is a toolbar of its own, so it
  // measures and folds on its own; it has no title and no feedback entry (the
  // tool bar above owns both).
  const row2 = rowItems && (
    <ToolToolbar className="fg-row2" back={false} items={rowItems} overflowLabel="Filters" overflowIcon="sliders-horizontal" feedback={false} />
  )

  // The tablet and phone second row, below the sticky bar, for the layouts that
  // cannot fit search on the first. It never wraps either.
  const bar2 = mode === 'wide' ? null : mode === 'phone' ? (
    <>
      {/* The chip row is a direct child of the page so it can stay under the
          nav while the list scrolls; inside the search row it would unstick
          where that row ends. */}
      <div className="fg-chiprow">
        {categoryChips}
        {filtersButton}
      </div>
      <div className="fg-bar2 fg-bar2--phone" onFocus={large ? () => toFirstCard(true) : undefined}>{searchField}</div>
    </>
  ) : (
    <div className="fg-bar2">
      {searchField}
      {mode === 'tablet' && viewToggle}
      {mode === 'tablet' && pairLink}
    </div>
  )

  // The layout, the fields and the band geometry are withheld from nothing
  // while the catalogue resolves; only the filters wait, so half-working
  // filters never run over an empty list.
  if (!ready) {
    return (
      <ToolLayout className={`fg-page lib-surface${tiles ? ' fg-page--grid' : ''}${largeClass}${large && query ? ' fg-page--searching' : ''}`} title="Font Gallery" titleId="fg-title" showTitle back={false} items={items} overflowLabel="More" feedback={mode !== 'phone'}>
        {row2}
        {bar2}
        <FontCatalogLoading label="Opening the Font Gallery" />
        <SkeletonRows vars={bandVars} />
      </ToolLayout>
    )
  }

  const noun = filtered.length === 1 ? 'family' : 'families'
  const query1 = query.trim()
  const countText = `${filtered.length.toLocaleString()} ${catPhrase}${noun}`
    + `${query1 ? ` ${filtered.length === 1 ? 'matches' : 'match'} “${query1}”` : ''}`
    + `${sort === 'popularity' ? ', most popular first' : ''}`

  return (
    <ToolLayout className={`fg-page lib-surface${tiles ? ' fg-page--grid' : ''}${largeClass}${large && query ? ' fg-page--searching' : ''}`} title="Font Gallery" titleId="fg-title" showTitle back={false} items={items} overflowLabel="More" feedback={mode !== 'phone'}>
      {row2}
      <FontCatalogNotice
        online={online}
        degraded={degraded}
        onRetry={retry}
        retrying={retrying}
        count={galleryCatalog.length}
      />

      {bar2}

      {/* The results are a region named by the live count line, so it stays
          in the landmark list in the empty state too. */}
      <section className={tiles ? 'fg-results fg-results--tiles' : large ? 'fg-results fg-results--large' : 'fg-results'} aria-labelledby="fg-count" ref={(el) => { resultsRef.current = el; bandVars(el) }}>
        <LargeTextProbe onChange={setLargeText} />
        <p className="fg-count" id="fg-count" aria-live="polite">{countText}</p>

        {filtered.length === 0 ? (
          <LibraryEmpty
            className="fg-empty"
            title={query.trim() ? `No families match “${query.trim()}”.` : 'No families match those filters.'}
            clearLabel={clearLabel(query, category !== 'all' || activeStyle !== 'any')}
            onClear={(event) => {
              clearFilters()
              focusAfterReset(event, { field: '.fg-search input', landing: '#fg-count' })
            }}
          />
        ) : (
          <>
            <div className={tiles ? 'fg-grid fg-grid--tiles' : 'fg-grid'}>
              {paged.map(font => (
                <GalleryCard
                  key={font.family}
                  font={font}
                  rank={sort === 'popularity' ? rankOf.get(font.family) : null}
                  onOpen={setSelected}
                  inCompare={compareIds.has(font.family)}
                  onToggleCompare={toggleCompare}
                  previewText={previewText}
                  nameSize={nameSize}
                  gridName={gridName}
                  floor={floor}
                  tiles={tiles}
                  large={largeText}
                  phone={mode === 'phone'}
                  open={openBand.openFamily === font.family}
                  ground={ground}
                  bands={bandHandlers}
                  onCopy={onCopy}
                  onToTray={font.family === toTrayFrom ? toTray : undefined}
                />
              ))}
            </div>

            {hasMore && (
              <>
                <div ref={sentinelRef} className="fg-sentinel" aria-hidden="true" />
                <div className="fg-more">
                  <button type="button" className="fg-more-btn ui-ring" onClick={() => setPage(p => p + 1)}>
                    Show more families ({(filtered.length - paged.length).toLocaleString()} left)
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </section>

      {trayShown && (
        <div className={mode === 'wide' ? 'fg-compare-tray' : 'fg-compare-tray fg-compare-tray--names'} ref={trayRef} onKeyDown={leaveTray} role="region" aria-label="Comparison" aria-live="polite">
          {mode === 'wide' ? (
            <>
              <div className="fg-compare-tray-chips">
                {compare.map((f, i) => (
                  <span key={f.family} className="fg-compare-chip" ref={varsRef({ '--fg-ff': fontStack(f) })}>
                    <span className="fg-compare-chip-name">{f.family}</span>
                    <button
                      type="button"
                      className="fg-compare-chip-x"
                      onClick={(e) => { toggleCompare(f); focusAfterRemoving(e, f.family, i) }}
                      aria-label={`Remove ${f.family} from comparison`}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </span>
                ))}
              </div>
              <span className="fg-compare-tray-status">{compare.length < 2 ? NEED_MORE : pickedLine}</span>
            </>
          ) : (
            <>
              <p className="fg-compare-tray-names">
                <span className="sr-only">Comparing {compare.map(f => f.family).join(', ')}. </span>
                {mode === 'phone' ? <PickedNames fonts={compare} short={large} /> : (
                  <span className="fg-compare-tray-nm" aria-hidden="true">
                    {compare.map((f, i) => (
                      <span key={f.family}>
                        <span className="fg-compare-tray-name" ref={varsRef({ '--fg-ff': fontStack(f) })}>{f.family}</span>
                        {i < compare.length - 1 && <i>, </i>}
                      </span>
                    ))}
                  </span>
                )}
                <span className="fg-compare-tray-ct">{hintUnder ? NEED_MORE : pickedLine}</span>
              </p>
              {compare.length < 2 && !hintUnder && <p className="fg-compare-tray-hint">{NEED_MORE}</p>}
            </>
          )}
          <div className="fg-compare-tray-actions">
            <button type="button" className="fg-more-btn ui-ring fg-dock-ghost" onClick={(e) => { setCompare([]); focusAfterRemoving(e, newest, 0) }}>Clear</button>
            {compare.length >= 2 && (
              <button type="button" className="fg-more-btn fg-dock-ink" onClick={() => setShowCompare(true)}>
                Compare {compare.length}
              </button>
            )}
          </div>
        </div>
      )}

      {showCompare && compare.length >= 2 && (
        <CompareDialog
          large={large}
          fonts={compare}
          onClose={() => setShowCompare(false)}
          onRemove={(f) => {
            const next = compare.filter(c => c.family !== f.family)
            setCompare(next)
            if (next.length < 2) setShowCompare(false)
          }}
          onOpen={(f) => { setShowCompare(false); setSelected(f) }}
          onCopy={onCopy}
          onClear={mode === 'wide' ? undefined : () => { setCompare([]); setShowCompare(false) }}
        />
      )}

      {sheetShown && (
        <FiltersSheet
          onClose={() => setSheetOpen(false)}
          cats={CATS}
          category={category}
          onCategory={setCategory}
          sorts={SORTS}
          sort={sort}
          onSort={setSort}
          size={nameSize}
          sizeMin={SIZE_MIN}
          sizeMax={SIZE_MAX}
          onSize={setSizeOverride}
          view={view}
          onView={setView}
          previewText={previewText}
          onPreviewText={setPreviewText}
          counts={catCounts}
          styles={styleOptions}
          style={activeStyle}
          onStyle={setStyle}
          styleCounts={styleCounts}
          ground={ground === 'light' ? 'l' : 'd'}
          onGround={g => setTheme(g === 'l' ? 'light' : 'dark')}
          count={filtered.length}
          canClear={sheetDirty}
          onClear={clearSheet}
          previewFirst={mode === 'phone'} large={large}
        />
      )}

      {selected && (
        <FontDetailDialog
          large={large}
          font={selected}
          previewText={previewText}
          categoryLabel={sentence(catWord(selected.category))}
          layout={mode}
          backdrop={mode === 'phone' ? backdropFor(selected.family, selected.category, ground) : null}
          onClose={() => setSelected(null)}
          onCopy={onCopy}
          onCompare={compareFromDetail}
          inCompare={compareIds.has(selected.family)}
          onSendToPair={sendToPair}
          onSendToScale={sendToScale}
          onUseBody={setAsBody}
          onUndoBody={undoBody}
        />
      )}
    </ToolLayout>
  )
}
