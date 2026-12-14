import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import LibrarySearch from './LibrarySearch'
import ToolIcon from '../tool/ToolIcon'
import usePopover from '../../hooks/usePopover'
import useModalDialog from '../../hooks/useModalDialog'
import useToolbarPeek from './useToolbarPeek'

// The Icon Library's bubble toolbar: ONE rounded row that never wraps.
//
//   wide    search · Style · Type · Pack · Corners | Sort · Match my style · My icons
//   tablet  search · Style · Type · Sort (icon) · More · My icons
//   phone   search · Filters (badge) · My icons
//
// What does not fit moves into More (a popover) or Filters (a bottom sheet), and
// nothing else is on the row. The page owns every choice; this component only
// draws the controls and reports presses. A facet is a list of single-choice
// options (`{ value, label, mark?, disabled?, why? }`); `mark` is the 'Pro' or
// 'Log in' word a locked option carries, and a `disabled` option stays in the
// list, dimmed and aria-disabled, so the reason is reachable.

const TICK = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
)
const CHEVRON = (
  <svg className="ibub-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
)
const CHEVRON_RIGHT = (
  <svg className="ibub-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
)
const CLOSE = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
)
const LOCK = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7.5a4 4 0 0 1 8 0V11" /></svg>
)
const SLIDERS = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
)

function Mark({ text }) {
  return text ? <span className="ibub-mark">{LOCK}{text}</span> : null
}

function Row({ opt, selected, onPick }) {
  return (
    <button
      type="button"
      role="option"
      className="ibub-row"
      aria-selected={selected}
      aria-disabled={opt.disabled || undefined}
      title={opt.why || undefined}
      onClick={() => { if (!opt.disabled) onPick(opt.value) }}
    >
      <span className="ibub-row-l">{opt.label}</span>
      <Mark text={opt.mark} />
      <span className="ibub-tick">{selected ? TICK : null}</span>
    </button>
  )
}

function Switch({ label, hint, on, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="ibub-row ibub-switch" onClick={() => onChange(!on)}>
      <span className="ibub-row-l">{label}</span>
      {hint ? <span className="ibub-hint">{hint}</span> : null}
      <span className="ibub-sw" aria-hidden="true" />
    </button>
  )
}

function Segment({ label, options, value, onChange }) {
  return (
    <div className="ibub-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="ibub-seg-b" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

/** The pack list: All packs, then the groups, each row marked Pro or Log in when locked. */
function PackList({ groups, value, onPick }) {
  return (
    <div role="listbox" aria-label="Icon pack" className="ibub-list">
      <Row opt={{ value: 'all', label: 'All packs' }} selected={value === 'all'} onPick={onPick} />
      {groups.map((g) => (
        <div key={g.label} role="group" aria-label={g.label}>
          <div className="ibub-gl" aria-hidden="true">{g.label}{g.mark ? <Mark text={g.mark} /> : null}</div>
          {g.options.map((o) => <Row key={o.value} opt={o} selected={value === o.value} onPick={onPick} />)}
        </div>
      ))}
    </div>
  )
}

/** One chip with its own popover. A set chip names its value and carries a clear button beside it. */
function FacetChip({ label, name = label, valueLabel, clearLabel, onClear, icon, iconOnly = false, align, options, value, onPick, footer, children }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const { triggerRef, popRef, closeToTrigger } = usePopover(open, close, { arrowNav: true, initialFocus: '[aria-selected="true"]' })
  const id = useId()
  const set = !!valueLabel
  const pick = (v) => { onPick(v); closeToTrigger() }
  return (
    <div className={`ibub-f${set ? ' is-set' : ''}${open ? ' is-open' : ''}${iconOnly ? ' is-icon' : ''}`}>
      <button
        type="button"
        ref={triggerRef}
        className="ibub-chip"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={set ? (valueLabel.startsWith(`${name}: `) ? valueLabel : `${name}: ${valueLabel}`) : `${name}`}
        onClick={() => setOpen((o) => !o)}
      >
        {icon}
        <span className="ibub-chip-t">{set ? valueLabel : label}</span>
        {!icon && !set ? CHEVRON : null}
      </button>
      {set && onClear ? (
        <button type="button" className="ibub-x" aria-label={clearLabel} onClick={onClear}>{CLOSE}</button>
      ) : null}
      {open ? (
        <div ref={popRef} id={id} className="ibub-pop" data-align={align} tabIndex={-1}>
          {typeof children === 'function' ? children(pick) : children || (
            <div role="listbox" aria-label={name} className="ibub-list">
              {options.map((o) => <Row key={o.value} opt={o} selected={o.value === value} onPick={pick} />)}
            </div>
          )}
          {footer}
        </div>
      ) : null}
    </div>
  )
}

/** More (tablet): the facets the row has no room for, in one popover. */
function MoreChip({ badge, pack, corners, match }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState('root')
  const close = useCallback(() => { setOpen(false); setView('root') }, [])
  const { triggerRef, popRef } = usePopover(open, close, { arrowNav: true })
  const id = useId()
  return (
    <div className={`ibub-f${badge ? ' is-set' : ''}${open ? ' is-open' : ''}`}>
      <button type="button" ref={triggerRef} className="ibub-chip" aria-haspopup="true" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((o) => !o)}>
        <span className="ibub-chip-t">More</span>
        {badge ? <span className="ibub-badge" aria-label={`${badge} set`}>{badge}</span> : CHEVRON}
      </button>
      {open ? (
        <div ref={popRef} id={id} className="ibub-pop ibub-pop--more" data-align="end" tabIndex={-1} role="group" aria-label="More filters">
          {view === 'pack' ? (
            <>
              <button type="button" className="ibub-back" onClick={() => setView('root')}>{CHEVRON_RIGHT}Back</button>
              <PackList groups={pack.groups} value={pack.value} onPick={(v) => { pack.onChange(v); close() }} />
            </>
          ) : (
            <>
              <button type="button" className="ibub-row ibub-nav" onClick={() => setView('pack')}>
                <span className="ibub-row-l">Pack</span><span className="ibub-hint">{pack.label}</span>{CHEVRON_RIGHT}
              </button>
              <div className="ibub-gl">Corners</div>
              <Segment label="Corners" options={corners.options} value={corners.value} onChange={corners.onChange} />
              {match ? <Switch label="Match my style" hint={match.label} on={match.on} onChange={match.onChange} /> : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}

/** Filters (phone): the whole facet set as pills in a bottom sheet. */
function FiltersSheetButton({ badge, sheet, onOpenChange }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState('root')
  const close = useCallback(() => { setOpen(false); setView('root') }, [])
  const ref = useModalDialog(close, { enabled: open })
  useEffect(() => { onOpenChange?.(open) }, [open, onOpenChange])
  const id = useId()
  const pills = (label, options, value, onPick) => (
    <>
      <div className="ibub-sl">{label}</div>
      <div className="ibub-pills" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className="ibub-pill"
            aria-pressed={o.value === value}
            aria-disabled={o.disabled || undefined}
            title={o.why || undefined}
            onClick={() => { if (!o.disabled) onPick(o.value) }}
          >
            {o.value === value ? TICK : null}{o.label}<Mark text={o.mark} />
          </button>
        ))}
      </div>
    </>
  )
  return (
    <div className={`ibub-f${badge ? ' is-set' : ''}`}>
      <button type="button" className="ibub-chip" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {SLIDERS}<span className="ibub-chip-t">Filters</span>
        {badge ? <span className="ibub-badge" aria-label={`${badge} set`}>{badge}</span> : null}
      </button>
      {open ? createPortal(
        <div className="lib-surface ibub-sheet-layer">
          <div className="ibub-scrim" onClick={close} aria-hidden="true" />
          <div ref={ref} id={id} className="ibub-sheet" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} tabIndex={-1}>
            <div className="ibub-grab" aria-hidden="true" />
            {view === 'pack' ? (
              <>
                <div className="ibub-sh"><button type="button" className="ibub-back" onClick={() => setView('root')}>{CHEVRON_RIGHT}Back</button><h2 className="ibub-st" id={`${id}-t`}>Pack</h2><span /></div>
                <div className="ibub-sbody"><PackList groups={sheet.pack.groups} value={sheet.pack.value} onPick={(v) => { sheet.pack.onChange(v); setView('root') }} /></div>
              </>
            ) : (
              <>
                <div className="ibub-sh">
                  <h2 className="ibub-st" id={`${id}-t`}>Filters</h2>
                  <button type="button" className="ibub-clear" onClick={sheet.onClearAll}>Clear all</button>
                </div>
                <div className="ibub-sbody">
                  {pills('Style', sheet.style.options, sheet.style.value, sheet.style.onChange)}
                  {pills('Type', sheet.type.options, sheet.type.value, sheet.type.onChange)}
                  <button type="button" className="ibub-row ibub-nav" onClick={() => setView('pack')}>
                    <span className="ibub-row-l">Pack</span><span className="ibub-hint">{sheet.pack.label}</span>{CHEVRON_RIGHT}
                  </button>
                  <div className="ibub-sl">Corners</div>
                  <Segment label="Corners" options={sheet.corners.options} value={sheet.corners.value} onChange={sheet.corners.onChange} />
                  {pills('Sort', sheet.sort.options, sheet.sort.value, sheet.sort.onChange)}
                  {sheet.match ? <Switch label="Match my style" hint={sheet.match.label} on={sheet.match.on} onChange={sheet.match.onChange} /> : null}
                  <Switch label="Editable only" on={sheet.editable.on} onChange={sheet.editable.onChange} />
                </div>
                <div className="ibub-sfoot"><button type="button" className="ibub-done" onClick={close}>{sheet.showLabel}</button></div>
              </>
            )}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  )
}

export default function IconFacetBar({ mode, search, style, type, pack, corners, sort, editable, match, mine, badge, moreBadge, onClearAll, showLabel }) {
  const wide = mode === 'wide'
  const tablet = mode === 'tablet'
  const phone = mode === 'phone'
  const sortIcon = <ToolIcon name="arrows-down-up" size={16} className="ibub-sort-icon" />
  const sortSet = sort.value !== 'recommended'
  // Phones: the bar leaves as the page scrolls down and comes back on the way up (useToolbarPeek, global.css data-peek).
  const barRef = useRef(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const { peek, slot } = useToolbarPeek(barRef, { frozen: sheetOpen })
  return (
    <>
    {peek && slot && <div className="lbry-toolbar-spacer" style={{ height: slot.height, margin: `${slot.marginTop}px 0 ${slot.marginBottom}px` }} aria-hidden="true" />}
    <div
      ref={barRef}
      className="ibub"
      data-mode={mode}
      data-peek={peek && slot ? peek : undefined}
      style={peek && slot ? { '--peek-left': `${slot.left}px`, '--peek-w': `${slot.width}px` } : undefined}
    >
      <LibrarySearch
        value={search.value}
        onChange={search.onChange}
        onFocus={search.onFocus}
        onKeyDown={search.onKeyDown}
        inputRef={search.inputRef}
        placeholder={search.placeholder}
        label={search.label}
      />
      {!phone && (
        <>
          <FacetChip
            label="Style" name="Style" valueLabel={style.valueLabel} clearLabel="Clear style" onClear={style.onClear}
            options={style.options} value={style.value} onPick={style.onChange}
            footer={(
              <div className="ibub-foot">
                <Switch label="Editable only" on={editable.on} onChange={editable.onChange} />
              </div>
            )}
          />
          <FacetChip
            label="Type" name="Type" valueLabel={type.valueLabel} clearLabel="Clear type" onClear={type.onClear}
            options={type.options} value={type.value} onPick={type.onChange}
          />
        </>
      )}
      {wide && (
        <>
          <FacetChip
            label="Pack" name="Pack" valueLabel={pack.valueLabel} clearLabel="Clear pack" onClear={pack.onClear}
            value={pack.value} onPick={pack.onChange}
          >
            {(pick) => <PackList groups={pack.groups} value={pack.value} onPick={pick} />}
          </FacetChip>
          <FacetChip
            label="Corners" name="Corners" valueLabel={corners.valueLabel} clearLabel="Clear corners" onClear={corners.onClear}
            options={corners.options} value={corners.value} onPick={corners.onChange}
          />
          <span className="ibub-hair" aria-hidden="true" />
        </>
      )}
      {!phone && (
        <FacetChip
          label="Sort" name="Sort" icon={sortIcon} iconOnly={false}
          valueLabel={sortSet ? `Sort: ${sort.label}` : ''} align={tablet ? 'end' : undefined}
          options={sort.options} value={sort.value} onPick={sort.onChange}
        />
      )}
      {wide && match ? (
        <button type="button" className={`ibub-chip ibub-match${match.on ? ' is-on' : ''}`} aria-pressed={match.on} onClick={() => match.onChange(!match.on)} title={match.label}>
          <span className="ibub-chip-t">Match my style</span>
        </button>
      ) : null}
      {wide ? <span className="ibub-sp" /> : null}
      {tablet && (
        <MoreChip badge={moreBadge} pack={pack} corners={corners} match={match} />
      )}
      {phone && (
        <FiltersSheetButton
          badge={badge}
          onOpenChange={setSheetOpen}
          sheet={{ style, type, pack, corners, sort, match, editable, onClearAll, showLabel }}
        />
      )}
      {mine}
    </div>
    </>
  )
}
