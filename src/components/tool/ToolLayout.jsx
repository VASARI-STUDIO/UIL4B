// THE TOOL PATTERN — the App design.
//
// A tool page has NO big page title. It is:
//   1. a sticky tool toolbar — back button, the tool's name as a 15px/560
//      label, the tool's own actions, and ONE primary on the right;
//   2. a body, usually a `1fr / 336px` grid: the work on the left and ONE card
//      of hairline-separated sections on the right (never a card
//      inside a card), collapsing to one column at 900px.
//
// On a phone (below 768px) the primary leaves the toolbar for a bar fixed to the
// foot of the screen (ToolLayout renders it as `.tl-dock`), where a thumb
// reaches it. The toolbar keeps the back button, the name and the actions.
//
// THE TOOLBAR NEVER WRAPS, AT ANY WIDTH. ToolToolbar measures
// the row and moves the actions that do not fit into an overflow ("More", or
// whatever the tool calls it): a popover under the button from 768px, a bottom
// sheet below it. The back button (unless a tool makes it an item), the label
// and the primary always stay on the row. Actions leave lowest `priority`
// first, and among equals from the end of the row, so the row keeps its order.
//
// Accessibility contract:
//   · the toolbar label IS the page's h1 (visually 15px). `showTitle={false}`
//     keeps it in the document as `sr-only` for a tool whose drawn toolbar has
//     no label (the palette builder);
//   · the page's <main> belongs to CreateTool; ToolLayout never renders one;
//   · the side panel is an <aside> named by `label`;
//   · the overflow button carries aria-haspopup/expanded/controls; its panel
//     is a labelled dialog that takes focus, closes on Escape (focus returns
//     to the button), on a press outside, and on tabbing past either end.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import usePopover from '../../hooks/usePopover'
import useToolSheet from '../../hooks/useToolSheet'
import useSlideIndicator from '../../hooks/useSlideIndicator'
import { backState, backTarget, readOrigin } from '../../utils/navOrigin'
import { requestFeedbackDialog } from '../../utils/errorReport'
import { lockScroll } from '../../utils/scrollLock'
import { snapToTarget, stepFromKey } from '../../utils/sliderKeys'
import { installTipClamp } from '../../utils/tipClamp'
import ToolIcon from './ToolIcon'
import MenuSelect from './MenuSelect'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import '../../styles/pages/tool-layout.css'

const cx = (...parts) => parts.filter(Boolean).join(' ')

// Where focus lands when the More menu opens: the first usable item row, or the first
// control inside a custom item. Never the phone sheet's Close button ahead of the list.
// The arrow keys, Home and End visit menu items only; the sheet's Close stays a Tab stop.
const ARROW_STOPS = '[data-tl-menu-item], [data-tl-menu-item] *'
const FIRST_MENU_CONTROL ='button[data-tl-menu-item]:not([disabled]):not([aria-disabled="true"]), [data-tl-menu-item] :is(button, a[href], input, select, textarea, [tabindex]):not([disabled]):not([tabindex="-1"])'
const PHONE = '(max-width: 767px)'

function useMedia(query) {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false)
  const [match, setMatch] = useState(get)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [query])
  return match
}

// The root's class list as state: the brand kit walkthrough sets `bkit-on`
// on <html> from outside React.
function useRootClass(name) {
  const read = () => typeof document !== 'undefined' && document.documentElement.classList.contains(name)
  const [on, setOn] = useState(read)
  useEffect(() => {
    const root = document.documentElement
    const sync = () => setOn(root.classList.contains(name))
    sync()
    if (typeof MutationObserver === 'undefined') return undefined
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [name])
  return on
}

// Whether a control that opens the on-screen keyboard has focus.
const TEXT_INPUT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number'])
function isTextEntry(el) {
  if (!el || el.nodeType !== 1) return false
  if (el.isContentEditable) return true
  if (el.tagName === 'TEXTAREA') return !el.readOnly
  if (el.tagName !== 'INPUT') return false
  return TEXT_INPUT_TYPES.has((el.getAttribute('type') || 'text').toLowerCase()) && !el.readOnly
}

// How much shorter the visual viewport must get, against the tallest it has
// been at this width, before it counts as a keyboard rather than browser chrome
// sliding away (the URL bar is under 100px).
const KEYBOARD_MIN_PX = 120

// True while the phone keyboard is up. The visual viewport shrinks for it, and
// pinch-zoom shrinks it too, so heights are compared in layout pixels
// (height x scale). A browser without visualViewport falls back to focus in a
// text field. Does nothing unless `active`.
function useKeyboardOpen(active) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!active) return undefined
    const vv = window.visualViewport
    if (vv) {
      let base = 0
      let baseW = 0
      const update = () => {
        const w = vv.width * vv.scale
        const h = vv.height * vv.scale
        // A different width is a rotation or a window resize: start the baseline over.
        if (Math.abs(w - baseW) > 1) { baseW = w; base = 0 }
        base = Math.max(base, h, window.innerHeight)
        setOpen(base - h > KEYBOARD_MIN_PX)
      }
      update()
      vv.addEventListener('resize', update)
      return () => vv.removeEventListener('resize', update)
    }
    const onIn = (e) => setOpen(isTextEntry(e.target))
    const onOut = () => setOpen(false)
    onIn({ target: document.activeElement })
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [active])
  return active && open
}

// ── ToolLayout ────────────────────────────────────────────────────────────
// props:
//   className  page root class; the page sheet scopes every rule under it
//   title, titleId, showTitle, back, items, primary, overflowLabel,
//   overflowIcon — passed straight to ToolToolbar (see below)
//   bleed      true → the body has no padding (a board that runs edge to edge)
//   children   the body
//   ...rest    spread onto the root (data-* instrumentation, etc.)
//
// Below 768px the `primary` moves from the toolbar into `.tl-dock`, a bar fixed
// to the foot of the screen (above the phone tab bar when there is one). While
// it shows, the root carries `tl--docked` and <html> carries `has-tool-dock`, so
// the body, toasts and floating buttons all clear it. It steps aside, still
// mounted, while the keyboard is up, and the primary stays in the toolbar while
// the brand kit walkthrough owns the foot of the screen.
export function ToolLayout({
  className, title, titleId, showTitle = true, back, items, primary, overflowLabel, overflowIcon,
  feedback, bleed = false, onOverflowOpenChange, children, ...rest
}) {
  const phone = useMedia(PHONE)
  const walkthrough = useRootClass('bkit-on')
  const docked = phone && !walkthrough && !!primary
  const keyboard = useKeyboardOpen(docked)
  const dockShown = docked && !keyboard
  useEffect(() => {
    if (!dockShown) return undefined
    const root = document.documentElement
    root.classList.add('has-tool-dock')
    return () => root.classList.remove('has-tool-dock')
  }, [dockShown])
  // Visible tooltips on icon-only controls stay inside the screen and clear of the dock.
  useEffect(() => installTipClamp(), [])
  // While the keyboard is up, its height is published as --tl-kb-inset on the
  // root, so a sheet can ride on the keyboard instead of sitting behind it.
  useEffect(() => {
    const vv = window.visualViewport
    if (!keyboard || !vv) return undefined
    const root = document.documentElement
    const set = () => root.style.setProperty('--tl-kb-inset', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`)
    set()
    vv.addEventListener('resize', set)
    vv.addEventListener('scroll', set)
    return () => {
      vv.removeEventListener('resize', set)
      vv.removeEventListener('scroll', set)
      root.style.removeProperty('--tl-kb-inset')
    }
  }, [keyboard])
  return (
    <div className={cx('tl', dockShown && 'tl--docked', keyboard && 'tl--kb', className)} {...rest}>
      <ToolToolbar
        title={title} titleId={titleId} showTitle={showTitle} back={back}
        items={items} primary={docked ? null : primary} overflowLabel={overflowLabel} overflowIcon={overflowIcon}
        feedback={feedback} onOpenChange={onOverflowOpenChange} sheetPage={className}
      />
      <div className={bleed ? 'tl-body tl-body--bleed' : 'tl-body'}>{children}</div>
      {docked && <div className={cx('tl-dock', keyboard && 'is-away')} data-tl-dock="">{primary}</div>}
    </div>
  )
}

// ── ToolToolbar ───────────────────────────────────────────────────────────
// title        the tool's name — the h1 and the 15px label (omit it on a
//              second toolbar row that sits under a titled one)
// titleId      optional id for the h1
// showTitle    false → the h1 is sr-only
// back         { to, label, text, hint, history } | false (see ToolBack).
//              Default /tools, "Back to all tools": the tools index, never the
//              browser history.
//              A tool that wants the back button to collapse on a phone passes
//              false and adds <ToolBack/> as an item instead.
// items        the tool's actions, in row order:
//   { id,                     stable key
//     render: () => node,     the inline form, as drawn
//     menu: {                 how it appears in the overflow; either
//       label, icon, hint,    …a standard row (icon, label, optional right
//       onSelect, disabled,     hint, pressed state), which closes the panel,
//       pressed },
//     menu: (close) => node,  …or any node (a select, a group of pills);
//                             `close()` shuts the panel and returns focus to
//                             its button — call it before opening a dialog
//     priority: 0,            higher stays on the row longer
//     measure: value,         optional; when it changes the row is measured
//                             again (for an item whose width follows a value)
//     align: 'end',          the first 'end' item starts the right-hand group
//     divider: true }         a 1x24 hairline; never listed in the overflow
//   menu: false               a readout, not an action: it simply leaves
//   inline: false             overflow only — never on the row (the palette's
//                             Explore / Preview / History / Reset)
// primary      node — the one primary action; always on the row
// overflowLabel 'More' by default (the palette says 'Extra tools')
// feedback     true by default: the overflow ends with "Send feedback", which
//              opens the app's feedback dialog for this page. It keeps the
//              More button on the row even when every action fits, so a
//              phone has a way to the dialog from inside any tool. Pass
//              false for a toolbar that is not on a tool page.
export function ToolToolbar({
  title, titleId, showTitle = true, back, items = [], primary, overflowLabel = 'More', overflowIcon = 'dots-three', className,
  feedback = true, onOpenChange, sheetPage,
}) {
  const navigate = useNavigate()
  const backProps = back === false ? null : { history: false, ...(back || {}) }
  const rowRef = useRef(null)
  const widths = useRef(new Map())
  const [hidden, setHidden] = useState(() => new Set())
  const [measuring, setMeasuring] = useState(true)
  const [open, setOpen] = useState(false)
  const phone = useMedia(PHONE)
  const menuId = useId().replace(/:/g, '')
  const close = useCallback(() => setOpen(false), [setOpen])
  const { triggerRef, popRef, closeToTrigger } = usePopover(open, close, { arrowNav: true, modal: phone, initialFocus: FIRST_MENU_CONTROL, arrowSelector: ARROW_STOPS })
  // Whether the last press on More was a pointer (touch or mouse) rather than a key.
  const openedByPointer = useRef(false)
  useToolSheet(open && phone, closeToTrigger, { ref: popRef, escape: false, initialFocus: FIRST_MENU_CONTROL })
  // On a phone the More sheet owns one history entry, so Back closes it instead of leaving the page.
  useCloseOnBack(open && phone, close)
  // A menu opened by touch or mouse keeps focus on its first item (so a later key
  // works) without the ring. Focus lands in two places (the sheet's dialog hook,
  // then usePopover on the next frame), so settle after both: blur, then re-focus
  // with focusVisible off. Browsers without the option keep their own heuristic.
  useEffect(() => {
    if (!open) return undefined
    const byPointer = openedByPointer.current
    openedByPointer.current = false
    if (!byPointer) return undefined
    let f2 = 0
    const f1 = requestAnimationFrame(() => { f2 = requestAnimationFrame(() => {
      const el = document.activeElement
      if (!el || el === document.body || !popRef.current?.contains(el) || !el.matches(ARROW_STOPS)) return
      el.blur()
      el.focus({ preventScroll: true, focusVisible: false })
    }) })
    return () => { cancelAnimationFrame(f1); cancelAnimationFrame(f2) }
  }, [open, popRef])
  // The phone sheet covers the page, so the page behind it must not scroll.
  useEffect(() => (open && phone ? lockScroll() : undefined), [open, phone])
  // The page can react to the phone sheet (the Font Pair scrolls its headline clear of it).
  useEffect(() => { onOpenChange?.(open && phone) }, [open, phone, onOpenChange])

  // An item may carry `measure`: a value that changes its width (a select's label), so a new one is measured again.
  // The primary is measured with the row, so gaining or losing one is a new set too.
  const itemKey = items.map((it) => (it.measure == null ? it.id : `${it.id}:${it.measure}`)).join('|') + (primary ? '|primary' : '')
  // A new set of items needs a fresh measurement. Derived rather than set from
  // an effect: an effect that set `measuring` back to true in the same commit
  // the measurement set it false batched to "true → true", React bailed out of
  // the re-render, and the row stayed stuck mid-measure (seen on /create/tint).
  const [measuredKey, setMeasuredKey] = useState(null)
  const needsMeasure = measuring || measuredKey !== itemKey

  // Measure the whole row (every item inline), then decide what leaves.
  // Runs before paint, so the all-inline pass is never seen.
  useLayoutEffect(() => {
    if (!needsMeasure) return
    const row = rowRef.current
    if (!row) return
    const cs = getComputedStyle(row)
    const gap = parseFloat(cs.columnGap) || 0
    const avail = row.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
    const w = (el) => (el ? el.getBoundingClientRect().width : 0)
    const fixedEls = row.querySelectorAll(':scope > [data-tl-fixed]')
    let fixed = 0
    let fixedCount = 0
    fixedEls.forEach((el) => {
      if (el.classList.contains('sr-only')) return
      fixed += el.classList.contains('tl-title') ? el.scrollWidth : w(el)
      fixedCount += 1
    })
    const more = row.querySelector(':scope > [data-tl-more]')
    const moreW = w(more)
    // Overflow-only items keep the More button on the row whatever fits.
    const alwaysMore = feedback || items.some((it) => it.inline === false)
    const list = items.filter((it) => it.inline !== false).map((it, idx) => {
      const el = row.querySelector(`:scope > [data-tl-item="${CSS.escape(String(it.id))}"]`)
      const width = el ? w(el) : (widths.current.get(it.id) || 0)
      widths.current.set(it.id, width)
      return { id: it.id, idx, width, priority: it.priority || 0, divider: !!it.divider, menu: !!it.menu }
    })
    const total = (arr, extra) => {
      const n = arr.length + fixedCount + extra
      return fixed + arr.reduce((s, x) => s + x.width, 0) + Math.max(0, n - 1) * gap
    }
    const next = new Set()
    let inline = list.slice()
    const fits = alwaysMore ? total(inline, 1) + moreW <= avail + 0.5 : total(inline, 0) <= avail + 0.5
    if (!fits) {
      // Order of departure: lowest priority first, then the rightmost.
      const order = list.slice().sort((a, b) => (a.priority - b.priority) || (b.idx - a.idx))
      for (const it of order) {
        if (total(inline, 1) + moreW <= avail + 0.5) break
        next.add(it.id)
        inline = inline.filter((x) => x.id !== it.id)
      }
    }
    // A divider left with nothing on one side of it has nothing to divide.
    const visible = list.filter((x) => !next.has(x.id))
    visible.forEach((x, i) => {
      if (!x.divider) return
      const before = visible.slice(0, i).some((y) => !y.divider)
      const after = visible.slice(i + 1).some((y) => !y.divider)
      if (!before || !after) next.add(x.id)
    })
    setHidden(next)
    setMeasuring(false)
    setMeasuredKey(itemKey)
  }, [needsMeasure, itemKey, items, feedback])

  // Re-measure when the row's width changes (viewport, sidebar, zoom) and
  // when the set of items changes.
  useEffect(() => {
    const row = rowRef.current
    if (!row || typeof ResizeObserver === 'undefined') return undefined
    let lastW = row.clientWidth
    const ro = new ResizeObserver(() => {
      const nw = row.clientWidth
      if (Math.abs(nw - lastW) < 1) return
      lastW = nw
      setMeasuring(true)
    })
    ro.observe(row)
    return () => ro.disconnect()
  }, [])
  // Webfonts change label widths after first paint. `ready` alone can settle
  // before a face has even started loading (it starts when text first uses
  // it), so later finished loads are checked too. Pages such as the Font
  // Gallery load many faces the row never uses, and a re-measure re-renders
  // the row (closing an open menu), so a load only re-measures when an item
  // on the row has actually changed width.
  useEffect(() => {
    let alive = true
    document.fonts?.ready?.then(() => { if (alive) setMeasuring(true) }).catch(() => {})
    const onLoaded = () => {
      const row = rowRef.current
      if (!alive || !row) return
      const changed = [...row.querySelectorAll(':scope > [data-tl-item]')].some((el) => {
        const was = widths.current.get(el.getAttribute('data-tl-item'))
        return was !== undefined && Math.abs(el.getBoundingClientRect().width - was) > 0.5
      })
      if (changed) setMeasuring(true)
    }
    document.fonts?.addEventListener?.('loadingdone', onLoaded)
    return () => { alive = false; document.fonts?.removeEventListener?.('loadingdone', onLoaded) }
  }, [])

  const overflow = needsMeasure ? [] : items.filter((it) => (it.inline === false || hidden.has(it.id)) && !it.divider && it.menu !== false)
  const showMore = needsMeasure || overflow.length > 0 || feedback
  // The menu cannot stay open once its button has left the row.
  if (!showMore && open) setOpen(false)

  const shown = items.filter((it) => it.inline !== false && (needsMeasure || !hidden.has(it.id)))
  const firstEnd = shown.find((it) => it.align === 'end')
  const endStarted = !!firstEnd
  const inlineItems = shown.map((it) => {
    const startEnd = it === firstEnd
    return (
      <div
        key={it.id}
        data-tl-item={it.id}
        className={cx('tl-item', startEnd && 'tl-item--end', it.divider && 'tl-item--divider')}
      >
        {it.divider ? <span className="tl-divider" aria-hidden="true" /> : it.render()}
      </div>
    )
  })

  // The app-wide feedback dialog (FeedbackButton) answers this event and fills in
  // the route and tool name itself. Nothing answering means no dialog is mounted,
  // so the feedback page takes over.
  const openFeedback = () => {
    if (requestFeedbackDialog()) navigate('/feedback')
  }

  const panelBody = (
    <div className="tl-menu-list">
      {overflow.map((it) => {
        if (typeof it.menu === 'function') {
          return <div key={it.id} className="tl-menu-custom" data-tl-menu-item={it.id}>{it.menu(closeToTrigger)}</div>
        }
        const m = it.menu || {}
        return (
          <button
            key={it.id}
            type="button"
            className="tl-menu-row"
            data-tl-menu-item={it.id}
            disabled={m.disabled}
            aria-disabled={m.ariaDisabled || undefined}
            aria-describedby={m.describedBy}
            aria-pressed={m.pressed == null ? undefined : !!m.pressed}
            title={m.title}
            onClick={() => { closeToTrigger(); m.onSelect?.() }}
          >
            {m.icon && <ToolIcon name={m.icon} size={16} />}
            <span className="tl-menu-row-label">{m.label}</span>
            {m.hint && <span className="tl-menu-row-hint">{m.hint}</span>}
          </button>
        )
      })}
      {feedback && overflow.length > 0 && <div className="tl-menu-sep" role="separator" />}
      {feedback && (
        <button type="button" className="tl-menu-row" data-tl-menu-item="feedback" onClick={() => { closeToTrigger(); openFeedback() }}>
          <ToolIcon name="chat-text" size={16} />
          <span className="tl-menu-row-label">Send feedback</span>
        </button>
      )}
    </div>
  )

  const panel = open && (overflow.length > 0 || feedback) && (phone
    ? createPortal(
      <div className="tl-sheet-layer" data-page={sheetPage || undefined}>
        <div className="tl-sheet-scrim" aria-hidden="true" onClick={close} />
        <div
          id={menuId}
          ref={popRef}
          aria-modal="true"
          className="tl-sheet"
          role="dialog"
          aria-label={overflowLabel}
          tabIndex={-1}
        >
          <span className="tl-sheet-grab" aria-hidden="true" />
          <div className="tl-sheet-head">
            <span className="tl-sheet-title">{overflowLabel}</span>
            <button type="button" className="tl-sheet-x" onClick={closeToTrigger} aria-label="Close">
              <ToolIcon name="x" size={16} />
            </button>
          </div>
          {panelBody}
        </div>
      </div>,
      document.body,
    )
    : (
      <div id={menuId} ref={popRef} className="tl-pop" role="dialog" aria-label={overflowLabel} tabIndex={-1}>
        {panelBody}
      </div>
    ))

  return (
    <div
      ref={rowRef}
      className={cx('tl-toolbar', needsMeasure && 'is-measuring', className)}
      data-tool-toolbar=""
    >
      {backProps && <span data-tl-fixed="" className="tl-fixed"><ToolBack {...backProps} /></span>}
      {title && <h1 id={titleId} data-tl-fixed="" className={showTitle ? 'tl-title' : 'sr-only'}>{title}</h1>}
      {inlineItems}
      {showMore && (
        <div data-tl-more="" className={cx('tl-more', !endStarted && 'tl-item--end')}>
          <button
            ref={triggerRef}
            type="button"
            className="tl-btn tl-btn--quiet tl-more-btn"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            aria-label={overflowLabel}
            title={overflowLabel}
            onPointerDown={() => { openedByPointer.current = true }}
            onKeyDown={() => { openedByPointer.current = false }}
            onClick={() => setOpen((v) => !v)}
          >
            <ToolIcon name={overflowIcon} size={16} className="tl-btn-ico" />
            <span className="tl-btn-label tl-btn-label--collapse">{overflowLabel}</span>
          </button>
          {!phone && panel}
        </div>
      )}
      {phone && panel}
      {primary && (
        <div data-tl-fixed="" className={cx('tl-primary', !endStarted && !showMore && 'tl-item--end')}>{primary}</div>
      )}
    </div>
  )
}

// ── ToolBack ──────────────────────────────────────────────────────────────
// The 36px hairline square with the left arrow.
//
// A tool's back arrow goes to the tools index (/tools) by default, wherever the
// person came from. A tool that names a different destination (the Contrast
// Checker opened from the Palette Builder) passes its own `to`.
//
// `history` opts in to the browser's own back. React Router writes an `idx` into
// history.state: 0 for the entry a tab first loads on, one higher for every
// in-app push. A replace keeps the idx, so a redirect landing is still 0 and has
// nothing in the app behind it. So with `history`, idx > 0 means the page before
// this one is inside the app and the arrow steps back to it. A modified click
// (new tab, new window) keeps the plain link.
const hasAppHistory = () => typeof window !== 'undefined' && window.history.state?.idx > 0

// `text` draws the destination's name beside the arrow (the 36px hairline pill
// instead of the square), and `hint` replaces the tooltip that repeats `label`
// with a sentence a screen reader gets as the description.
export function ToolBack({ to, label = 'Back to all tools', history = false, text, hint }) {
  const navigate = useNavigate()
  // history.state is read on every render; subscribing to the location makes
  // each navigation render this again.
  const { pathname } = useLocation()
  // Where this visit began (utils/navOrigin.js). A tool that names its own
  // destination (`to`) or steps back through history keeps it; otherwise a
  // recorded in-app origin wins over the default /tools.
  const origin = to == null && !history ? backTarget(readOrigin(pathname)) : null
  const dest = origin ? origin.to : (to ?? '/tools')
  // The default Back is the pill that names where it goes ("Home", "All tools"), so a
  // phone, with no hover, shows it too. A tool with its own `to` and no `text` keeps the arrow.
  const shown = text || (to == null && !history ? 'All tools' : undefined)
  const stepBack = history && hasAppHistory()
  const name = stepBack ? 'Back to previous page' : (origin ? origin.label : label)
  const onClick = (event) => {
    if (!stepBack || event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(-1)
  }
  const linkProps = { to: dest, state: origin ? backState(origin) : undefined, 'aria-label': name, title: hint || name, onClick }
  const pill = (extra = '') => (
    <Link {...linkProps} className={`tl-btn tl-btn--quiet tl-btn--back${extra}`}>
      <ToolIcon name="arrow-left" size={15} className="tl-btn-ico" />
      <span className="tl-btn-label">{origin ? origin.name : shown}</span>
    </Link>
  )
  const square = (extra = '') => (
    <Link {...linkProps} className={`tl-btn tl-btn--square${extra}`}>
      <ToolIcon name="arrow-left" size={15} />
    </Link>
  )
  if (text) return pill()
  if (!shown) return square()
  // The default Back is the arrow square below 1100px and the named pill from there up.
  // Both render and CSS hides one, so the first paint and hydration agree at every width.
  return <>{square(' tl-back-sq')}{pill(' tl-back-pill')}</>
}

// ── ToolButton ────────────────────────────────────────────────────────────
// variant: 'quiet' (hairline, the default) | 'accent' (the one primary) |
//          'square' (36x36 icon-only, needs aria-label) | 'dashed' (add row)
// icon:    a ToolIcon name, drawn before the label
// kbd:     a keycap after the label ("SPACE")
// collapse:true → the text label hides below 768px (icon + aria-label stay)
// as:      'button' (default) or a component such as Link
export function ToolButton({
  variant = 'quiet', icon, iconSize = 15, kbd, collapse = false, className, children, as: As = 'button', ...props
}) {
  const buttonProps = As === 'button' ? { type: 'button', ...props } : props
  // A label that collapses to its icon on a phone leaves a tooltip behind.
  if (collapse && buttonProps.title == null && typeof children === 'string') buttonProps.title = children
  // The label is display:none on a phone, so the button keeps its name as an aria-label (it matches the visible text).
  if (collapse && !buttonProps['aria-label'] && !buttonProps['aria-labelledby'] && typeof children === 'string' && children) buttonProps['aria-label'] = children
  // An icon-only control (or a label that collapses) shows its name in a visible
  // tooltip on hover and keyboard focus; the native title would double it.
  if ((variant === 'square' || collapse) && !buttonProps['data-tip']) {
    // A disabled control shows its reason (its title), an enabled one its action (its label); aria-label is left as is.
    const off = buttonProps.disabled || buttonProps['aria-disabled'] === true || buttonProps['aria-disabled'] === 'true'
    const tip = off ? (buttonProps.title || buttonProps['aria-label']) : (buttonProps['aria-label'] || buttonProps.title)
    if (typeof tip === 'string' && tip) {
      buttonProps['data-tip'] = tip
      delete buttonProps.title
    }
  }
  return (
    <As className={cx('tl-btn', `tl-btn--${variant}`, className)} {...buttonProps}>
      {icon && <ToolIcon name={icon} size={iconSize} className="tl-btn-ico" />}
      {children != null && children !== false && (
        <span className={collapse ? 'tl-btn-label tl-btn-label--collapse' : 'tl-btn-label'}>{children}</span>
      )}
      {kbd && <span className="tl-kbd" aria-hidden="true">{kbd}</span>}
    </As>
  )
}

// ── ToolSelect ────────────────────────────────────────────────────────────
// A labelled toolbar trigger backed by the shared listbox.
export function ToolSelect({ label, value, options, onChange, ariaLabel, className, disabled, footnote }) {
  return <MenuSelect toolbar label={label} value={value} options={options} onChange={onChange} ariaLabel={ariaLabel} className={className} disabled={disabled} footnote={footnote} />
}

// The r14 tray the palette draws around undo/redo.
export function ToolTray({ label, className, children }) {
  return <div className={cx('tl-tray', className)} role="group" aria-label={label}>{children}</div>
}

// ── ToolGrid / ToolMain / ToolPanel / ToolSection ─────────────────────────
// ToolGrid is `minmax(0,1fr) 336px`, one column at ≤900px.
export function ToolGrid({ className, children, ...rest }) {
  return <div className={cx('tl-grid', className)} {...rest}>{children}</div>
}
export function ToolMain({ className, children, ...rest }) {
  return <div className={cx('tl-main', className)} {...rest}>{children}</div>
}
// label → the aside's accessible name. The card is r18 on --card; its
// sections are separated by hairlines, never boxed.
export function ToolPanel({ label, className, children, ...rest }) {
  return <aside className={cx('tl-panel', className)} aria-label={label} {...rest}>{children}</aside>
}
// A labelled block inside a panel: the 9.5px mono caps label ("STOPS",
// "GEOMETRY"), content below, hairline under all but the last.
// heading → the label is an <h2>; otherwise the block is a named group.
// aside   → nodes at the label's right (a lock, a flip).
export function ToolSection({ label, labelId, heading = false, aside, className, children }) {
  const autoId = useId()
  const id = labelId || (label ? `tl-sec-${autoId.replace(/:/g, '')}` : undefined)
  const Label = heading ? 'h2' : 'span'
  return (
    <div className={cx('tl-sec', className)} role={heading ? undefined : 'group'} aria-labelledby={!heading && label ? id : undefined}>
      {(label || aside) && (
        <div className="tl-sec-head">
          {label && <Label id={id} className="tl-sec-label">{label}</Label>}
          {aside}
        </div>
      )}
      {children}
    </div>
  )
}

// ── ToolPills ─────────────────────────────────────────────────────────────
// The drawn chip group (Linear/Radial/Conic, OKLCH/sRGB, 9/11/13 steps).
// Buttons with aria-pressed; the group is named by `label` or `labelledBy`.
// shape: 'pill' (999px, default) | 'block' (r12, stretched — Text/Background).
// Options may carry `ariaLabel` (the button's accessible name) and `title`
// (hover text); `describedBy` points the group at a visible description.
// The selected pill slides to the one chosen (useSlideIndicator; tool-layout.css).
export function ToolPills({ options, value, onChange, label, labelledBy, describedBy, shape = 'pill', className, disabledValues }) {
  const opts = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  const ref = useRef(null)
  useSlideIndicator(ref, value)
  return (
    <div
      ref={ref}
      className={cx('tl-pills', shape === 'block' && 'tl-pills--block', className)}
      role="group"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
    >
      {opts.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          className={cx('tl-pill', o.value === value && 'is-on')}
          aria-pressed={o.value === value}
          aria-label={o.ariaLabel}
          title={o.title}
          disabled={disabledValues?.includes(o.value)}
          onClick={() => onChange?.(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ── SlidePills ────────────────────────────────────────────────────────────
// A hand-built `.tl-pills` group that keeps its own buttons, roles and key
// handling and only gains the sliding pill. `value` is whatever identifies the
// selection (and the option set, when that can change): the pill is re-measured
// when it changes. Everything else passes straight through to the <div>.
export function SlidePills({ value, children, ...rest }) {
  const ref = useRef(null)
  useSlideIndicator(ref, value)
  return <div ref={ref} {...rest}>{children}</div>
}

// ── ToolSlider ────────────────────────────────────────────────────────────
// The drawn slider row: a 12.5px label, a 6px track (any CSS background — a
// hue rainbow, the gradient itself), and the value in 11px mono.
// wide: the label gets its 56px column (the tint/semantic rows).
// snaps / snapRadius: pointer-only magnetism (SnapSlider's format); keys stay
// exact. defaultValue: double-click resets, and the row carries data-edited.
export function ToolSlider({
  label, value, min = 0, max = 100, step = 1, onChange, display, track, ariaLabel, ariaValueText, id, wide = false, disabled, className,
  snaps, snapRadius, defaultValue,
  // Opt-in "rich" row (the palette builder's adjust bar); every other tool keeps
  // the plain row. rich: the readout becomes a click-to-type field, a reset
  // button shows while the value is off `defaultValue`, a centre tick marks
  // `defaultValue`, Shift+Arrow moves 10 and Backspace/Delete/0 reset.
  rich = false, title, resetLabel, ends, unit = '',
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const draftRef = useRef(null)
  const readoutRef = useRef(null)
  const cancelRef = useRef(false)
  useEffect(() => { if (editing) draftRef.current?.select() }, [editing])
  const startEdit = () => { cancelRef.current = false; setDraft(String(value)); setEditing(true) }
  const stopEdit = () => {
    setEditing(false)
    // The field unmounts; hand focus back to the readout so the keyboard keeps its place.
    requestAnimationFrame(() => readoutRef.current?.focus({ preventScroll: true }))
  }
  const commitDraft = () => {
    if (cancelRef.current) return
    const n = parseFloat(draft)
    stopEdit()
    if (Number.isNaN(n)) return
    onChange?.(Math.min(max, Math.max(min, Math.round(n / step) * step)))
  }
  const richKeys = rich && defaultValue != null
  // Optional magnetism (`snaps`, as SnapSlider takes them): a POINTER drag is
  // pulled toward a snap point, fading to nothing at its radius; the keyboard
  // is always exact, so a snap point can never trap an arrow key. Nothing is
  // drawn for it. `defaultValue` adds double-click to reset.
  const pointerRef = useRef(false)
  const endPointer = () => { pointerRef.current = false }
  const hasSnaps = Array.isArray(snaps) && snaps.length > 0
  const emit = (raw) => onChange?.(hasSnaps && pointerRef.current
    ? snapToTarget(raw, { snaps, snapRadius, min, max, step })
    : raw)
  const edited = defaultValue != null && Number(value) !== Number(defaultValue)
  const rangeInput = (
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => emit(Number(e.target.value))}
        onPointerDown={hasSnaps ? () => { pointerRef.current = true } : undefined}
        onPointerUp={hasSnaps ? endPointer : undefined}
        onPointerCancel={hasSnaps ? endPointer : undefined}
        onLostPointerCapture={hasSnaps ? endPointer : undefined}
        onBlur={hasSnaps ? endPointer : undefined}
        onKeyDown={hasSnaps || richKeys ? (e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return
          const next = stepFromKey(e.key, {
            value, min, max, step,
            ...(richKeys ? { shiftKey: e.shiftKey, bigStep: true, resetTo: defaultValue } : null),
          })
          if (next === null) return
          e.preventDefault()
          pointerRef.current = false
          if (next !== Number(value)) onChange?.(next)
        } : undefined}
        onDoubleClick={defaultValue == null ? undefined : () => onChange?.(defaultValue)}
        title={title}
        aria-label={ariaLabel || label}
        aria-valuetext={ariaValueText}
        ref={(el) => {
          if (!el) return
          el.style.setProperty('--tl-track', track || '')
          if (rich && defaultValue != null && max > min) el.style.setProperty('--tl-tick', String((defaultValue - min) / (max - min)))
        }}
      />
  )
  if (!rich) {
    return (
      <div className={cx('tl-slider', wide && 'tl-slider--wide', className)} data-edited={edited ? 'true' : undefined}>
        <span className="tl-slider-k" aria-hidden="true">{label}</span>
        {rangeInput}
        <span className="tl-slider-v" aria-hidden="true">{display ?? value}</span>
      </div>
    )
  }
  const name = (ariaLabel || label).replace(/ adjustment$/, '')
  return (
    <div className={cx('tl-slider', 'tl-slider--rich', className)} data-edited={edited ? 'true' : undefined}>
      <span className="tl-slider-k" aria-hidden="true">{label}</span>
      <span className="tl-slider-track">
        {rangeInput}
        {Array.isArray(ends) && ends.length === 2 && (
          <span className="tl-slider-ends" aria-hidden="true"><span>{ends[0]}</span><span>{ends[1]}</span></span>
        )}
      </span>
      {defaultValue != null && (
        <button
          type="button"
          className="tl-slider-reset"
          onClick={() => onChange?.(defaultValue)}
          disabled={disabled || !edited}
          aria-label={resetLabel || `Reset ${name.toLowerCase()}`}
          title={resetLabel || `Reset ${name.toLowerCase()}`}
          tabIndex={edited ? undefined : -1}
          aria-hidden={edited ? undefined : 'true'}
        >
          <ToolIcon name="arrow-counter-clockwise" size={13} />
        </button>
      )}
      {editing ? (
        <input
          ref={draftRef}
          className="tl-slider-v tl-slider-v--input"
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); commitDraft() }
            else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelRef.current = true; stopEdit() }
          }}
          aria-label={`${name}, type a value from ${min} to ${max}${unit ? ` ${unit}` : ''}`}
        />
      ) : (
        <button
          type="button"
          ref={readoutRef}
          className="tl-slider-v tl-slider-v--btn"
          disabled={disabled}
          onClick={startEdit}
          title="Click to type a value"
          aria-label={`${name}: ${ariaValueText ?? value}. Type a value`}
        >
          {display ?? value}
        </button>
      )}
    </div>
  )
}

// ── ToolCode ──────────────────────────────────────────────────────────────
// The mono code well. tone="page" sits on --bg-0 inside a card (semantic).
export function ToolCode({ children, tone = 'card', className, label }) {
  return (
    <pre className={cx('tl-code', tone === 'page' && 'tl-code--page', className)} tabIndex={0} aria-label={label}>
      <code>{children}</code>
    </pre>
  )
}

export { default as ToolIcon } from './ToolIcon'
export default ToolLayout
