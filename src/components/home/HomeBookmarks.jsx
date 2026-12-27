import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from './BookmarkGlyphs.jsx'
import BookmarkTool from './BookmarkTool.jsx'
import { MARKS } from './bookmarkMarks.js'
import { GROUPS, TOOLS, bookmarksOf } from './bookmarksData.js'
import { useBookmarkFonts } from './bookmarksFonts.js'
import { preloadToolPictures } from './bookmarkPhotos.js'
import { linePath, windowLine } from './bookmarkLines.js'
import { useAutoplaySlot } from './useAutoplaySlot.js'
import { useGathered } from './useGathered.js'
import { useReducedMotion } from './useReducedMotion.js'
import useMediaQuery from '../../hooks/useMediaQuery.js'
import '../../styles/pages/home-bookmarks.css'

// THE BOOKMARKS SECTION (`#bookmarks`) FROM 768px UP. Phones have their own (phone/PhoneBookmarks.jsx).
//
// Every bookmark's name stands on one side or the other, and its own line runs into the app in the
// middle. The app always shows a real tool: the one that does the job of the lit name. Scrolling on holds
// the section still while all the names run in and the app opens to every tool, each a link (useGathered.js).
//
// - The names are one set of radio buttons: one Tab stop, arrows to move, a tap or a pointer to light.
// - The first few tools show by themselves as the section arrives, once and for under five seconds, so
//   there is nothing to pause. Any use of the section ends that, so the card's link never changes under
//   a pointer or a finger.
// - With reduced motion nothing plays.
// - A window too short to hold all the names at once (a phone held sideways) keeps them, with the list below.

const STEP_MS = 1700
// The names' run and the list's opening, as home-bookmarks.css times them.
const RUN_MS = 610
const OPEN_MS = 340
// Between a name and its line, and from there to where the lines bend: less where the page is narrow.
const gaps = (width) => (width < 860 ? [12, 6] : [16, 12])
// Shorter than the bar, the gap under the heading and the names together (home-bookmarks.css).
const SHORT = '(max-height: 599px)'
const NAME_PAD = 6 // each side of a name, inside its focus ring (home-bookmarks.css)
const firstOf = (key) => MARKS.findIndex((m) => m.key === key)
const SHOW = ['palette', 'gallery', 'icons'].map(firstOf)
// The two sides, as folder numbers: Colours and Icons, then Fonts and Images.
const SIDES = [[0, 2], [1, 3]]
const joinAnd = (names) => names.join(' and ')
const colours = (m) => ({ '--mark': m.dark, '--mark-light': m.light })

export const Logo = () => (
  <span className="bm-logo" aria-hidden="true">
    <svg viewBox="0 0 323.61 200" fill="currentColor"><path d="M0 0H100V123.61A123.61 123.61 0 0 0 126.43 200H76.39A76.39 76.39 0 0 1 0 123.61Z" /><path d="M125 0H177.79A47.21 47.21 0 0 1 225 47.21V125H276.39A47.21 47.21 0 0 1 323.61 172.21V200H201.39A76.39 76.39 0 0 1 125 123.61Z" /></svg>
  </span>
)

/** On its own, the whole section. `scene` (move/HomeMove.jsx) takes the names, their lines and the app card
 *  into the one screen's stage instead, and says what shows: { view, screen, onNames }. */
export default function HomeBookmarks({ scene }) {
  const reduced = useReducedMotion()
  const [section, setSection] = useState(null)
  const [heading, setHeading] = useState(null)
  const [track, setTrack] = useState(null)
  const [stage, setStage] = useState(null)
  const playing = useAutoplaySlot('tour', stage)
  useBookmarkFonts(section)

  const short = useMediaQuery(SHORT)

  const [lit, setLit] = useState(SHOW[0])
  const [run, setRun] = useState(true)
  const [seen, setSeen] = useState(false)
  // Somebody is choosing: the names that are not lit step back.
  const [choosing, setChoosing] = useState(false)
  const [lines, setLines] = useState(null)
  const inScene = !!scene
  const own = useGathered({ heading, track, reduced, run: RUN_MS, open: OPEN_MS, off: short || inScene, drawn: !!lines })
  const view = scene ? scene.view : own.view
  const { hold } = own
  const pinned = inScene || own.pinned
  const measured = useRef('') // the stage's size when the names were last read

  if (playing && !seen) { setSeen(true); preloadToolPictures() }

  const mark = MARKS[lit]
  const tool = TOOLS.findIndex((t) => t.key === mark.key)
  const open = view === 'app'
  const moving = view === 'going'
  if (view !== 'names' && (run || choosing)) { setRun(false); setChoosing(false) }

  // Where each line starts and ends, read from the names as they are laid out.
  const measure = useCallback(() => {
    if (!stage || !stage.offsetWidth) return
    const box = stage.getBoundingClientRect()
    const scale = box.width / stage.offsetWidth
    const W = stage.offsetWidth
    const H = stage.offsetHeight
    const size = `${W} ${H}`
    if (moving && measured.current === size) return
    measured.current = size
    const [gap, lead] = gaps(W)
    // Centred by a transform, so offsetTop is the middle of it.
    const app = stage.querySelector(inScene ? '.mv-card' : '.bm-app')
    const win = stage.querySelector(':scope > .bm-win')
    const mid = inScene ? H / 2 : app.offsetTop
    const names = [...stage.querySelectorAll('.bm-name')].map((el) => {
      // On the move a name is not where it stands, and only its offsets still say where that is.
      if (moving) return { el, k: Number(el.dataset.k), w: el.offsetWidth - NAME_PAD * 2, x: el.offsetLeft + NAME_PAD, y: el.offsetTop + el.offsetHeight / 2 }
      const r = el.getBoundingClientRect()
      return { el, k: Number(el.dataset.k), w: r.width / scale - NAME_PAD * 2, x: (r.left - box.left) / scale + NAME_PAD, y: (r.top - box.top + r.height / 2) / scale }
    })
    // The names' lines and the list's, kept apart: whichever shows has its own from the first frame.
    const toNames = []
    const toList = []
    SIDES.forEach((folders, side) => {
      const mine = names.filter((n) => folders.includes(MARKS[n.k].group))
      const bend = Math.max(...mine.map((n) => n.w)) + gap + lead
      mine.forEach((n, i) => {
        const row = i - (mine.length - 1) / 2
        const at = (box) => ({ W, mid, half: box.offsetWidth / 2, tall: box.offsetHeight, side, y: n.y, row })
        n.el.style.setProperty('--dx', `${W / 2 - (n.x + n.w / 2)}px`)
        n.el.style.setProperty('--dy', `${mid - n.y}px`)
        toNames.push({ k: n.k, ...linePath({ ...at(app), start: n.w + gap, bend }) })
        if (win) toList.push({ k: n.k, ...windowLine(at(win)) })
      })
    })
    setLines({ W, H, toNames, toList })
  }, [stage, moving, inScene])

  useLayoutEffect(() => {
    if (!stage) return undefined
    const watch = new ResizeObserver(measure)
    watch.observe(stage)
    // The names are wider or narrower once their own face has loaded.
    stage.querySelectorAll('.bm-side').forEach((el) => watch.observe(el))
    return () => watch.disconnect()
    // The list is measured as it opens.
  }, [stage, measure, open])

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
  const isHot = (k) => !open && MARKS[k].key === mark.key

  const card = (
    <Link to={TOOLS[tool].href} className="bm-tool">
      <span key={mark.key} className="bm-art" aria-hidden="true"><BookmarkTool name={mark.key} /></span>
      <span className="bm-what">
        <b>{TOOLS[tool].name}<svg className="mi-nx" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></b>
        {/* One string, so a shorter line never pulls the end of the last one up. The last two words stay together. */}
        <span>{`Does the job of ${joinAnd(bookmarksOf(tool))}.`.replace(/ (?=\S+$)/, '\u00A0')}</span>
      </span>
    </Link>
  )

  const tools = (
    <div className="bm-win" role="group" aria-label="The tools in UI L4B">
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
  )

  const stageBox = (
    <div
      ref={setStage}
      className="bm-stage"
      data-view={view}
      data-pinned={pinned || undefined}
      data-seen={seen || choosing || reduced || undefined}
      data-choosing={choosing || undefined}
      onPointerLeave={(e) => { if (isMouse(e) && !e.currentTarget.contains(document.activeElement)) setChoosing(false) }}
      onFocus={scene ? undefined : hold.onFocus}
      onBlur={(e) => { hold.onBlur(e); if (!e.currentTarget.contains(e.relatedTarget)) setChoosing(false) }}
    >
      {lines && !(scene && open) && (
        <svg key={open ? 'app' : 'names'} className="bm-lines" width={lines.W} height={lines.H} aria-hidden="true">
          {(open ? lines.toList : lines.toNames).map((l) => (l.d ? (
            <g key={l.k} data-hot={isHot(l.k) || undefined} style={{ ...colours(MARKS[l.k]), '--k': l.k }}>
              <path d={l.d} pathLength="1" />
              {!open && <circle cx={l.x} cy={l.y} r="2.5" />}
            </g>
          ) : null))}
        </svg>
      )}

      <fieldset className="bm-names" inert={!scene && view !== 'names'} onFocus={scene?.onNames}>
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

      {scene ? scene.screen({ card, take }) : (
        <div className="bm-app" inert={open || (moving && !pinned)} onPointerEnter={take} onFocus={take}><div className="bm-app-h"><Logo />UI L4B toolkit</div>{card}</div>
      )}

      {open && !scene && tools}
    </div>
  )
  if (scene) return stageBox

  return (
    <section id="bookmarks" ref={setSection} className="bm" aria-labelledby="bm-h">
      <div ref={setTrack} className="bm-track"><div className="bm-pin">
      <h2 id="bm-h" ref={setHeading} className="bm-h" tabIndex={-1}>Say goodbye to bookmark folders.</h2>

      {stageBox}
      </div></div>
      {short && tools}
    </section>
  )
}
