import { Children, memo, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import LibrarySearch from './LibrarySearch'
import { ToolbarModeContext } from './toolbarMode'
import useMediaQuery from '../../hooks/useMediaQuery'
import useModalDialog from '../../hooks/useModalDialog'
import usePopover from '../../hooks/usePopover'
import useToolbarPeek from './useToolbarPeek'
import './LibraryToolbar.css'

// The control block that sits between a Library masthead and its grid: search,
// then any number of filter groups, then an optional action.
//
// It is STICKY, which the Palette Library already was and the Gradient Library
// was not. That asymmetry is the whole argument for this component: on a page
// of ~100 cards the filters scroll away exactly when you start wanting them,
// and whether that happened depended on which of the two pages you were on.
//
// `children` are the filter groups. Keeping them as children rather than a
// `filters` prop lets a surface pass one group, three, or none without the
// component guessing what a filter is.
//
// `extra` is a second row INSIDE the sticky container, for controls that change
// how the results are rendered rather than which results there are — the Font
// Gallery's preview text and specimen size.
//
// `count` is the quiet line the app design puts beside the search field on the
// icons page — "60 of 200,000" — and it is a SLOT rather than a computation.
// Not aria-live: the result head already announces the same number.
//
// ── THE ROW NEVER WRAPS ─────────────────────────────────────────────────────
// Toolbars never wrap, at any width, desktop included; when the
// controls do not fit they collapse into a menu or a sheet — a popover on
// desktop, a bottom sheet on a phone.
//
// So the row is `nowrap` and steps down through STAGES until it fits:
//
//   0  every filter group as the page wrote it (a group may still choose its
//      own menu form — see LibraryFilterGroup);
//   1  every group collapsed to its one-line trigger ("MOOD · Warm");
//   2  the groups leave the row for one "Filters" control, which opens them
//      as chips in a popover (desktop) or a bottom sheet (phone);
//   3  the action leaves the row too and sits at the foot of that panel.
//
// `sort` (the Icon and Emoji libraries' sort menu) rides with the groups: it
// sits on the row after the action while the row is at stage 0 or 1, and goes
// into the panel's foot, above the action, from stage 2. A phone starts at
// stage 2, so there it is never on the row and costs the row no width.
//
// Each stage's NEED is measured once it has rendered — the widths of
// everything on the row except the search field, plus the search field's
// FLOOR, plus the gaps — and cached. The search field is the one flexible
// thing, so it is counted at its floor rather than its current width: that is
// what keeps a stage's need independent of the row it is measured in, and so
// what stops the choice oscillating. Going down a stage only happens against
// a need that was measured at that stage and fits.
//
// A PHONE STARTS AT STAGE 2, and gets one more row: `quick` names the child
// (by index) that stays on screen as a single horizontally scrolling chip row
// under the search: one scrollable chip row plus a filter sheet. Every other
// group lives in the sheet. A chip row that scrolls sideways is a row that
// never grows, which is the property wanted; a row of chips that wraps is not.
//
// A phone does not stick the bar; scrolling back up brings it back for a while
// instead (useToolbarPeek.js).

const PHONE_QUERY = '(max-width:640px)'
// The wide floor is not the search field's comfortable width; it is how narrow
// it may get before the filters step down a stage. At 200 the Palette Library's
// collapsed row needed exactly the 700px it had at 768, so a platform whose text
// measures a pixel or two wider tipped it into the Filters control. 180 leaves
// that row 20px of room without changing what it paints where it already fit.
const SEARCH_FLOOR = { phone: 120, wide: 180 }
const MAX_STAGE = 3

function FiltersGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  )
}

function LibraryToolbar({
  search,
  count,
  action,
  // A node drawn on the row after the action at stages 0 and 1, and in the Filters panel from stage 2 (see above).
  sort,
  // A node that stays at the row's right end at every stage and is never moved
  // into the Filters panel (the Icon Library's My icons toggle). Giving one also
  // sends a phone's `action` straight to the sheet, so the row holds search,
  // Filters and the pinned control only.
  pinned,
  extra,
  children,
  // Index into `children` of the group a phone keeps on screen as a
  // scrolling chip row. Defaults to the first group, which is the primary
  // split on every surface that has one; pass null to put every group in the
  // sheet.
  quick = 0,
  // How many filters are currently narrowing the results. Printed on the
  // Filters control once the groups have moved behind it, so hidden state is
  // still stated (the same reason a collapsed trigger names its selection).
  activeFilters = 0,
  // A short word for what the folded filters hold, drawn after "Filters" on a wide screen where the label shows
  // (the active category, say). Decorative: the accessible name stays "Filters". Optional; a surface that omits it is unchanged.
  filtersHint,
  className = '',
  // The phone sheet's heading, and a class for the layer it is portalled into
  // (the sheet sits outside the page root, so a page scopes its styling here).
  sheetTitle = 'Filters',
  sheetClassName = '',
}) {
  const phone = useMediaQuery(PHONE_QUERY)
  const groups = Children.toArray(children).filter(Boolean)
  // `quick` is one child's index, or an array of indexes drawn in that order (the Icon library draws
  // its category control and style bar both). The integer form is unchanged for every other toolbar.
  const quickIndexes = phone ? (Array.isArray(quick) ? quick : [quick]).filter((i) => Number.isInteger(i) && groups[i]) : []
  const quickGroup = quickIndexes.length ? quickIndexes.map((i) => groups[i]) : null
  const panelGroups = quickIndexes.length ? groups.filter((_, i) => !quickIndexes.includes(i)) : groups

  const minStage = phone ? (pinned && action ? 3 : 2) : 0
  const [stage, setStage] = useState(minStage)
  // Crossing the phone query starts the climb again from the new floor. The two
  // modes count the search field at different floors and put different things
  // on the row, so a stage reached in one says nothing about the other: kept,
  // a phone's stage 2 would hold a wide row on the Filters control, with no
  // wide need cached that could ever step it back down.
  const [stageMode, setStageMode] = useState(phone)
  if (stageMode !== phone) {
    setStageMode(phone)
    setStage(minStage)
  }
  const effective = Math.max(stage, minStage)
  const needs = useRef({})
  const rowRef = useRef(null)
  // The stage that is ON SCREEN, for `decide` to read when an observer fires.
  // Written in the commit, before the browser lays the new row out, so a
  // measurement is always filed under the stage it measured. A value closed
  // over by the callback could lag the DOM by a frame, and a need cached under
  // the wrong stage makes the row step from a stage it is not on, which never
  // settles on a busy main thread.
  const live = useRef({ effective, minStage, phone })
  useLayoutEffect(() => { live.current = { effective, minStage, phone } })

  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const hasPanel = panelGroups.length > 0 || (effective >= 3 && !!action) || (effective >= 2 && !!sort)

  // Measure the stage on screen, then move one step if it does not fit or if a
  // lower stage is already known to. Driven by a ResizeObserver on the row AND
  // on each thing in it: the row's width moves with the viewport, and a
  // child's moves with the page's state — a trigger that says
  // "MOOD · Monochrome" is wider than "MOOD · All". The observer fires once
  // when it starts, which is the first measurement of every stage, and its
  // callback runs after layout and before paint, so a stage that does not fit
  // is never seen.
  const decide = useCallback(() => {
    const row = rowRef.current
    if (!row) return
    const { effective, minStage, phone } = live.current
    const width = row.clientWidth
    if (!width) return
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0
    let need = 0
    let items = 0
    for (const el of row.children) {
      if (getComputedStyle(el).display === 'none') continue
      items += 1
      need += el.classList.contains('lbry-search') ? SEARCH_FLOOR[phone ? 'phone' : 'wide'] : el.scrollWidth
    }
    need += gap * Math.max(0, items - 1)
    needs.current[effective] = need
    if (need > width + 1 && effective < MAX_STAGE) { setStage(effective + 1); return }
    for (let s = minStage; s < effective; s += 1) {
      const known = needs.current[s]
      if (known != null && known <= width) { setStage(s); return }
    }
  }, [])

  // Re-attached whenever the stage (and so what is on the row) changes. In the
  // commit, not after paint: the previous observer is disconnected before the
  // new row is laid out, and the new one takes its first measurement in the
  // same frame.
  useLayoutEffect(() => {
    const row = rowRef.current
    if (!row || typeof ResizeObserver === 'undefined') return undefined
    const obs = new ResizeObserver(() => decide())
    obs.observe(row)
    for (const el of row.children) obs.observe(el)
    return () => obs.disconnect()
  }, [decide, effective, phone, groups.length, count, action, sort, pinned])

  // A font swap changes every option's width, so every cached need is stale.
  // Cleared ONCE, when the fonts settle: clearing on every stage change would
  // empty the cache on each step, and a row that had stepped up could never
  // find a lower stage to step back down to. The row then starts again from
  // its floor: a stage reached while the fallback font was wider has no
  // measured lower stage left to step back down to, so it would stay there.
  useEffect(() => {
    let cancelled = false
    document.fonts?.ready?.then(() => {
      if (cancelled) return
      needs.current = {}
      const { effective, minStage } = live.current
      if (effective !== minStage) setStage(minStage)
      else decide()
    }).catch(() => {})
    return () => { cancelled = true }
  }, [decide])

  // Leaving the stage that owns the panel closes it, rather than leaving a
  // panel open with no control on screen to hand focus back to.
  const [hadPanel, setHadPanel] = useState(effective >= 2)
  if (hadPanel !== (effective >= 2)) {
    setHadPanel(effective >= 2)
    if (open) setOpen(false)
  }

  const rowMode = effective >= 1 ? 'collapse' : 'auto'
  const showFiltersButton = effective >= 2 && hasPanel

  const barRef = useRef(null)
  const { peek, slot } = useToolbarPeek(barRef, { frozen: open })

  // The bar's own height, published on the page root as --lib-toolbar-h so a
  // scroll target (the results heading) can keep clear of the sticky bar: its
  // scroll-margin-top adds this (styles/pages/library-v3.css). The stage and the
  // number of rows change the height, so it is read again on every resize. The
  // stylesheet's fallback is the V3 single-row height (52).
  useLayoutEffect(() => {
    const bar = barRef.current
    const host = bar?.closest('.lib-surface')
    if (!bar || !host) return undefined
    const write = () => host.style.setProperty('--lib-toolbar-h', `${Math.round(bar.getBoundingClientRect().height)}px`)
    write()
    if (typeof ResizeObserver === 'undefined') return () => host.style.removeProperty('--lib-toolbar-h')
    const watcher = new ResizeObserver(write)
    watcher.observe(bar)
    return () => { watcher.disconnect(); host.style.removeProperty('--lib-toolbar-h') }
  }, [])

  // Stuck and detached: the bar has left the masthead it follows (the masthead's
  // bottom edge is now above the bar's top), so the joined-band corners give way to
  // full radii (styles/pages/library-flat-hero.css reads data-stuck).
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const bar = barRef.current
    const before = bar?.previousElementSibling
    const near = before?.classList.contains('lbry-toolbar-spacer') ? before.previousElementSibling : before
    // Emoji's toolbar sits inside a tab panel; the masthead is a sibling of the panels.
    const lead = near?.classList.contains('dgh-hero') ? near : bar?.closest('[role="tabpanel"]')?.parentElement?.querySelector(':scope > .dgh-hero')
    if (!bar || !lead?.classList.contains('dgh-hero')) return undefined
    let frame = 0
    const read = () => { frame = 0; setStuck(bar.getBoundingClientRect().top - lead.getBoundingClientRect().bottom > 1) }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read) }
    read()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(frame) }
  }, [])

  return (
    <>
    {peek && slot && <div className="lbry-toolbar-spacer" style={{ height: slot.height }} aria-hidden="true" />}
    <div
      ref={barRef}
      className={`lbry-toolbar${className ? ` ${className}` : ''}`}
      data-stage={effective}
      data-stuck={stuck ? 'true' : undefined}
      data-peek={peek && slot ? peek : undefined}
      style={peek && slot ? { '--peek-left': `${slot.left}px`, '--peek-w': `${slot.width}px` } : undefined}
    >
      <div className="lbry-toolbar-row" ref={rowRef}>
        {search && (
          <LibrarySearch
            value={search.value}
            onChange={search.onChange}
            onFocus={search.onFocus}
            onKeyDown={search.onKeyDown}
            inputRef={search.inputRef}
            placeholder={search.placeholder}
            label={search.label}
          />
        )}
        {count && <span className="lbry-count">{count}</span>}
        {effective < 2 && groups.length > 0 && (
          <ToolbarModeContext.Provider value={rowMode}>
            <div className="lbry-toolbar-filters">{groups}</div>
          </ToolbarModeContext.Provider>
        )}
        {showFiltersButton && (
          <FiltersControl
            phone={phone}
            open={open}
            setOpen={setOpen}
            close={close}
            activeFilters={activeFilters}
            hint={filtersHint}
            sheetTitle={sheetTitle}
            sheetClassName={sheetClassName}
            groups={panelGroups}
            action={effective >= 3 ? action : null}
            sort={sort}
          />
        )}
        {action && effective < 3 && <div className="lbry-toolbar-action">{action}</div>}
        {sort && effective < 2 && <div className="lbry-toolbar-sort">{sort}</div>}
        {pinned && <div className="lbry-toolbar-pinned">{pinned}</div>}
      </div>
      {quickGroup && (
        <ToolbarModeContext.Provider value="expand">
          <div className="lbry-toolbar-quick rail-overflow">{quickGroup}</div>
        </ToolbarModeContext.Provider>
      )}
      {extra && <div className="lbry-toolbar-row lbry-toolbar-row--extra">{extra}</div>}
    </div>
    </>
  )
}

// Memoised so a page that renders for its own reasons (a scroll window, a copy
// flash) does not re-run the toolbar's measuring; a page that passes stable
// props gets the skip, one that does not renders exactly as before.
export default memo(LibraryToolbar)

// The one control the groups collapse into, and the panel it opens.
function FiltersControl({ phone, open, setOpen, close, activeFilters, hint, groups, action, sort, sheetTitle, sheetClassName }) {
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const firstControl = ':is(button,a[href],input,select,textarea,[tabindex]):not([disabled]):not([aria-disabled="true"]):not([tabindex="-1"])'
  // Desktop: the app's non-modal disclosure (usePopover — dismissal, focus-in,
  // Escape back to the trigger, edge flipping). Phone: a modal bottom sheet
  // (useModalDialog — focus trap, Escape, scroll lock, focus returned).
  const { triggerRef, popRef } = usePopover(open && !phone, close, { initialFocus: keyboardOpen ? firstControl : ':scope' })
  const sheetRef = useModalDialog(close, { enabled: open && phone, initialFocus: keyboardOpen ? firstControl : null })
  const panelId = `lbry-panel-${useId().replace(/:/g, '')}`

  // The sheet is portalled so no ancestor's backdrop-filter or transform can
  // become its containing block, into the nearest dialog when the toolbar
  // lives inside one (FontBrowseDialog) so that dialog's focus trap still
  // holds it. `lib-surface` on the layer keeps the chip styling, which is
  // scoped to that class.
  const [host, setHost] = useState(null)

  const panelBody = (
    <ToolbarModeContext.Provider value="expand">
      <div className="lbry-panel-groups">{groups}</div>
      {(sort || action) && <div className="lbry-panel-action">{sort}{action}</div>}
    </ToolbarModeContext.Provider>
  )

  return (
    <div className="lbry-filterpanel">
      <button
        type="button"
        ref={triggerRef}
        className="lbry-filtersbtn"
        aria-expanded={open}
        aria-haspopup={phone ? 'dialog' : 'true'}
        aria-controls={open ? panelId : undefined}
        data-active={activeFilters > 0}
        onClick={(event) => {
          setKeyboardOpen(event.detail === 0)
          setHost(event.currentTarget.closest('[role="dialog"]') || document.body)
          setOpen((o) => !o)
        }}
      >
        <FiltersGlyph />
        <span className="lbry-filtersbtn-label">Filters</span>
        {hint ? <span className="lbry-filtersbtn-hint" aria-hidden="true">{` · ${hint}`}</span> : null}
        {activeFilters > 0 && <span className="lbry-filtersbtn-count">{activeFilters}</span>}
      </button>
      {open && !phone && (
        <div ref={popRef} id={panelId} className="lbry-filterpop-panel" tabIndex={-1} role="group" aria-label="Filters">
          {panelBody}
        </div>
      )}
      {open && phone && host && createPortal(
        <div className={`lib-surface lbry-sheet-layer${sheetClassName ? ` ${sheetClassName}` : ''}`}>
          <div className="lbry-sheet-scrim" onClick={close} aria-hidden="true" />
          <div
            ref={sheetRef}
            id={panelId}
            className="lbry-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${panelId}-title`}
            tabIndex={-1}
          >
            <div className="lbry-sheet-head">
              <h2 className="lbry-sheet-title" id={`${panelId}-title`}>{sheetTitle}</h2>
              <button type="button" className="lbry-sheet-done" onClick={close}>Done</button>
            </div>
            <div className="lbry-sheet-body">{panelBody}</div>
          </div>
        </div>,
        host,
      )}
    </div>
  )
}
