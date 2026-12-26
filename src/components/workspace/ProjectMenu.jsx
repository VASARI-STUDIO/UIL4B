// The menu for one project: its colours first, then what can be done with it. A popover beside the
// button on a wide screen, a sheet from the bottom on a phone.

import { useEffect, useLayoutEffect, useRef } from 'react'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import { Icon } from './icons'
import useMediaQuery from './useMedia'

export default function ProjectMenu({ project, anchor, colours, rows, onColour, onClose }) {
  const panel = useRef(null)
  const phone = useMediaQuery('(max-width: 767px)')
  const close = (refocus) => {
    onClose()
    if (refocus) anchor.focus({ preventScroll: true })
  }
  const closeRef = useRef(close)
  useEffect(() => { closeRef.current = close })
  useCloseOnBack(phone, () => closeRef.current(true))

  useLayoutEffect(() => {
    const el = panel.current
    if (!phone) {
      const r = anchor.getBoundingClientRect()
      const h = el.offsetHeight
      const top = r.bottom + h > window.innerHeight - 12 ? r.top - h - 8 : r.bottom + 2
      // The menu is placed inside the page, which starts below the header, not inside the window.
      const from = el.offsetParent.getBoundingClientRect()
      el.style.top = `${Math.max(top, 72) - from.top}px`
      el.style.left = `${Math.max(12, r.right - 256) - from.left}px`
    }
    // The menu takes focus itself, so no colour looks chosen; arrow keys move into it.
    el.focus({ preventScroll: true })
  }, [anchor, phone])

  useEffect(() => {
    // On a phone the first press outside only closes the sheet.
    const onDown = (e) => {
      if (panel.current.contains(e.target) || anchor.contains(e.target)) return
      if (!phone) closeRef.current(false)
    }
    const onResize = () => closeRef.current(false)
    let width = window.innerWidth
    const resized = () => { if (window.innerWidth !== width) { width = window.innerWidth; onResize() } }
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('resize', resized)
    return () => { document.removeEventListener('pointerdown', onDown); window.removeEventListener('resize', resized) }
  }, [anchor, phone])

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true) }
    else if (e.key === 'Tab') close(true)
    else if (/^Arrow(Down|Up|Left|Right)$/.test(e.key)) {
      e.preventDefault()
      const all = [...panel.current.querySelectorAll('button')]
      const forward = /Down|Right/.test(e.key)
      const at = all.indexOf(document.activeElement)
      const next = at < 0 ? (forward ? 0 : all.length - 1) : (at + (forward ? 1 : all.length - 1)) % all.length
      all[next].focus()
    }
  }

  return (
    <>
      {phone && <div className="ws-scrim" onClick={() => close(true)} aria-hidden="true" />}
      <div ref={panel} className="ws-menu" role="menu" tabIndex={-1} aria-label={project.name} onKeyDown={onKeyDown}>
        <div className="ws-menu-top">
          <b>{project.name || 'Untitled project'}</b>
          {phone && <button type="button" role="menuitem" className="ws-x" aria-label="Close" onClick={() => close(true)}><Icon name="x" /></button>}
        </div>
        {colours.length > 0 && (
          <>
            <p id="ws-menu-colours">Use a colour in a tool</p>
            <div className="ws-picks" role="group" aria-labelledby="ws-menu-colours">
              {colours.slice(0, 5).map((c, i) => (
                <button key={`${c}-${i}`} type="button" role="menuitem" aria-label={`Use ${c} in a tool`} onClick={() => { close(true); onColour(c) }}>
                  <i style={{ background: c }} />
                </button>
              ))}
            </div>
            <hr role="separator" />
          </>
        )}
        {rows.map((row, i) => (row === 'sep'
          ? <hr key={`sep${i}`} role="separator" />
          : <button key={row.id} type="button" role="menuitem" onClick={() => { close(true); row.run() }}>{row.label}</button>
        ))}
      </div>
    </>
  )
}
