// The tools: one row with All tools, the second row and pinning behind it, and on a phone the
// full-screen list. Finding by name or colour is the header's search.

import { useEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import { FIRST_TOOLS, PIN_MAX, readPins, readUse, usedOrder, writePins } from '../dashboard/tools'
import ToolArt from '../ToolArt'
import { PAGE_TOOLS } from './toolInfo'
import { Icon } from './icons'
import useMediaQuery from './useMedia'

// The first row, so someone new sees one of each kind.
const FIRST = [...new Set([...FIRST_TOOLS, 'icons', 'type-scale', 'file-converter', 'gradient'])]
const byId = (id) => PAGE_TOOLS.find((t) => t.id === id)

export default function Finder({ signedOut, toast }) {
  const wide = useMediaQuery('(min-width: 768px)')
  const [pins, setPins] = useState(readPins)
  // Pinned tools move to the front once choosing is done, so none moves under the pointer meanwhile.
  const [front, setFront] = useState(pins)
  const [used] = useState(() => usedOrder(readUse()).ids)
  const [expanded, setExpanded] = useState(false)
  const [pinning, setPinning] = useState(false)
  const [sheet, setSheet] = useState(false)
  const root = useRef(null)
  const panel = useRef(null)

  const all = [...new Set([...front, ...used, ...FIRST, ...PAGE_TOOLS.map((t) => t.id)])].map(byId).filter(Boolean)
  const full = wide && expanded
  const grid = full ? all : all.slice(0, wide ? 6 : 7)
  const open = sheet && !wide

  const openAll = () => {
    if (!wide) { setSheet(true); return }
    flushSync(() => setExpanded(true))
    root.current.querySelectorAll('.ws-tile>a')[6]?.focus()
  }
  const showFewer = () => {
    flushSync(() => { setExpanded(false); setPinning(false); setFront(pins) })
    root.current.querySelector('[data-all]')?.focus()
  }
  const closeSheet = () => {
    flushSync(() => { setSheet(false); setFront(pins) })
    root.current?.querySelector('[data-all]')?.focus({ preventScroll: true })
  }
  useCloseOnBack(open, closeSheet)
  useEffect(() => {
    if (!open) return undefined
    const behind = [...document.body.children].filter((n) => n !== panel.current && !n.matches('script') && !n.inert)
    document.documentElement.classList.add('ws-sheet-open')
    behind.forEach((n) => { n.inert = true })
    panel.current.querySelector('button')?.focus({ preventScroll: true })
    return () => {
      document.documentElement.classList.remove('ws-sheet-open')
      behind.forEach((n) => { n.inert = false })
    }
  }, [open])

  // Escape closes the list; Tab stays inside it.
  const onSheetKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return }
    if (e.key !== 'Tab') return
    const stops = [...panel.current.querySelectorAll('a,button')]
    const at = document.activeElement
    if (e.shiftKey && at === stops[0]) { e.preventDefault(); stops.at(-1).focus() }
    else if (!e.shiftKey && at === stops.at(-1)) { e.preventDefault(); stops[0].focus() }
  }

  const togglePin = (t) => {
    const has = pins.includes(t.id)
    if (!has && pins.length >= PIN_MAX) { toast?.(`You can pin up to ${PIN_MAX} tools. Unpin one first.`, 'info'); return }
    const next = has ? pins.filter((id) => id !== t.id) : [...pins, t.id]
    setPins(next)
    writePins(next)
    toast?.(`${t.name} ${has ? 'unpinned' : 'pinned'}`)
  }

  const picture = (t) => (
    <span className="ws-pic" aria-hidden="true"><ToolArt id={t.id} /></span>
  )
  const pinButton = (t) => (
    <button type="button" className="ws-pin" aria-pressed={pins.includes(t.id)} aria-label={`Pin ${t.name}`} onClick={() => togglePin(t)}>
      <span><Icon name="pin" /></span>
    </button>
  )

  return (
    <div ref={root} className={`ws-shelf${pinning && full ? ' ws-pinning' : ''}`}>
      {full && (
        <div className="ws-acts">
          {!signedOut && <button type="button" className="ws-btn pnav-ring" aria-pressed={pinning} onClick={() => { setPinning(!pinning); if (pinning) setFront(pins) }}>{pinning ? 'Done pinning' : 'Choose pinned tools'}</button>}
          <button type="button" className="ws-btn pnav-ring" onClick={showFewer}>Show fewer</button>
        </div>
      )}
      <ul className="ws-tools" aria-label="Tools">
        {grid.map((t) => (
          <li key={t.id} className="ws-tile" data-tool={t.id}>
            <Link to={t.href} aria-label={t.name.includes(t.short) ? t.name : `${t.short}, ${t.name}`}>
              <span className="ws-frame pnav-ring">{picture(t)}</span>
              <span className="ws-nm"><span>{t.short}</span></span>
            </Link>
            {pinning && full && !signedOut && pinButton(t)}
          </li>
        ))}
        {!full && (
          <li className="ws-tile">
            <button type="button" className="ws-go" data-all="" aria-label={`All ${PAGE_TOOLS.length} tools`} aria-expanded={open} onClick={openAll}>
              <span className="ws-frame pnav-ring"><span className="ws-pic" aria-hidden="true"><ToolArt id="all" /></span></span>
              <span className="ws-nm"><span>All tools</span></span>
            </button>
          </li>
        )}
      </ul>
      {open && createPortal(
        <div
          ref={panel}
          className="ws ws-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="All tools"
          onKeyDown={onSheetKey}
        >
          <div className="ws-top"><h2>All tools</h2><button type="button" className="ws-close" onClick={closeSheet}>Done</button></div>
          <ul className="ws-list">
            {all.map((t) => (
              <li className="ws-row" key={t.id}>
                <Link to={t.href} aria-label={t.name}>
                  {picture(t)}
                  <span className="ws-tx"><span className="ws-nm">{t.name}</span><small>{t.line}</small></span>
                </Link>
                {!signedOut && pinButton(t)}
              </li>
            ))}
          </ul>
        </div>,
        document.body,
      )}
    </div>
  )
}
