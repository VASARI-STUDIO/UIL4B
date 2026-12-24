import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '../BookmarkGlyphs'
import BookmarkSample from '../BookmarkSample'
import { MARKS } from '../bookmarkMarks'
import { TOOLS } from '../bookmarksData'
import { useAutoplaySlot } from '../useAutoplaySlot'
import { useReducedMotion } from '../useReducedMotion'
import '../../../styles/pages/home-phone-bookmarks.css'

// THE BOOKMARKS ON A PHONE. Every name hangs side by side and runs down a line into the app. A finger
// drawn across them lights one at a time, and the card under them names it and opens the tool that
// does its job. One button runs all of them into the app and lists the tools.
//
// - The strip takes sideways movement only (`touch-action: pan-y`), so the page always scrolls.
// - Under the picture there is a slider for the keyboard and a real list of links for a screen reader.
// - The first names light by themselves, once, as the section arrives. With reduced motion nothing
//   plays: the first name is already lit.

const LINES_H = 50
const PAD = 8
const TILE = 52 // the app tile's centre once it has moved to the card's left edge
const NAME = 12 // a name's size in px, whatever the visitor's text size
const MOVE_MS = 420
const SHOW = [0, 2, 4, 6] // the names that light by themselves
const SHOW_MS = 850

const xOf = (k, width) => PAD + ((width - PAD * 2) / MARKS.length) * (k + 0.5)
const kOf = (x, width) => Math.max(0, Math.min(MARKS.length - 1, Math.floor((x - PAD) / ((width - PAD * 2) / MARKS.length))))
const ease = (t) => 1 - (1 - t) ** 3

const Logo = () => (
  <svg viewBox="0 0 323.61 200" fill="currentColor" aria-hidden="true"><path d="M0 0H100V123.61A123.61 123.61 0 0 0 126.43 200H76.39A76.39 76.39 0 0 1 0 123.61Z" /><path d="M125 0H177.79A47.21 47.21 0 0 1 225 47.21V125H276.39A47.21 47.21 0 0 1 323.61 172.21V200H201.39A76.39 76.39 0 0 1 125 123.61Z" /></svg>
)

// Drawn once. A finger can cross all 26 in half a second, so a step only moves `data-on`
// (see `both` below) and swaps the card: none of these render again.
const Names = memo(function Names() {
  return (
    <div className="phb-names" aria-hidden="true">
      {MARKS.map((m, k) => <span key={m.title} style={{ '--k': k, '--mark': m.dark, '--mark-light': m.light }}><b>{m.title}</b></span>)}
      <i className="phb-probe">M</i>
    </div>
  )
})
const Lines = memo(function Lines() {
  return (
    <svg className="phb-lines" height={LINES_H} aria-hidden="true">
      {MARKS.map((m, k) => <path key={m.title} pathLength="1" style={{ '--k': k, '--mark': m.dark, '--mark-light': m.light }} />)}
    </svg>
  )
})
const List = memo(function List() {
  return (
    <ul className="sr-only">
      {MARKS.map((m) => <li key={m.title}><Link to={m.href} tabIndex={-1}>{m.title}, replaced by {m.tool}</Link></li>)}
    </ul>
  )
})

export default function PhoneBookmarks() {
  const reduced = useReducedMotion()
  const [stage, setStage] = useState(null)
  const playing = useAutoplaySlot('tour', stage)
  // Which name is lit; -1 before the first one.
  const [lit, setLit] = useState(-1)
  const [seen, setSeen] = useState(false)
  // 'names', 'going' while they run into the app, 'app' once its tools are listed.
  const [view, setView] = useState('names')
  const width = useRef(0)
  const at = useRef(0) // 0 with the app in the middle, 1 with it at the card's edge
  const tile = useRef(null)
  const tools = useRef(null)
  const again = useRef(null)
  const took = useRef(false) // somebody has taken over from the opening show
  const start = useRef(null)
  const back = useRef(false)

  const now = reduced && lit < 0 ? 0 : lit
  const mark = now < 0 ? null : MARKS[now]
  if (playing && !seen) setSeen(true)

  const draw = useCallback(() => {
    const w = width.current
    if (!w || !stage) return
    const mid = w / 2 + (TILE - w / 2) * at.current
    const spread = 2.1 - at.current
    stage.querySelectorAll('.phb-lines path').forEach((el, k) => {
      const x = xOf(k, w)
      const end = mid + (k - (MARKS.length - 1) / 2) * spread
      el.setAttribute('d', `M${x} 0C${x} ${LINES_H * 0.62} ${end} ${LINES_H * 0.3} ${end} ${LINES_H}`)
    })
    if (tile.current) tile.current.style.transform = `translateX(${mid - 32}px)`
  }, [stage])

  useLayoutEffect(() => {
    if (!stage) return undefined
    const size = () => { width.current = stage.clientWidth; stage.style.setProperty('--w', `${stage.clientWidth}px`); draw() }
    size()
    const watch = new ResizeObserver(size)
    watch.observe(stage)
    const probe = stage.querySelector('.phb-probe')
    if (!probe) return () => watch.disconnect() // the tools are listed, so there are no names
    // Some browsers enlarge the names anyway, and 26 of them no longer fit: draw them back to size.
    const names = probe.parentElement
    const fit = () => {
      const by = NAME / (probe.getBoundingClientRect().height || NAME)
      if (by < 0.95) { names.style.setProperty('--fit', by); names.setAttribute('data-fit', '') } else names.removeAttribute('data-fit')
    }
    fit()
    const text = new ResizeObserver(fit)
    text.observe(probe)
    return () => { watch.disconnect(); text.disconnect() }
  }, [stage, view, draw])

  useLayoutEffect(() => {
    if (!stage || now < 0) return undefined
    const names = stage.querySelectorAll('.phb-names span')
    const both = [names[now], stage.querySelectorAll('.phb-lines path')[now]]
    const sides = [names[now - 1], names[now + 1]].filter(Boolean)
    both.forEach((el) => el.setAttribute('data-on', ''))
    sides.forEach((el) => el.setAttribute('data-under', ''))
    return () => {
      both.forEach((el) => el.removeAttribute('data-on'))
      sides.forEach((el) => el.removeAttribute('data-under'))
    }
  }, [stage, now])

  // The app slides to the card's edge when the first name lights.
  const on = now >= 0
  useLayoutEffect(() => {
    if (!on || at.current === 1) return undefined
    if (reduced) { at.current = 1; draw(); return undefined }
    let frame = 0
    const from = performance.now()
    const step = (t) => {
      const p = Math.min(1, Math.max(0, (t - from) / MOVE_MS))
      at.current = p === 1 ? 1 : ease(p)
      draw()
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [on, reduced, draw])

  // The opening show: each name in SHOW, once.
  const next = SHOW[SHOW.indexOf(lit) + 1]
  useEffect(() => {
    if (!playing || reduced || took.current || next === undefined || view !== 'names') return undefined
    const timer = setTimeout(() => { if (!took.current) setLit(next) }, lit < 0 ? 1100 : SHOW_MS)
    return () => clearTimeout(timer)
  }, [playing, reduced, next, lit, view])

  const light = (k) => { took.current = true; setLit(k) }
  const pointAt = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    light(kOf(((e.clientX - box.left) / box.width) * width.current, width.current))
  }
  const strip = {
    onPointerDown: (e) => {
      start.current = { x: e.clientX, y: e.clientY, on: e.pointerType === 'mouse' }
      if (start.current.on) pointAt(e)
    },
    // A finger lights nothing until it has clearly moved sideways, so a scroll that starts here doesn't.
    onPointerMove: (e) => {
      if (e.pointerType === 'mouse') { pointAt(e); return }
      const s = start.current
      if (!s) return
      if (!s.on && Math.abs(e.clientX - s.x) > 5 && Math.abs(e.clientX - s.x) > Math.abs(e.clientY - s.y)) s.on = true
      if (s.on) pointAt(e)
    },
    onPointerUp: (e) => { if (start.current) pointAt(e); start.current = null },
    onPointerCancel: () => { start.current = null },
  }

  const gather = () => {
    took.current = true
    if (reduced) { setView('app'); return }
    setView('going')
  }
  useEffect(() => {
    if (view === 'going') {
      const timer = setTimeout(() => setView('app'), 620)
      return () => clearTimeout(timer)
    }
    if (view === 'app') { back.current = true; tools.current?.focus({ preventScroll: true }) }
    if (view === 'names' && back.current) { back.current = false; again.current?.focus({ preventScroll: true }) }
    return undefined
  }, [view])

  return (
    <section id="bookmarks" className="phb" aria-labelledby="bm-h">
      <h2 id="bm-h" className="phb-h" tabIndex={-1}>Say goodbye to bookmark folders.</h2>

      {view === 'app' ? (
        <div className="phb-stage phb-app" ref={tools} role="group" aria-label="The tools in UI L4B" tabIndex={-1}>
          <p><i><Logo /></i>{`${MARKS.length} bookmarks. One app.`}</p>
          <div className="phb-tools">
            {TOOLS.map((t) => (
              <Link key={t.id} to={t.href} style={{ '--mark': MARKS.find((m) => m.key === t.key).dark, '--mark-light': MARKS.find((m) => m.key === t.key).light }}>
                <Glyph name={t.key} size={20} />{t.name}
              </Link>
            ))}
            <button type="button" onClick={() => setView('names')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3" /></svg>
              Show the names
            </button>
          </div>
        </div>
      ) : (
        <div className="phb-stage" ref={setStage} data-seen={seen || reduced || undefined} data-lit={on || undefined} data-going={view === 'going' || undefined} inert={view === 'going'}>
          <div className="phb-strip" {...strip}>
            <Names />
            <Lines />
            <input
              type="range"
              min="1"
              max={MARKS.length}
              value={Math.max(0, now) + 1}
              aria-label="Bookmarks"
              aria-valuetext={mark ? `${mark.title}, replaced by ${mark.tool}` : `${MARKS.length} bookmarks`}
              onChange={(e) => light(Number(e.target.value) - 1)}
            />
          </div>
          <div className="phb-card">
            {mark && (
              <Link to={mark.href} aria-label={`Open ${mark.tool}. It replaces ${mark.title}.`}>
                <span key={mark.title} className="phb-what" style={{ '--mark': mark.dark, '--mark-light': mark.light }}>
                  <b>{mark.title}</b>
                  <span><em>Open </em>{mark.tool}</span>
                </span>
                <span className="phb-art" aria-hidden="true"><BookmarkSample name={mark.key} /></span>
              </Link>
            )}
            <span className="phb-tile" ref={tile} aria-hidden="true" onClick={gather}><i><Logo /></i></span>
          </div>
          <button ref={again} type="button" className="phb-all ui-pill-out" onClick={gather}>Put them in one app</button>
        </div>
      )}
      {view !== 'app' && <List />}
    </section>
  )
}
