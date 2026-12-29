import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useMediaQuery from '../../../hooks/useMediaQuery.js'
import ToolReel from './ToolReel.jsx'
import Cover from '../../workspace/Cover.jsx'
import { SECOND_SAMPLE, sampleView } from '../../workspace/coverArt.js'
import { LIVE_TOOLS, TOOL_COUNT, route } from '../../spectrum/spectrumFacts.js'
import HomeBookmarks, { Logo } from '../HomeBookmarks.jsx'
import HomeTry, { TRY_TOOLS } from '../HomeTry.jsx'
import MoreTools from './MoreTools.jsx'
import { PALETTE_SAMPLE } from '../uil4bKit.js'
import { useReducedMotion } from '../useReducedMotion.js'
import { useMove } from './useMove.js'
import '../../../styles/pages/home-move.css'

// BOOKMARKS TO DASHBOARD TO TOOLS, AS ONE MOVE (#bookmarks and #try, from 768px up).
//
// There is one screen from start to end. The bookmark names run into it as a small app card, it grows into
// the dashboard, then slides aside and opens Palette there, and it opens each of the four tools in
// turn beside one short list. The scroll moves it, both ways (moveModel.js, useMove.js). The tools are the
// real ones, so whichever shows can be used.
//
// - The names and the list are always in the tab order: focus on either brings its part of the move on.
//   The tools can be used while they show, and only then. The dashboard can be read from the start; its
//   links join the tab order while it shows.
// - With reduced motion the scroll steps between the rests.
// - A window too small to hold it has the bookmarks and the tools as two sections, as they were.

const ROOM = '(min-width: 1024px) and (min-height: 640px), (min-width: 768px) and (min-height: 900px)'
const TILES = ['palette', 'contrast', 'font-pair', 'icons', 'type-scale', 'file-converter']
const COVERS = [
  { id: 'uil4b', name: 'UI L4B', colours: [...PALETTE_SAMPLE.slice(0, 3), PALETTE_SAMPLE[4]], fonts: ['Geist', 'Geist'], scale: null, layout: 'fields' },
  sampleView(null, 'Outfit', 'split'),
  SECOND_SAMPLE,
]
const NAV = ['Tools', 'Discover', 'Learn', 'Dashboard']

function Dashboard({ shows }) {
  const tabIndex = shows ? undefined : -1
  return (
    <>
      <h3 className="mv-dh">Your workspace</h3>
      <ul role="list" className="mv-tiles">
        {TILES.map((id) => (
          <li key={id}><Link to={route(id)} tabIndex={tabIndex}><span className="mv-pic"><ToolReel id={id} /></span>{LIVE_TOOLS.find((t) => t.id === id).label}</Link></li>
        ))}
        <li><Link to="/tools" tabIndex={tabIndex}><span className="mv-pic"><ToolReel id="all" /></span>All tools</Link></li>
      </ul>
      <p className="mv-dh mv-dh2">Projects <span>Three samples</span></p>
      <div className="mv-covers" aria-hidden="true">{COVERS.map((view) => <Cover key={view.id} view={view} ownFaces />)}</div>
    </>
  )
}

const STOPS = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]'
/** What Tab stops at in a part, in order. */
const stops = (box) => [...box.querySelectorAll(STOPS)].filter((el) => el.tabIndex >= 0 && el.getClientRects().length)

function Move() {
  const reduced = useReducedMotion()
  const [track, setTrack] = useState(null)
  const count = TRY_TOOLS.length
  const { phase, at, view, part, scrollTo, toTool, jumpTo, toNames } = useMove({ track, reduced, count })
  const shows = (e) => e.target.matches(':focus-visible')

  // The tool picked takes focus once it is the one that shows: until then it is inert.
  const wanted = useRef(null)
  const here = phase === 'tools' ? `ht-s-${at}` : phase === 'dash' ? 'mv-dash' : ''
  const land = (id, end) => {
    wanted.current = null
    const box = document.getElementById(id)
    const to = end === undefined ? box : stops(box).at(end)
    to?.focus({ preventScroll: true })
  }
  const pick = (i) => { wanted.current = `ht-s-${i}`; toTool(i); if (wanted.current === here) land(here) }
  useEffect(() => { if (here && wanted.current === here) land(here) }, [here])

  // Tab reads the section in the order it is seen: the app, the dashboard, then each name and its tool.
  const go = (e, run) => { e.preventDefault(); run() }
  const tab = (e, end) => e.key === 'Tab' && !e.altKey && !e.ctrlKey && (end === undefined || stops(e.currentTarget).at(e.shiftKey ? 0 : -1) === e.target)
  const cardKey = (e) => { if (tab(e, true) && !e.shiftKey) go(e, () => { jumpTo(-1); land('mv-dash', 0) }) }
  const dashKey = (e) => { if (tab(e, true) && e.shiftKey) go(e, () => { jumpTo(-2); land('mv-card', -1) }) }
  const back = (e, i) => go(e, () => { jumpTo(i); land(i < 0 ? 'mv-dash' : `ht-s-${i}`, -1) })
  const nameKey = (e, i) => {
    if (!tab(e)) return
    if (!e.shiftKey) go(e, () => { jumpTo(i); land(`ht-s-${i}`, 0) })
    else back(e, i - 1)
  }
  const toolKey = (e, i) => {
    if (e.key === 'Escape') go(e, () => document.getElementById(`ht-n-${i}`)?.focus())
    else if (tab(e) && e.shiftKey && e.target === e.currentTarget) go(e, () => document.getElementById(`ht-n-${i}`)?.focus())
    else if (tab(e, true)) go(e, () => (e.shiftKey ? document.getElementById(`ht-n-${i}`) : document.getElementById(`ht-n-${i + 1}`) || document.querySelector('#try-index a'))?.focus())
  }

  // The first link after the section steps back into the last tool.
  const fromBelow = useRef(null)
  useEffect(() => { fromBelow.current = (e) => { if (tab(e) && e.shiftKey && e.target === document.querySelector('#try-index a')) back(e, count - 1) } })
  useEffect(() => {
    const on = (e) => fromBelow.current(e)
    document.addEventListener('keydown', on)
    return () => document.removeEventListener('keydown', on)
  }, [])

  const screen = ({ card, take }) => (
    <>
      <h2 id="try-h" ref={part('hello')} className="mv-hello" tabIndex={-1}>Say hello to UI L4B.</h2>
      <div ref={part('screen')} className="mv-screen">
        <div ref={part('card')} id="mv-card" className="mv-card" inert={phase !== 'names'} onPointerEnter={take} onKeyDown={cardKey} onFocus={(e) => { take(); if (shows(e)) toNames() }}>{card}</div>
        <div ref={part('dash')} id="mv-dash" className="mv-dash" inert={phase === 'tools'} onKeyDown={dashKey} onFocus={() => { if (phase === 'names') jumpTo(-1) }} role="group" aria-label="The dashboard"><Dashboard shows={phase === 'dash'} /></div>
        <div ref={part('pane')} className="mv-pane ht">
          {TRY_TOOLS.map((t, i) => (
            <article
              key={t.id}
              id={`ht-s-${i}`}
              ref={part('tools', i)}
              className="mv-tool"
              aria-label={t.name}
              aria-describedby={`mv-d-${i}`}
              aria-keyshortcuts="Escape"
              tabIndex={-1}
              inert={phase !== 'tools' || at !== i}
              onKeyDown={(e) => toolKey(e, i)}
            >
              <div className="ht-fr">{t.body}</div>
            </article>
          ))}
        </div>
        <div ref={part('bar')} className="mv-bar" aria-hidden="true">
          <Logo />
          <span className="mv-name" key={phase === 'tools' ? at : phase === 'names'}>{phase === 'tools' ? TRY_TOOLS[at].name : phase === 'names' ? 'UI L4B toolkit' : 'UI L4B'}</span>
          <span className="mv-nav" data-on={phase === 'dash' || undefined}>{NAV.map((n) => <i key={n}>{n}</i>)}</span>
        </div>
      </div>
      <nav ref={part('side')} className="mv-side" aria-label="Tools in this section" data-off={phase !== 'tools' || undefined}>
        <ol role="list" style={{ '--at': at }}>
          {TRY_TOOLS.map((t, i) => (
            <li key={t.id} data-on={at === i || undefined} style={{ '--i': i, '--past': i > at ? 1 : 0 }}>
              <button
                type="button"
                id={`ht-n-${i}`}
                data-name={t.name}
                aria-current={at === i ? 'true' : undefined}
                aria-controls={`ht-s-${i}`}
                onClick={() => pick(i)}
                onKeyDown={(e) => nameKey(e, i)}
                onFocus={(e) => { if (shows(e) && here !== `ht-s-${i}`) jumpTo(i) }}
              >
                {t.name}
              </button>
              <div className="mv-words" aria-hidden={at !== i || undefined}><p id={`mv-d-${i}`}>{t.lead}</p><p className="mv-next">{t.next}</p></div>
            </li>
          ))}
        </ol>
      </nav>
    </>
  )

  return (
    <section id="bookmarks" className="bm mv" aria-labelledby="bm-h">
      <div ref={setTrack} className="mv-track">
        <div className="mv-pin">
          <h2 id="bm-h" ref={part('bye')} className="bm-h" tabIndex={-1}>Say goodbye to bookmark folders.</h2>
          <div className="mv-stage">
            <HomeBookmarks scene={{ view, screen, onNames: (e) => { if (shows(e)) scrollTo(0, true) } }} />
          </div>
        </div>
        <div id="try" className="mv-try" data-heading="try-h" />
      </div>
    </section>
  )
}

export default function HomeMove() {
  const room = useMediaQuery(ROOM)
  if (!room) return <><HomeBookmarks /><section id="try" aria-labelledby="try-h"><HomeTry /></section></>
  return <><Move /><MoreTools exclude={TRY_TOOLS.map((t) => t.id)} total={TOOL_COUNT} /></>
}
