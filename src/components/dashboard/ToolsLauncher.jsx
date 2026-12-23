import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import NavIcon from '../NavIcon'
import { NAV_SECTIONS } from '../../data/toolTree'
import { setTintDraft } from '../../utils/colorHandoff'
import { autoTonalFromSeed } from '../../utils/colors'
import { loadFont } from '../../utils/googleFonts'
import { relativeTime } from '../../utils/userHome'
import { KIT_COLOURS } from '../home/uil4bKit'
import { miniOf } from './OtherProjects'
import {
  FAMILIES, FIRST_TOOLS, PIN_MAX, TOOLS, brandOf, opensText, partLineOf, readPins, readUse, toolById, usedOrder, writePins,
} from './tools'

// The tool launcher: "Your tools" on the left, a band for the pointed-at tool and the brand rows on the right.
//
//   list     Pinned, Recent (or "Three to try first" before any tool has been opened), then every tool by family.
//   stage    a band with no picture: a strip of the chosen brand's colours, the tool's name and job, one line on what
//            the brand holds for that part, the brands it can open with, and one Open button. Then the brands block
//            (`children`) beneath it.
//   phone    the band is not drawn beside the list: a tap opens the same content inside the row; the brands block
//            sits in the list; the last-used tool and its Reopen button lead it.
//
// What it knows about use comes from tools.js: counts of opens, and a time only when the counters keep one.

const MENU_ICON = Object.fromEntries(
  (NAV_SECTIONS.find((s) => s.id === 'create')?.columns || []).flat().flatMap((g) => g.tools.map((t) => [t.id, t.icon])),
)

const PHONE = '(max-width: 767px)'
const subNarrow = (fn) => {
  const m = window.matchMedia(PHONE)
  m.addEventListener('change', fn)
  return () => m.removeEventListener('change', fn)
}
const useNarrow = () => useSyncExternalStore(subNarrow, () => window.matchMedia(PHONE).matches, () => false)

const toHex = (v) => {
  const s = v.trim()
  if (!/^(#[0-9a-f]{3}|#?[0-9a-f]{6})$/i.test(s)) return null
  let x = s.replace('#', '')
  if (x.length === 3) x = x.split('').map((c) => c + c).join('')
  return `#${x.toUpperCase()}`
}

// A pasted colour goes with the link, by the way each tool already takes one: Contrast and Palette read the address,
// and Palette gets five colours built from it with the pasted one first. Tint takes a one-time hand-off, staged only
// when this tab is the one that opens the tool, so it cannot turn up on a later visit.
const carryColour = (t, hex) => {
  if (hex && t.id === 'contrast') return { to: `${t.href}?fg=${hex.slice(1)}` }
  if (hex && t.id === 'palette') return { to: `${t.href}?c=${autoTonalFromSeed(hex).map((c) => c.slice(1).toUpperCase()).join(',')}` }
  if (hex && t.id === 'tint') {
    return {
      to: t.href,
      onClick: (e) => { if (!e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) setTintDraft([hex]) },
    }
  }
  return { to: t.href }
}

const PinIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5h6l-1 6.5 3.5 3.5h-11L10 10z" /><path d="M12 13.5V21" /></svg>
)
const Chevron = () => (
  <svg className="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
)

function Row({ go, t, meta, pinned, onPin, picked, onPick, narrow, open, onToggle, xp, signedOut, lastUsed }) {
  const pid = useId()
  const icon = <span className="ic" aria-hidden="true"><NavIcon id={MENU_ICON[t.id] || t.id} /></span>
  const pin = signedOut ? null : (
    <button type="button" className="dc-pin" aria-pressed={pinned} aria-label={`${pinned ? 'Unpin' : 'Pin'} ${t.name}`} onClick={() => onPin(t.id)}>
      <PinIcon />
    </button>
  )
  const text = meta ? <span className={`w${lastUsed ? ' last' : ''}`}>{meta}</span> : null
  if (narrow) {
    return (
      <li className={`dc-it m${open ? ' open' : ''}`} data-id={t.id}>
        <button type="button" className="nm" data-nav aria-expanded={open} aria-controls={pid} onClick={onToggle}>
          {icon}<span className="tx"><b>{t.name}</b>{text}</span><Chevron />
        </button>
        {pin}
        {open && <div className="dc-xp" id={pid}>{xp}</div>}
      </li>
    )
  }
  return (
    <li className={`dc-it${picked ? ' on' : ''}`} data-id={t.id} onMouseEnter={() => onPick(t.id)}>
      {icon}
      <Link className="nm" to={t.href} data-nav data-pick={t.id} {...(go ? { 'data-go': true } : {})} onFocus={() => onPick(t.id)}>{t.name}</Link>
      {text}
      {pin}
    </li>
  )
}

export default function ToolsLauncher({ projects, signedOut, loading, children }) {
  const narrow = useNarrow()
  const [query, setQuery] = useState('')
  const [fam, setFam] = useState('Colour')
  const [pins, setPins] = useState(readPins)
  const [use] = useState(readUse)
  const [say, setSay] = useState('')
  const hoverTimer = useRef(null)
  const { ids: usedIds, timed } = useMemo(() => usedOrder(use), [use])
  const lastId = usedIds[0] || null
  const [picked, setPicked] = useState(() => lastId || pins[0] || FIRST_TOOLS[0] || TOOLS[0]?.id)
  const [brandIx, setBrandIx] = useState(0)
  const [openRow, setOpenRow] = useState(() => (usedIds.length ? null : `try:${FIRST_TOOLS[0] || ''}`))
  const [hexOver, setHexOver] = useState(null)

  useEffect(() => () => clearTimeout(hoverTimer.current), [])

  const project = projects[brandIx] || projects[0] || null
  const brand = useMemo(() => {
    const b = brandOf(project)
    return hexOver ? { ...b, accent: hexOver, colours: [hexOver, ...b.colours.filter((c) => c !== b.accent)] } : b
  }, [project, hexOver])
  useEffect(() => { if (brand.face) loadFont(brand.face, [brand.weight]) }, [brand.face, brand.weight])

  const pickSoon = (id) => {
    clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => setPicked(id), 80)
  }
  const togglePin = (id) => {
    const on = pins.includes(id)
    if (!on && pins.length >= PIN_MAX) { setSay(`You can pin ${PIN_MAX} tools. Unpin one to make room.`); return }
    const next = on ? pins.filter((x) => x !== id) : [...pins, id]
    setPins(next); writePins(next)
    setSay(`${on ? 'Unpinned' : 'Pinned'} ${toolById(id).name}`)
  }

  const whenOf = (id) => {
    const u = use[id]
    if (!u) return ''
    if (timed && u.last) return relativeTime(new Date(u.last).toISOString()) || ''
    return opensText(u.opens)
  }
  const lastText = lastId ? (timed && use[lastId].last ? `Last used, ${whenOf(lastId)}` : whenOf(lastId)) : ''

  const recent = usedIds.filter((id) => !pins.includes(id)).slice(0, pins.length > 4 ? 4 : 5)
  const q = query.trim()
  const hex = toHex(q)
  const matches = useMemo(() => {
    if (!q || hex) return []
    const s = q.toLowerCase()
    return TOOLS.filter((t) => `${t.name} ${t.line} ${t.family} ${t.keywords.join(' ')}`.toLowerCase().includes(s))
  }, [q, hex])
  const brandMatches = q && !hex ? projects.filter((p) => (p.name || '').toLowerCase().includes(q.toLowerCase())) : []

  const onQuery = (v) => {
    setQuery(v)
    const h = toHex(v)
    setHexOver(h)
    if (h) setPicked('contrast')
  }
  const onKey = (e) => {
    if (e.key === 'Escape' && query) { e.preventDefault(); onQuery(''); return }
    if (e.key === 'ArrowDown') {
      const f = document.querySelector('.dc-launch [data-nav]')
      if (f) { e.preventDefault(); e.stopPropagation(); f.focus() }
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      const a = q ? document.querySelector('.dc-launch [data-go]') : lastId ? document.querySelector(`.dc-launch [data-pick="${lastId}"]`) : null
      a?.click()
    }
  }
  // Arrow keys move between the list's rows; Up from the first goes back to the search; "/" jumps to the search.
  const onListKey = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const all = [...e.currentTarget.querySelectorAll('[data-nav]')]
    const i = all.indexOf(document.activeElement)
    if (i < 0) return
    e.preventDefault()
    if (e.key === 'ArrowUp' && i === 0) { document.getElementById('dc-q')?.focus(); return }
    all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus()
  }
  useEffect(() => {
    const onSlash = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      if (document.activeElement?.matches?.('input, textarea, select, [contenteditable]')) return
      e.preventDefault()
      document.getElementById('dc-q')?.focus()
    }
    window.addEventListener('keydown', onSlash)
    return () => window.removeEventListener('keydown', onSlash)
  }, [])

  // The band's content for one tool (the stage on a wide screen, the open row on a phone). No picture: the strip is
  // the brand it will open with, so it changes when the chip does.
  const minis = useMemo(() => projects.map(miniOf), [projects])
  const stripColours = loading ? [] : brand.example ? KIT_COLOURS.map((c) => c.hex) : brand.colours.slice(0, 4)
  const band = (tt, inRow) => {
    const part = loading ? null : partLineOf(project, tt)
    const u = use[tt.id]
    const again = !!u && tt.id === lastId && !hex
    const showChips = projects.length > 1 && tt.id !== 'emoji'
    // two chips fit a row with their names whole; the rest are counted, and the chosen brand always has a chip
    const CHIPS = 2
    const shown = inRow ? 1 : CHIPS
    const chipIx = projects.slice(0, shown).map((_, i) => i)
    if (brandIx >= shown && brandIx < projects.length) chipIx[shown - 1] = brandIx
    const chips = chipIx.map((i) => ({ p: projects[i], i }))
    const more = projects.length - chips.length
    let meta = project ? `Opens with ${project.name || 'your brand'}` : 'Opens with a starting colour'
    if (hex) meta = `Opens with ${hex}`
    else if (!project && u) meta = timed && u.last ? `Last opened ${whenOf(tt.id)}` : whenOf(tt.id)
    return (
      <>
        <div className="dc-strip" key={`${stripColours.join()}${loading}`} aria-hidden="true">
          {loading ? [0, 1, 2, 3].map((i) => <i key={i} className="sk" />) : stripColours.map((c, i) => <i key={`${c}${i}`} style={{ background: c }} />)}
        </div>
        <div className="dc-band">
          <div className="top">
            {!inRow && <h2>{tt.name}</h2>}
            <p className="job">{tt.line}</p>
            {part && (
              <p className="dc-part">
                {part.plain || <><b>{part.name}</b>{part.rest}</>}
              </p>
            )}
          </div>
          <div className="act">
            {showChips && (
              <div className="dc-onbrand" role="group" aria-label="Shown with">
                <p className="lb"><span>Shown with</span>{more > 0 && <span>{`+${more} more`}</span>}</p>
                {chips.map(({ p, i }) => (
                  <button key={p.id} type="button" aria-pressed={i === brandIx} onClick={() => setBrandIx(i)} title={p.name}>
                    <span className="ms" aria-hidden="true">
                      {minis[i]?.colours.length
                        ? minis[i].colours.slice(0, 3).map((c, k) => <i key={k} style={{ background: c }} />)
                        : [0, 1, 2].map((k) => <i key={k} className="none" />)}
                    </span>
                    <span className="bnm">{p.name}</span>
                  </button>
                ))}
              </div>
            )}
            <Link className="dc-btn" {...carryColour(tt, hex)}>{`${again ? 'Reopen' : 'Open'} ${tt.name}`}</Link>
            <span className="meta">{meta}</span>
          </div>
        </div>
      </>
    )
  }
  const expand = (tt) => band(tt, true)

  const row = (t, meta, group, extra = {}) => (
    <Row
      key={`${group}:${t.id}`} t={t} meta={meta} pinned={pins.includes(t.id)} onPin={togglePin} signedOut={signedOut}
      picked={t.id === picked} onPick={pickSoon} narrow={narrow} lastUsed={t.id === lastId && !!lastText && meta === lastText}
      open={openRow === `${group}:${t.id}`} onToggle={() => setOpenRow(openRow === `${group}:${t.id}` ? null : `${group}:${t.id}`)}
      xp={expand(t)} {...extra}
    />
  )

  const hint = hex
    ? `Pick a tool to open it with ${hex}.`
    : lastId ? `Enter reopens ${toolById(lastId).name}.${narrow ? '' : ' Point at a tool to see it here.'}` : 'Try a tool name, or a hex like #E8B23A.'

  const t = toolById(picked) || TOOLS[0]

  const hexRows = hex ? [['contrast', `Check ${hex} for contrast`], ['tint', `Make tints of ${hex}`], ['palette', `Start a palette from ${hex}`]] : []

  return (
    <div className="dc-split">
      <nav className="dc-launch" aria-labelledby="dc-h" onKeyDown={onListKey}>
        <h1 id="dc-h">Your tools</h1>
        <div className="dc-find" role="search">
          <label htmlFor="dc-q">Find a tool, or paste a colour</label>
          <div className="fbox">
            {hex
              ? <i className="swatch" style={{ background: hex }} aria-hidden="true" />
              : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" /><path d="M16 16l5 5" /></svg>}
            <input id="dc-q" type="text" autoComplete="off" spellCheck="false" placeholder="Find a tool, or paste a colour" aria-describedby="dc-hint" value={query} onChange={(e) => onQuery(e.target.value)} onKeyDown={onKey} />
            <kbd aria-hidden="true">/</kbd>
          </div>
          <p className="qh" id="dc-hint">{hint}</p>
        </div>

        <div id="dc-lists">
          {q ? (
            hex ? (
              <div className="dc-grp">
                <h2>{`Use ${hex} in`}</h2>
                <ul>{hexRows.map(([id, label], i) => {
                  const tt = toolById(id)
                  if (!tt) return null
                  return (
                    <li key={id} className={`dc-it hexrow${!narrow && id === picked ? ' on' : ''}`} data-id={id}>
                      <span className="ic sw" style={{ background: hex }} aria-hidden="true" />
                      <Link className="nm" {...carryColour(tt, hex)} data-nav data-pick={id} {...(i === 0 ? { 'data-go': true } : {})} onFocus={() => pickSoon(id)}>{label}</Link>
                      <span className="w">{tt.name}</span>
                    </li>
                  )
                })}</ul>
              </div>
            ) : (
              <>
                {matches.length > 0 && (
                  <div className="dc-grp">
                    <h2>Tools</h2>
                    <ul>{matches.map((tt, i) => row(tt, tt.line, 'q', { go: i === 0 }))}</ul>
                  </div>
                )}
                {brandMatches.length > 0 && (
                  <div className="dc-grp">
                    <h2>Brands</h2>
                    <ul>{brandMatches.map((p) => <li key={p.id} className="dc-bm"><Link className="bn" to={`/projects/${encodeURIComponent(p.id)}`} data-nav>{p.name}</Link></li>)}</ul>
                  </div>
                )}
                {!matches.length && !brandMatches.length && (
                  <p className="dc-empty" role="status">{`Nothing matches “${q}”. Try a tool name, a brand, or a hex like #E8B23A.`}</p>
                )}
              </>
            )
          ) : (
            <>
              {narrow && lastId && (
                <section className="dc-peek" aria-labelledby="dc-pk">
                  <h2 id="dc-pk">{timed ? lastText : 'Most opened'}</h2>
                  <Link className="dc-btn" to={toolById(lastId).href}>{`Reopen ${toolById(lastId).name}`}</Link>
                </section>
              )}
              {pins.length > 0 && <div className="dc-grp"><h2>Pinned</h2><ul>{pins.map((id) => row(toolById(id), whenOf(id), 'pin'))}</ul></div>}
              {recent.length > 0 && <div className="dc-grp"><h2>{timed ? 'Recent' : 'Opened before'}</h2><ul>{recent.map((id) => row(toolById(id), id === lastId ? lastText : whenOf(id), 'rec'))}</ul></div>}
              {!usedIds.length && !pins.length && FIRST_TOOLS.length > 0 && (
                <div className="dc-grp"><h2>Three to try first</h2><ul>{FIRST_TOOLS.map((id) => row(toolById(id), toolById(id).line, 'try'))}</ul></div>
              )}
              {narrow && children}
              <div className="dc-grp">
                <h2 id="dc-all">{`All ${TOOLS.length} tools`}</h2>
                <div className="dc-fams" role="group" aria-labelledby="dc-all">
                  {FAMILIES.map((f) => <button key={f} type="button" aria-pressed={f === fam} onClick={() => setFam(f)}>{f}</button>)}
                </div>
                <ul>{TOOLS.filter((tt) => tt.family === fam).map((tt) => row(tt, whenOf(tt.id), 'all'))}</ul>
              </div>
            </>
          )}
          {q && narrow && children}
        </div>
        <p className="dc-sr" role="status" aria-live="polite">{say || (q ? (hex ? 'Three tools for this colour' : `${matches.length + brandMatches.length} matches`) : '')}</p>
      </nav>

      {!narrow && (
        <div className="dc-main">
          <aside className="dc-stage" aria-label={`${t.name}, opens with ${hex || project?.name || 'a starting colour'}`}>
            {band(t, false)}
          </aside>
          {children}
        </div>
      )}
      {loading && <span className="dc-sr">Loading brands</span>}
    </div>
  )
}
