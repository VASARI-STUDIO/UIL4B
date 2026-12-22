// One menu for the page: a popover on desktop and tablet, a bottom sheet on a phone.
// It uses the toolbar's own popover and sheet classes, so it looks and dismisses the
// way the rest of the tool does (Escape, a press outside, focus in and back).
import { useCallback, useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import usePopover from '../../hooks/usePopover'
import useMediaQuery from '../../hooks/useMediaQuery'
import useToolSheet from '../../hooks/useToolSheet'
import SemIcon from './SemIcon'

export default function Menu({ label, title = label, trigger, groups = [], children, align = 'start', note, className = '' }) {
  const [open, setOpen] = useState(false)
  const phone = useMediaQuery('(max-width: 767px)')
  const id = useId()
  const close = useCallback(() => setOpen(false), [])
  const { triggerRef, popRef } = usePopover(open, close, { modal: phone })
  // The phone sheet is a real modal: it sits at the end of <body>, so Tab has to be held inside it.
  // usePopover keeps Escape.
  useToolSheet(open && phone, close, { ref: popRef, escape: false, returnFocusTo: triggerRef })
  // A tap on the scrim closes this sheet only. Caught on window, ahead of the Roles sheet's own
  // document listener, which would otherwise take it as a tap behind itself and close too.
  useEffect(() => {
    if (!open || !phone) return undefined
    const onScrim = (e) => {
      if (e.target !== popRef.current?.previousElementSibling) return
      e.stopPropagation()
      setOpen(false)
    }
    window.addEventListener('click', onScrim, true)
    return () => window.removeEventListener('click', onScrim, true)
  }, [open, phone, popRef])
  const closeToTrigger = () => { setOpen(false); triggerRef.current?.focus() }

  const body = (
    <div className="tl-menu-list stc-menu-list">
      {groups.map((g, gi) => (
        <div key={g.head || gi} role="group" aria-label={g.head || label} className="stc-menu-group">
          {g.head && <div className="stc-menu-head">{g.head}</div>}
          {g.items.map((it) => (
            <button key={it.label} type="button" className="tl-menu-row stc-mi" aria-pressed={it.pressed == null ? undefined : !!it.pressed}
              disabled={it.disabled} onClick={() => { closeToTrigger(); it.onSelect?.() }}>
              {it.dots && <span className="stc-dots" aria-hidden="true">{it.dots.map((c, i) => <i key={i} style={{ background: c }} />)}</span>}
              <span className="tl-menu-row-label">{it.label}</span>
              {it.hint && <span className="tl-menu-row-hint">{it.hint}</span>}
              {it.pressed && <SemIcon name="check" size={16} className="stc-mi-check" />}
            </button>
          ))}
        </div>
      ))}
      {typeof children === 'function' ? children(close) : children}
      {note && <p className="stc-menu-note">{note}</p>}
    </div>
  )
  const panel = open && (phone
    ? createPortal(
      <div className="tl-sheet-layer stc-sheet-layer">
        <div className="tl-sheet-scrim" aria-hidden="true" />
        <div id={id} ref={popRef} className="tl-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
          <span className="tl-sheet-grab" aria-hidden="true" />
          <div className="tl-sheet-head">
            <span className="tl-sheet-title">{title}</span>
            <button type="button" className="tl-sheet-x" onClick={closeToTrigger} aria-label="Close"><SemIcon name="x" size={16} /></button>
          </div>
          {body}
        </div>
      </div>,
      document.body,
    )
    : <div id={id} ref={popRef} className="tl-pop stc-pop" data-align={align} role="dialog" aria-label={title} tabIndex={-1}>{body}</div>)

  return (
    <div className={`stc-menu ${className}`}>
      {trigger({ ref: triggerRef, 'aria-haspopup': 'dialog', 'aria-expanded': open, 'aria-controls': open ? id : undefined, onClick: () => setOpen((v) => !v) })}
      {panel}
    </div>
  )
}
