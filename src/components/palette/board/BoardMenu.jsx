import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useEscapeLayer } from '../escapeLayer'
import BoardIcon from './BoardIcon'
import { useBackOnPhone } from '../../../hooks/useCloseOnBack'
import useMediaQuery from '../../../hooks/useMediaQuery'
import { sheetCut } from '../../menu/menuModel'

const ITEMS = '[role^=menuitem]:not(:disabled)'
// Where the menu is a floating card with its own Cancel. palette-new.css matches.
const SHEET = '(max-width: 767px), (min-width: 560px) and (max-width: 899.98px) and (max-height: 499.98px)'

/** Say whether there is more to scroll to; the cut row fades while there is. */
const markMore = (card) => card.toggleAttribute('data-more', card.scrollHeight - card.clientHeight - card.scrollTop > 8)

/** A phone card with more rows than room ends part way through a row, so nobody takes it for the whole list. */
function cutCard(card) {
  const from = card.scrollTop
  card.style.maxHeight = ''
  if (card.scrollHeight - card.clientHeight > 1) {
    const box = card.getBoundingClientRect()
    const scale = box.height / card.offsetHeight || 1 // the menu grows as it opens
    const lines = new Map()
    card.querySelectorAll('.pal-mi, .pal-dir').forEach((row) => { const r = row.getBoundingClientRect(); lines.set(Math.round(r.top), { top: (r.top - box.top) / scale + card.scrollTop, height: r.height / scale }) })
    const cut = sheetCut([...lines.values()], card.clientHeight)
    if (cut) card.style.maxHeight = `${cut}px`
  }
  card.scrollTop = from
  markMore(card)
}

/** Focus a row and bring it into the card's own view, clear of the fade. The page behind never moves. */
function focusRow(row) {
  if (!row) return
  row.focus({ preventScroll: true })
  const card = row.closest('.pal-card') || row.closest('.pal-menu')
  if (card.scrollHeight - card.clientHeight <= 1) return
  if (row.matches('.pal-cancel')) return
  const box = card.getBoundingClientRect()
  const at = row.getBoundingClientRect()
  const scale = box.height / card.offsetHeight || 1
  if (at.top < box.top + 8) card.scrollTop -= (box.top + 8 - at.top) / scale
  else if (at.bottom > box.bottom - 24) card.scrollTop += (at.bottom - (box.bottom - 24)) / scale
}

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
  useLayoutEffect(() => {
    const card = sheet && ref.current.querySelector('.pal-card')
    if (!card) return undefined
    const cut = () => cutCard(card)
    cut()
    window.addEventListener('resize', cut)
    return () => window.removeEventListener('resize', cut)
  }, [sheet, items.length])
  const live = useRef({ onClose, anchor })
  useLayoutEffect(() => { live.current = { onClose, anchor } })
  useLayoutEffect(() => {
    ref.current.querySelector('[aria-checked=true]')?.focus({ preventScroll: true })
    if (!ref.current.contains(document.activeElement)) ref.current.querySelector(ITEMS)?.focus({ preventScroll: true })
    const out = (e) => {
      const { anchor: from, onClose: done } = live.current
      if (!ref.current?.contains(e.target) && !from?.contains(e.target) && !e.target.closest?.('.pal-scrim')) done()
    }
    // A card stays while the phone turns; a menu placed beside its button would float away from it.
    const gone = () => { if (!window.matchMedia(SHEET).matches || !ref.current?.querySelector('.pal-card')) live.current.onClose() }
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
    focusRow(all[(to + all.length) % all.length])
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
          <div className="pal-card" role="presentation" onScroll={(e) => markMore(e.currentTarget)}>{rows}</div>
          <button type="button" role="menuitem" tabIndex={-1} className="pal-cancel" onClick={back}>Cancel</button>
        </>
      ) : rows}
    </div>
    </>,
    document.body,
  )
}
