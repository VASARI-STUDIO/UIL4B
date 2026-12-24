import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph, PauseIcon } from './BookmarkGlyphs.jsx'
import BookmarkTool from './BookmarkTool.jsx'
import { MARKS } from './bookmarkMarks.js'
import { GROUPS, TOOLS, bookmarksOf } from './bookmarksData.js'
import { useBookmarkFonts } from './bookmarksFonts.js'
import { preloadToolPictures } from './bookmarkPhotos.js'
import { linePath, windowLine } from './bookmarkLines.js'
import { useAutoplaySlot } from './useAutoplaySlot.js'
import { useReducedMotion } from './useReducedMotion.js'
import '../../styles/pages/home-bookmarks.css'

// THE BOOKMARKS SECTION (`#bookmarks`) FROM 768px UP. Phones have their own (phone/PhoneBookmarks.jsx).
//
// Every bookmark's name stands on one side or the other, and its own line runs into the app in the
// middle. The app always shows a real tool: the one that does the job of the lit name. One button runs
// all the names in and opens the app to every tool, each a link.
//
// - The names are one set of radio buttons: one Tab stop, arrows to move, a tap or a pointer to light.
// - The first few tools show by themselves as the section arrives, then it rests. The pause button
//   holds and replays that, and any other use of the section ends it, so the card's link never
//   changes under a pointer or a finger.
// - With reduced motion nothing plays and there is nothing to pause.

const STEP_MS = 1700
const GATHER_MS = 560
// Between a name and its line, and from there to where the lines bend: less where the page is narrow.
const gaps = (width) => (width < 860 ? [12, 6] : [16, 12])
const NAME_PAD = 6 // each side of a name, inside its focus ring (home-bookmarks.css)
const firstOf = (key) => MARKS.findIndex((m) => m.key === key)
const SHOW = ['palette', 'gallery', 'icons', 'convert', 'gradient'].map(firstOf)
// The two sides, as folder numbers: Colours and Icons, then Fonts and Images.
const SIDES = [[0, 2], [1, 3]]
const joinAnd = (names) => names.join(' and ')
const colours = (m) => ({ '--mark': m.dark, '--mark-light': m.light })

// The list is noted in this page's own history entry, so Back from a tool finds it still open.
const wasOpen = () => typeof window !== 'undefined' && !!window.history.state?.bookmarksOpen
const noteOpen = (open) => {
  try { window.history.replaceState({ ...window.history.state, bookmarksOpen: open }, '') } catch { /* Back finds the names */ }
}

const Logo = () => (
  <span className="bm-logo" aria-hidden="true">
    <svg viewBox="0 0 323.61 200" fill="currentColor"><path d="M0 0H100V123.61A123.61 123.61 0 0 0 126.43 200H76.39A76.39 76.39 0 0 1 0 123.61Z" /><path d="M125 0H177.79A47.21 47.21 0 0 1 225 47.21V125H276.39A47.21 47.21 0 0 1 323.61 172.21V200H201.39A76.39 76.39 0 0 1 125 123.61Z" /></svg>
  </span>
)

export default function HomeBookmarks() {
  const reduced = useReducedMotion()
  const [section, setSection] = useState(null)
  const [stage, setStage] = useState(null)
  const playing = useAutoplaySlot('tour', stage)
  useBookmarkFonts(section)

  const [lit, setLit] = useState(SHOW[0])
  const [run, setRun] = useState(() => !wasOpen())
  const [seen, setSeen] = useState(wasOpen)
  // Somebody is choosing: the names that are not lit step back.
  const [choosing, setChoosing] = useState(false)
  // 'names', 'going' while they run into the app, 'app' once its tools are listed.
  const [view, setView] = useState(() => (wasOpen() ? 'app' : 'names'))
  const [lines, setLines] = useState(null)
  const app = useRef(null)
  const opened = useRef(false)

  if (playing && !seen) { setSeen(true); preloadToolPictures() }

  const mark = MARKS[lit]
  const tool = TOOLS.findIndex((t) => t.key === mark.key)
  const open = view === 'app'

  // Where each line starts and ends, read from the names as they are laid out.
  const measure = useCallback(() => {
    if (!stage || !stage.offsetWidth) return
    const box = stage.getBoundingClientRect()
    const scale = box.width / stage.offsetWidth
    const W = stage.offsetWidth
    const H = stage.offsetHeight
    const [gap, lead] = gaps(W)
    // Centred by a transform, so offsetTop is the middle of it.
    const middle = stage.querySelector(open ? '.bm-win' : '.bm-app')
    const half = middle.offsetWidth / 2
    const mid = middle.offsetTop
    const names = [...stage.querySelectorAll('.bm-name')].map((el) => {
      const r = el.getBoundingClientRect()
      return { el, k: Number(el.dataset.k), w: r.width / scale - NAME_PAD * 2, x: (r.left - box.left) / scale + NAME_PAD, y: (r.top - box.top + r.height / 2) / scale }
    })
    const next = []
    SIDES.forEach((folders, side) => {
      const mine = names.filter((n) => folders.includes(MARKS[n.k].group))
      const bend = Math.max(...mine.map((n) => n.w)) + gap + lead
      mine.forEach((n, i) => {
        const row = i - (mine.length - 1) / 2
        const at = { W, mid, half, tall: middle.offsetHeight, side, y: n.y, row }
        n.el.style.setProperty('--dx', `${W / 2 - (n.x + n.w / 2)}px`)
        n.el.style.setProperty('--dy', `${mid - n.y}px`)
        next.push(open ? { k: n.k, ...windowLine(at) } : { k: n.k, ...linePath({ ...at, start: n.w + gap, bend }) })
      })
    })
    setLines({ W, H, half, items: next })
  }, [stage, open])

  useLayoutEffect(() => {
    if (!stage) return undefined
    const watch = new ResizeObserver(measure)
    watch.observe(stage)
    // The names are wider or narrower once their own face has loaded.
    stage.querySelectorAll('.bm-side').forEach((el) => watch.observe(el))
    return () => watch.disconnect()
  }, [stage, measure])

  // The opening show: each tool in SHOW once, then it rests on the last.
  const at = SHOW.indexOf(lit)
  useEffect(() => {
    if (!run || !playing || reduced || view !== 'names') return undefined
    const timer = setTimeout(() => {
      if (at === SHOW.length - 1) setRun(false)
      else setLit(SHOW[at + 1])
    }, STEP_MS)
    return () => clearTimeout(timer)
  }, [run, playing, reduced, view, at])

  const take = () => setRun(false)
  const light = (k) => { take(); setChoosing(true); setLit(k) }
  const isMouse = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen'
  const toggle = () => {
    if (!run) { setChoosing(false); setLit(SHOW[0]) }
    setRun(!run)
  }

  const gather = () => {
    take()
    opened.current = true
    noteOpen(true)
    setChoosing(false)
    setView(reduced ? 'app' : 'going')
  }
  useEffect(() => {
    if (view === 'going') {
      const timer = setTimeout(() => setView('app'), GATHER_MS)
      return () => clearTimeout(timer)
    }
    if (view === 'app' && opened.current && app.current) {
      const list = app.current
      list.focus({ preventScroll: true })
      // In a short window the list can open with its first row under the page's header.
      const clear = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + parseFloat(getComputedStyle(list).scrollMarginTop)
      if (list.getBoundingClientRect().top < clear) list.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
    }
    return undefined
  }, [view, reduced])

  const isHot = (k) => !open && MARKS[k].key === mark.key

  return (
    <section id="bookmarks" ref={setSection} className="bm" aria-labelledby="bm-h">
      <h2 id="bm-h" className="bm-h" tabIndex={-1}>Say goodbye to bookmark folders.</h2>

      <div
        ref={setStage}
        className="bm-stage"
        data-view={view}
        data-seen={seen || choosing || reduced || undefined}
        data-choosing={choosing || undefined}
        onPointerLeave={(e) => { if (isMouse(e) && !e.currentTarget.contains(document.activeElement)) setChoosing(false) }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setChoosing(false) }}
      >
        {lines && (
          <svg key={open ? 'app' : 'names'} className="bm-lines" width={lines.W} height={lines.H} aria-hidden="true">
            {lines.items.map((l) => (l.d ? (
              <g key={l.k} data-hot={isHot(l.k) || undefined} style={{ ...colours(MARKS[l.k]), '--k': l.k }}>
                <path d={l.d} pathLength="1" />
                {!open && <circle cx={l.x} cy={l.y} r="2.5" />}
              </g>
            ) : null))}
          </svg>
        )}

        <fieldset className="bm-names" inert={view !== 'names'}>
          <legend className="sr-only">Bookmarks, and the tool that does the job of each</legend>
          {SIDES.map((folders, side) => (
            <div key={side} className="bm-side">
              {folders.map((g) => (
                <div key={g} className="bm-group">
                  {MARKS.map((m, k) => (m.group === g ? (
                    <label
                      key={m.title}
                      className="bm-name"
                      data-k={k}
                      data-hot={isHot(k) || undefined}
                      style={{ ...colours(m), '--k': k }}
                      onPointerEnter={(e) => { if (isMouse(e)) light(k) }}
                      onClick={() => light(k)}
                    >
                      <input type="radio" name="bm-name" className="sr-only" checked={k === lit} onChange={() => light(k)} onFocus={() => { take(); setChoosing(true) }} />
                      {m.title}<span className="sr-only"> replaced by {m.tool}</span>
                    </label>
                  ) : null))}
                </div>
              ))}
            </div>
          ))}
        </fieldset>

        <div className="bm-app" inert={view !== 'names'} onPointerEnter={take} onFocus={take}>
          {/* Pressing the app does what the button under it does. */}
          <div className="bm-app-h" onClick={gather}><Logo />UI L4B toolkit</div>
          <Link to={TOOLS[tool].href} className="bm-tool">
            <span key={mark.key} className="bm-art" aria-hidden="true"><BookmarkTool name={mark.key} /></span>
            <span className="bm-what">
              <b>{TOOLS[tool].name}<svg className="mi-nx" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></b>
              {/* One string, so a shorter line never pulls the end of the last one up. The last two words stay together. */}
              <span>{`Does the job of ${joinAnd(bookmarksOf(tool))}.`.replace(/ (?=\S+$)/, '\u00A0')}</span>
            </span>
          </Link>
        </div>

        {open && (
          <div className="bm-win" ref={app} role="group" aria-label="The tools in UI L4B" tabIndex={-1}>
            <p className="bm-win-h"><Logo />{`${MARKS.length} bookmarks. One app.`}</p>
            {GROUPS.map((name, g) => (
              <div key={name} className="bm-row" style={colours(MARKS.find((m) => m.group === g))}>
                <h3>{name}</h3>
                <ul role="list">
                  {TOOLS.map((t) => (t.group === g ? <li key={t.id}><Link to={t.href}><Glyph name={t.key} />{t.name}</Link></li> : null))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* The first button is one element with two labels, so focus stays on it when the names come back. */}
        <div className="bm-acts" inert={view === 'going'}>
          {open ? (
            <button type="button" className="bm-act ui-pill-out" onClick={() => { noteOpen(false); setView('names') }}>Show the bookmarks again</button>
          ) : (
            <>
              <button type="button" className="bm-act ui-pill-out" onClick={gather}>Put them in one app</button>
              {!reduced && (
                <button type="button" className="bm-pause" aria-label={run ? 'Pause the tools' : 'Play the tools'} title={run ? 'Pause' : 'Play'} onClick={toggle}>
                  <PauseIcon stopped={!run} />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
