// The field and the tools: finding a tool or a project, holding a colour, pinning, and the
// full-screen search on a phone.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import { FIRST_TOOLS, PIN_MAX, readPins, readUse, usedOrder, writePins } from '../dashboard/tools'
import Cover from './Cover'
import ToolPicture from './toolPictures'
import { coverView, on } from './coverArt'
import { PAGE_TOOLS, PARTIAL_CODE, colourHref, matchProjects, matchTools } from './toolInfo'
import { Icon } from './icons'
import useMediaQuery from './useMedia'

// A phone shows seven tools, so someone new sees one of each kind.
const PHONE_FIRST = [...new Set([...FIRST_TOOLS, 'icons', 'type-scale', 'file-converter', 'gradient'])]
const byId = (id) => PAGE_TOOLS.find((t) => t.id === id)

export default function Finder({ query, colour, onQuery, sheet, onSheet, projects, signedOut, toast, onHits }) {
  const navigate = useNavigate()
  const wide = useMediaQuery('(min-width: 768px)')
  // Under about 140px a tile, the lettering in the full pictures is too small to read.
  const roomy = useMediaQuery('(min-width: 1180px)')
  const [pins, setPins] = useState(readPins)
  const [used] = useState(() => usedOrder(readUse()).ids)
  const [pinning, setPinning] = useState(false)
  const root = useRef(null)
  const input = useRef(null)
  const viaAll = useRef(false)
  const scrolled = useRef(0)
  const [hold, setHold] = useState(0)

  const q = query.trim()
  const finding = !!q && !colour
  const toolHits = finding ? matchTools(q) : []
  const projectHits = finding ? matchProjects(projects, q) : []
  const found = toolHits.length + projectHits.length
  const hits = wide && found ? toolHits : null
  const all = [...new Set([...pins, ...used, ...(wide ? [] : PHONE_FIRST), ...PAGE_TOOLS.map((t) => t.id)])].map(byId).filter(Boolean)
  const takes = all.filter((t) => t.takes)
  const grid = hits || (wide && colour) ? [...new Set([...(hits || takes), ...all])] : wide ? all : all.slice(0, 7)

  const wanted = hits && found ? q : ''
  useEffect(() => { onHits(wanted) }, [wanted, onHits])

  const open = sheet && !wide
  const openSheet = () => {
    if (wide || sheet) return
    scrolled.current = window.scrollY
    // The page keeps its height while the shelf is lifted out of it.
    setHold(root.current?.offsetHeight || 0)
    onSheet(true)
  }
  const closeSheet = () => {
    if (!sheet) return
    onSheet(false)
    if (!colour && query) onQuery('')
    input.current?.blur()
    requestAnimationFrame(() => {
      window.scrollTo(0, colour ? 0 : scrolled.current)
      root.current?.querySelector(viaAll.current ? '[data-all]' : '.ws-tools a')?.focus({ preventScroll: true })
      viaAll.current = false
    })
  }
  useCloseOnBack(open, closeSheet)
  useEffect(() => {
    if (!open) return undefined
    document.documentElement.classList.add('ws-sheet-open')
    const others = [...document.querySelectorAll('.ws > :not(.ws-shelf):not(dialog)')]
    others.forEach((n) => { n.inert = true })
    return () => {
      document.documentElement.classList.remove('ws-sheet-open')
      others.forEach((n) => { n.inert = false })
    }
  }, [open])
  // A screen that grows past a phone has no full-screen search.
  useEffect(() => { if (wide && sheet) onSheet(false) }, [wide, sheet, onSheet])
  useLayoutEffect(() => { if (sheet && !wide && document.activeElement === document.body) input.current?.focus({ preventScroll: true }) }, [sheet, wide])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      if (document.activeElement?.matches?.('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return
      e.preventDefault()
      input.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const togglePin = (t) => {
    const has = pins.includes(t.id)
    if (!has && pins.length >= PIN_MAX) { toast?.(`You can pin up to ${PIN_MAX} tools. Unpin one first.`, 'info'); return }
    const next = has ? pins.filter((id) => id !== t.id) : [...pins, t.id]
    setPins(next)
    writePins(next)
    toast?.(`${t.name} ${has ? 'unpinned' : 'pinned'}`)
  }

  const target = (t) => (colour && colourHref(t.id, colour)) || { to: t.href }
  const openWith = (t) => () => target(t).before?.()
  const spoken = (t, name) => (colour && t.takes ? `${name}, opens with ${colour}` : name)
  const mode = (t) => {
    if (colour) return !t.takes ? 'ws-dim' : t === takes[0] ? 'ws-held' : 'ws-near-hit'
    return hits ? (t === hits[0] ? 'ws-held' : hits.includes(t) ? 'ws-near-hit' : 'ws-dim') : undefined
  }
  const picture = (t, small) => (
    <span className="ws-pic" aria-hidden="true"><ToolPicture id={t.id} small={small} colour={colour && t.takes ? colour : null} /></span>
  )
  const pinButton = (t, extra) => (
    <button type="button" className="ws-pin" aria-pressed={pins.includes(t.id)} aria-label={`Pin ${t.name}`} onClick={() => togglePin(t)} {...extra}>
      <span><Icon name="pin" /></span>
    </button>
  )
  const toolRow = (t) => (
    <li className="ws-row" key={t.id}>
      <Link to={target(t).to} onClick={openWith(t)} aria-label={spoken(t, t.name)}>
        {picture(t, true)}
        <span className="ws-tx"><span className="ws-nm">{t.name}</span><small>{t.line}</small></span>
      </Link>
      {!signedOut && pinButton(t)}
    </li>
  )
  const group = (title, rows) => (rows.length ? <section><h2 className="ws-grp">{title}</h2><ul>{rows}</ul></section> : null)
  const projectRow = (p) => (
    <li className="ws-row" key={p.id}>
      <Link to={`/projects/${encodeURIComponent(p.id)}`}>
        <Cover className="ws-art" view={coverView(p)} fix={[64, 44]} />
        <span className="ws-tx"><span className="ws-nm">{p.name}</span><small>Project</small></span>
      </Link>
    </li>
  )

  const partial = PARTIAL_CODE.test(q)
  const many = (n, one) => (n ? [`${n} ${one}${n > 1 ? 's' : ''}`] : [])
  const count = !q ? '' : colour ? `${takes.length} tools take this colour`
    : hits ? `${[...many(toolHits.length, 'tool'), ...many(projectHits.length, 'project')].join(', ')} found`
      : partial ? 'A full code looks like #E8B23A' : 'No match. Try font, icon or #0F5C5B'
  const live = colour ? `${colour} is ready. ${takes.length} tools can open with it.` : q ? (found ? `${found} found` : 'Nothing found') : ''
  const clear = () => {
    onQuery('')
    if (wide || sheet) input.current?.focus()
    else root.current?.querySelector('.ws-tools a')?.focus()
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      if (document.activeElement === input.current && query) onQuery('')
      else closeSheet()
      return
    }
    if (e.key === 'Enter' && e.target === input.current && q) {
      e.preventDefault()
      if (!wide) root.current.querySelector('.ws-list a')?.click()
      else if (hits?.[0]) root.current.querySelector('.ws-tools .ws-held > a')?.click()
      else if (hits && projectHits[0]) navigate(`/projects/${encodeURIComponent(projectHits[0].id)}`)
      else if (colour) root.current.querySelector('.ws-tools .ws-held > a')?.click()
      return
    }
    if (e.key !== 'Tab' || !open) return
    const stops = [...root.current.querySelectorAll('a,button,input')].filter((n) => n.getClientRects().length)
    const at = document.activeElement
    if (e.shiftKey && at === stops[0]) { e.preventDefault(); stops.at(-1).focus() }
    else if (!e.shiftKey && at === stops.at(-1)) { e.preventDefault(); stops[0].focus() }
  }

  let list = null
  if (open) {
    if (colour) {
      list = <>{group(<>Open <b>{colour}</b> in</>, takes.map(toolRow))}{group('Other tools', all.filter((t) => !t.takes).map(toolRow))}</>
    } else if (!q) list = group('All tools', all.map(toolRow))
    else if (found) list = <>{group('Tools', toolHits.map(toolRow))}{group('Projects', projectHits.map(projectRow))}</>
    else if (partial) list = <p className="ws-none">Keep going. A full code looks like #E8B23A.</p>
    else list = <div><p className="ws-none">{`Nothing here is called “${q}”.`}</p><button type="button" className="ws-btn" onClick={clear}>Show all tools</button></div>
  }

  return (
    <>
      {open && <div className="ws-hold" style={{ height: hold }} aria-hidden="true" />}
      <section
        ref={root}
        className={`ws-shelf${pinning ? ' ws-pinning' : ''}`}
        aria-label={open ? 'Search' : 'Tools'}
        role={open ? 'dialog' : undefined}
        aria-modal={open || undefined}
        onKeyDown={onKeyDown}
      >
        <div className="ws-top" data-page-search="">
          <div className="ws-field">
            <span className="ws-lead-ic" aria-hidden="true">{colour ? <i style={{ background: colour, color: on(colour) }} /> : <Icon name="search" />}</span>
            <input
              ref={input}
              type="text"
              className={colour ? 'ws-code' : undefined}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck="false"
              enterKeyHint="go"
              value={query}
              placeholder={signedOut ? (wide ? 'Find a tool, or paste a colour' : 'Tool or colour') : wide ? 'Find a tool or project, or paste a colour' : 'Tool, project or colour'}
              aria-label="Find a tool or project, or paste a colour"
              onChange={(e) => onQuery(e.target.value)}
              onFocus={openSheet}
            />
            <span className="ws-count" aria-hidden="true">{count}</span>
            {!query && <kbd aria-hidden="true">/</kbd>}
            {!!query && <button type="button" className="ws-x" aria-label="Clear" onClick={clear}><Icon name="x" /></button>}
          </div>
          {open && <button type="button" className="ws-close" onClick={closeSheet}>Done</button>}
        </div>
        {!open && (
          <>
            {wide && (
              <div className="ws-th">
                {!q && !signedOut && <button type="button" className={pinning ? 'ws-btn' : 'ws-txt'} onClick={() => setPinning((v) => !v)}>{pinning ? 'Done pinning' : 'Choose pinned tools'}</button>}
              </div>
            )}
            <ul className="ws-tools">
              {grid.map((t) => (
                <li key={t.id} className={`ws-tile ${mode(t) || ''}`} data-tool={t.id}>
                  <Link to={target(t).to} onClick={openWith(t)} aria-label={spoken(t, t.name.includes(t.short) ? t.name : `${t.short}, ${t.name}`)}>
                    {picture(t, !roomy)}
                    <span className="ws-nm">
                      <span className="ws-short">{t.short}</span><span className="ws-full">{t.name}</span>
                      {pins.includes(t.id) && <Icon name="pin" className="ws-mark" />}
                    </span>
                  </Link>
                  {wide && !signedOut && pinButton(t, pinning ? undefined : { tabIndex: -1 })}
                </li>
              ))}
              {!wide && (
                <li className="ws-tile">
                  <button type="button" className="ws-go" data-all="" aria-label={`All ${PAGE_TOOLS.length} tools`} onClick={() => { viaAll.current = true; openSheet() }}>
                    <span className="ws-pic" aria-hidden="true"><ToolPicture id="all" /></span>
                    <span className="ws-nm"><span>All tools</span></span>
                  </button>
                </li>
              )}
            </ul>
          </>
        )}
        {open && <div className="ws-list">{list}</div>}
        <p className="ws-sr" aria-live="polite">{live}</p>
      </section>
    </>
  )
}
