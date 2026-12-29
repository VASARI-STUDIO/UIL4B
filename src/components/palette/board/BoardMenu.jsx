import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useEscapeLayer } from '../escapeLayer'
import BoardIcon from './BoardIcon'
import { useBackOnPhone } from '../../../hooks/useCloseOnBack'
import useMediaQuery from '../../../hooks/useMediaQuery'

const ITEMS = '[role^=menuitem]:not(:disabled)'
// Where the menu is a floating card with its own Cancel. palette-new.css matches.
const SHEET = '(max-width: 767px), (min-width: 560px) and (max-width: 899.98px) and (max-height: 499.98px)'

// The board's wide-screen menus. `items` rows are { id, label, icon, lead, detail,
// hint, pro, checked, danger, onSelect }, 'sep', { dir, icon, buttons } or { node }.
// `place(size)` says where the panel goes, in viewport coordinates.
export default function BoardMenu({ label, title, items, width = 256, place, anchor, onClose, className = '' }) {
  const ref = useRef(null)
  const sheet = useMediaQuery(SHEET)
  const back = () => { if (anchor?.isConnected) anchor.focus({ preventScroll: true }); onClose() }
  useEscapeLayer(true, back)
  // On a phone the menu is a bottom sheet, and Back closes it.
  useBackOnPhone(true, back, ref)

  useLayoutEffect(() => {
    const el = ref.current
    const spot = place({ width: el.offsetWidth, height: el.offsetHeight })
    if (spot.maxHeight) el.style.maxHeight = `${Math.round(spot.maxHeight)}px`
    el.style.left = `${Math.round(Math.max(8, Math.min(spot.x, window.innerWidth - el.offsetWidth - 8)))}px`
    el.style.top = `${Math.round(Math.max(8, Math.min(spot.y, window.innerHeight - el.offsetHeight - 12)))}px`
  })
  const live = useRef({ onClose, anchor })
  useLayoutEffect(() => { live.current = { onClose, anchor } })
  useLayoutEffect(() => {
    ref.current.querySelector('[aria-checked=true]')?.focus({ preventScroll: true })
    if (!ref.current.contains(document.activeElement)) ref.current.querySelector(ITEMS)?.focus({ preventScroll: true })
    const out = (e) => {
      const { anchor: from, onClose: done } = live.current
      if (!ref.current?.contains(e.target) && !from?.contains(e.target) && !e.target.closest?.('.pal-scrim')) done()
    }
    const gone = () => live.current.onClose()
    document.addEventListener('pointerdown', out, true)
    window.addEventListener('resize', gone)
    return () => { document.removeEventListener('pointerdown', out, true); window.removeEventListener('resize', gone) }
  }, [])

  const onKey = (e) => {
    if (e.key === 'Tab') { e.preventDefault(); back(); return }
    const all = [...ref.current.querySelectorAll(ITEMS)]
    const at = all.indexOf(document.activeElement)
    const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    e.stopPropagation()
    all[(to + all.length) % all.length]?.focus()
  }
  // Focus goes back first, so a row that opens something else can take it.
  const run = (fn) => () => { back(); fn() }

  const rows = (
    <>
      {title && <div className="pal-mh" aria-hidden="true">{title}</div>}
      {items.map((item, k) => {
        if (item === 'sep') return <div key={k} className="pal-mln" role="separator" />
        if (item.node) return <div key={k} role="presentation">{item.node(run)}</div>
        if (item.dir) {
          return (
            <div key={k} className="pal-dir" role="group" aria-label={item.dir}>
              <BoardIcon name={item.icon} />
              <span>{item.dir}</span>
              {item.buttons.map((b) => (
                <button key={b.id} type="button" role="menuitem" tabIndex={-1} aria-label={b.label} disabled={b.disabled} onClick={run(b.onSelect)}>
                  {b.icon ? <BoardIcon name={b.icon} /> : b.text}
                </button>
              ))}
            </div>
          )
        }
        const radio = item.checked !== undefined
        return (
          <button key={item.id} type="button" tabIndex={-1} role={radio ? 'menuitemradio' : 'menuitem'} aria-checked={radio ? item.checked : undefined}
            className={['pal-mi', item.wide && 'pal-wide', item.detail && 'two', item.danger && 'danger'].filter(Boolean).join(' ')} onClick={run(item.onSelect)}>
            {item.lead || (item.icon && <BoardIcon name={item.icon} />)}
            <span className="pal-mi-t">{item.label}{item.note && <em> {item.note}</em>}{item.detail && <small>{item.detail}</small>}</span>
            {item.hint && <span className="pal-mi-k">{item.hint}</span>}
            {item.checked && <BoardIcon name="check" />}
            {item.pro && !item.checked && <span className="pal-mi-pro"><BoardIcon name="lock-simple" size={13} />Pro</span>}
          </button>
        )
      })}
    </>
  )

  return createPortal(
    <>
      {sheet && <div className="pal-scrim" data-pal-keep="" aria-hidden="true" onPointerDown={(e) => e.stopPropagation()} onClick={back} />}
    <div ref={ref} className={`pal-menu plb-menuwrap ${sheet ? 'pal-menu--sheet' : ''} ${className}`} data-pal-menu="" data-pal-keep="" role="menu" aria-label={label} tabIndex={-1} onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()} style={{ width }}>
      {sheet ? (
        <>
          <div className="pal-card" role="presentation">{rows}</div>
          <button type="button" role="menuitem" tabIndex={-1} className="pal-cancel" onClick={back}>Cancel</button>
        </>
      ) : rows}
    </div>
    </>,
    document.body,
  )
}
