import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getLenis } from '../../hooks/useSmoothScroll'
import { prefersReducedMotion } from '../spectrum/reducedMotion'
import { TOOL_COUNT, numberWord, route } from '../spectrum/spectrumFacts'
import { COLOUR_SYSTEMS, FREE_COLOUR_SYSTEMS } from '../../config/colourSystems'
import { ICON_PACK_TIERS } from '../../data/iconPackTiers'
import PaletteTool from './try/PaletteTool'
import IconTool from './try/IconTool'
import FontTool from './try/FontTool'
import ConverterTool from './try/ConverterTool'
import HomeToolIndex from './HomeToolIndex'
import '../../styles/pages/home-try.css'

// TRY THE TOOLS. Four tools, each in a fixed 600px frame, so nothing shifts as
// they load. From 1024px the names column is pinned and the tools scroll past on
// the right; under 1024 the same markup is a sticky names row over four chapters. On a
// phone the four share one spot and a name shows its tool there, so nothing scrolls or settles.
// The active tool follows the scroll: the tool whose frame is nearest the middle of
// the window (with a margin before it hands over), or, under 1024, the last chapter
// whose top has passed a line a third of the way down. Clicking a name scrolls to
// its tool through Lenis, which owns the scroll on this page.
//
// The pinned column never moves: each name is a fixed row, and the open tool's
// description crossfades in one fixed slot under the names, so nothing translates.

const WIDE = '(min-width: 1024px)'
const PHONE = '(max-width: 767px)'
// Under 1200: the sticky names row is 44px tall, and a chapter lands 16px below it.
const NAMES_H = 44
const CHAPTER_GAP = 16
// How far nearer the next tool must be before it takes over (px).
const HYSTERESIS = 24
// The settle: after the scroll has been idle this long (ms), the tool the scroll has
// arrived at eases the rest of the way onto its landing spot if it is within reach
// (Lenis, seconds). The reach is small, so reading a little further down a tool is
// never undone.
const SETTLE_IDLE = 150
const SETTLE_REACH_PX = 80
const SETTLE_REACH_VH = 0.1
const SETTLE_DURATION = 0.5
// Closer than this (px) counts as landed.
const SETTLE_EPS = 2

// The scroll position that lands a tool: centred from 1024, below the names row under it.
function landingY(el, wide) {
  const r = el.getBoundingClientRect()
  return wide
    ? r.top + window.scrollY - (window.innerHeight - r.height) / 2
    : r.top + window.scrollY - (NAMES_H + CHAPTER_GAP)
}

const FREE_PACKS = Object.values(ICON_PACK_TIERS).filter((p) => p.tier !== 'paid').length
const PRO_PACKS = Object.values(ICON_PACK_TIERS).filter((p) => p.tier === 'paid').length
const FREE_SYSTEMS = FREE_COLOUR_SYSTEMS.length
const PRO_SYSTEMS = COLOUR_SYSTEMS.length - FREE_SYSTEMS

const TOOLS = [
  {
    id: 'palette',
    name: 'Palette Builder',
    short: 'Palette',
    lead: 'Build a full palette from one colour, with tints, shades and accessible pairings.',
    next: `Your five colours open there. ${numberWord(FREE_SYSTEMS, { capital: true })} colour systems free, ${numberWord(PRO_SYSTEMS)} more with Pro.`,
    body: <PaletteTool />,
  },
  {
    id: 'icons',
    name: 'Icon Library',
    short: 'Icons',
    lead: 'A searchable library of the popular open-source icon packs.',
    next: `Flip, rotate and copy as SVG. ${numberWord(FREE_PACKS, { capital: true })} packs with a free account; Pro adds ${numberWord(PRO_PACKS)}, with logos, flags and emoji.`,
    body: <IconTool />,
  },
  {
    id: 'font-gallery',
    name: 'Font Gallery',
    short: 'Fonts',
    lead: 'The Google Fonts catalogue, set in your own words with live specimens.',
    next: 'See every weight and three suggested pairings, copy the import URL, then send it to Font Pair.',
    body: <FontTool />,
    // On phones the Font Pair link sits under the card, as the frame's tray has no room for it.
    after: <Link className="ht-fp" to={route('font-pair')}>Build a font pair</Link>,
  },
  {
    id: 'file-converter',
    name: 'File Converter',
    short: 'Converter',
    lead: 'Convert and compress images and video.',
    // The photo carries over because the converter hands the chosen file to the full tool.
    next: 'Your photo carries over. Convert in batches, build animations and edit video. Downloading needs a free account.',
    body: <ConverterTool />,
  },
]

export default function HomeTry() {
  const [cur, setCur] = useState(0)
  const stages = useRef([])
  const names = useRef([])
  const nav = useRef(null)
  // A name click owns the active tool until the scroll lands (or this long passes).
  const dest = useRef(null)
  const destTimer = useRef(0)
  useEffect(() => () => clearTimeout(destTimer.current), [])

  const isWide = () => typeof window !== 'undefined' && window.matchMedia?.(WIDE).matches
  const isPhone = () => typeof window !== 'undefined' && window.matchMedia?.(PHONE).matches

  const track = useCallback(() => {
    if (isPhone()) return
    const els = stages.current.filter(Boolean)
    if (els.length !== TOOLS.length) return
    if (dest.current) {
      const r = els[dest.current.i].getBoundingClientRect()
      const there = isWide() ? Math.abs(r.top + r.height / 2 - window.innerHeight / 2) < 3 : Math.abs(r.top - (NAMES_H + CHAPTER_GAP)) < 3
      if (there) dest.current = null
      else return
    }
    setCur((was) => {
      if (isWide()) {
        const mid = window.innerHeight / 2
        const d = els.map((el) => { const r = el.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - mid) })
        let k = 0
        d.forEach((v, i) => { if (v < d[k]) k = i })
        return k !== was && d[k] + HYSTERESIS < d[was] ? k : was
      }
      const line = NAMES_H + window.innerHeight * 0.3
      let at = 0
      els.forEach((el, i) => { if (el.getBoundingClientRect().top <= line) at = i })
      return at
    })
  }, [])

  // One scroll listener for the section: it keeps the names in step with the tool in
  // view (once a frame) and runs the gentle settle.
  // The settle: once the scroll has been idle, the tool the scroll arrived at eases onto
  // its landing spot, if it is within reach. Only through Lenis (so never under reduced
  // motion), and never
  //   - toward the tool the gesture started on (it would undo the scroll),
  //   - while a name click, a held pointer, a finger on the screen or a Lenis scroll is under way,
  //   - when the tool would not fit in the window once landed,
  //   - past the section heading (the first tool is only ever pulled up to), or against
  //     the way out of the section (past the last tool going down).
  // Only a scroll starts a settle; a click, a finger lifting or a blur on its own never does.
  useEffect(() => {
    let raf = 0
    let timer = 0
    let held = false
    let touching = false
    let lastY = window.scrollY
    let dir = 0
    // The tool the current gesture began on (-1: none), or null between gestures.
    let startAt = null
    const reach = () => Math.min(SETTLE_REACH_PX, window.innerHeight * SETTLE_REACH_VH)
    // The tool whose landing spot is nearest the scroll position y, and how far off it is.
    const nearest = (els, wide, y) => {
      let at = 0
      let delta = Infinity
      els.forEach((el, i) => {
        const d = landingY(el, wide) - y
        if (Math.abs(d) < Math.abs(delta)) { at = i; delta = d }
      })
      return { at, delta }
    }
    const settle = () => {
      timer = 0
      if (held || touching || isPhone()) return
      const lenis = getLenis()
      if (!lenis || lenis.isStopped) { startAt = null; return }
      if (lenis.isScrolling) { arm(); return }
      const from = startAt
      startAt = null
      if (from === null) return
      if (dest.current || prefersReducedMotion()) return
      const els = stages.current.filter(Boolean)
      if (els.length !== TOOLS.length) return
      const wide = isWide()
      const { at, delta } = nearest(els, wide, window.scrollY)
      if (at === from || Math.abs(delta) < SETTLE_EPS || Math.abs(delta) > reach()) return
      if (at === 0 && delta > 0) return
      if (at === els.length - 1 && delta < 0 && dir > 0) return
      const h = els[at].getBoundingClientRect().height
      if (h > (wide ? window.innerHeight : window.innerHeight - (NAMES_H + CHAPTER_GAP))) return
      lenis.scrollTo(window.scrollY + delta, { duration: SETTLE_DURATION })
    }
    function arm() {
      clearTimeout(timer)
      timer = setTimeout(settle, SETTLE_IDLE)
    }
    const frame = () => {
      if (raf) return
      raf = requestAnimationFrame(() => { raf = 0; track() })
    }
    const onScroll = () => {
      const y = window.scrollY
      if (startAt === null) {
        const els = stages.current.filter(Boolean)
        if (els.length === TOOLS.length) {
          const { at, delta } = nearest(els, isWide(), lastY)
          startAt = Math.abs(delta) <= reach() ? at : -1
        }
      }
      if (y !== lastY) { dir = y > lastY ? 1 : -1; lastY = y }
      arm()
      frame()
    }
    // A touch raises pointerdown too, and pointercancel the moment a pan starts, so a
    // finger is followed by the touch events and the pointer ones are left to mice and pens.
    const hold = (e) => { if (e.pointerType !== 'touch') held = true }
    const release = (e) => { if (e.pointerType !== 'touch') { held = false; arm() } }
    const onMove = (e) => { if (held && e.pointerType !== 'touch' && e.buttons === 0) release(e) }
    const onTouch = (e) => {
      const was = touching
      touching = e.touches.length > 0
      if (was && !touching) arm()
    }
    const onBlur = () => { held = false; touching = false; arm() }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', frame)
    window.addEventListener('pointerdown', hold, { passive: true })
    window.addEventListener('pointerup', release, { passive: true })
    window.addEventListener('pointercancel', release, { passive: true })
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('touchstart', onTouch, { passive: true })
    window.addEventListener('touchend', onTouch, { passive: true })
    window.addEventListener('touchcancel', onTouch, { passive: true })
    window.addEventListener('blur', onBlur)
    track()
    return () => {
      clearTimeout(timer)
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', frame)
      window.removeEventListener('pointerdown', hold)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('touchstart', onTouch)
      window.removeEventListener('touchend', onTouch)
      window.removeEventListener('touchcancel', onTouch)
      window.removeEventListener('blur', onBlur)
    }
  }, [track])

  // A name click scrolls to that tool: centred from 1024, below the names row
  // under it. Lenis owns the scroll on this route and would undo a native scrollTo,
  // so ask it when it is there; the native call covers reduced motion, where it is not.
  const go = (i) => {
    const el = stages.current[i]
    if (!el) return
    if (isPhone()) { setCur(i); return }
    dest.current = { i }
    clearTimeout(destTimer.current)
    destTimer.current = setTimeout(() => { dest.current = null }, 900)
    setCur(i)
    const y = landingY(el, isWide())
    const lenis = getLenis()
    if (lenis) lenis.scrollTo(y)
    else window.scrollTo({ top: y, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    el.focus({ preventScroll: true })
  }

  // Focus landing anywhere in a tool makes it the active one, so the names follow the keyboard.
  const onStageFocus = (i) => { if (cur !== i && !dest.current) setCur(i) }

  // Escape inside a tool returns to that tool's name.
  const onStageKey = (e, i) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    names.current[i]?.focus()
  }

  return (
    <div className="ht" data-pins>
      <div className="ht-in">
        <header className="ht-head">
          <h2 className="ht-h" id="try-h" tabIndex={-1}>Say hello to UI L4B.</h2>
        </header>

        <div className="ht-split">
          <div className="ht-left">
            <nav className="ht-names" aria-label="Tools in this section" ref={nav} style={{ '--k': cur }}>
              <i className="ht-mark" aria-hidden="true" />
              {TOOLS.map((t, i) => (
                <div key={t.id} className="ht-it" data-on={cur === i ? 'true' : 'false'}>
                  <button
                    type="button"
                    className="ht-n"
                    id={`ht-n-${i}`}
                    ref={(el) => { names.current[i] = el }}
                    aria-current={cur === i ? 'true' : undefined}
                    aria-controls={`ht-s-${i}`}
                    onClick={() => go(i)}
                  >
                    {/* Phones have a quarter of the width each, so they read the short name. */}
                    <span data-l>{t.name}</span><span data-s>{t.short}</span>
                  </button>
                </div>
              ))}
            </nav>
            {/* One fixed slot under the names: the open tool's description crossfades here, so no name moves.
                The same text is the tool's own description (aria-describedby) in its stage, so it is read once. */}
            <div className="ht-slot" aria-hidden="true">
              {TOOLS.map((t, i) => (
                <div key={t.id} className="ht-info" data-on={cur === i ? 'true' : 'false'}><p className="ht-lead">{t.lead}</p><p className="ht-next">{t.next}</p></div>
              ))}
              <span className="ht-count">{`${cur + 1} of ${TOOLS.length}`}</span>
            </div>
          </div>

          <div className="ht-stages">
            {TOOLS.map((t, i) => (
              <Fragment key={t.id}>
                {/* The hairline between tools sits beside the stage, not in it, so the stage's dimming never reaches it. */}
                {i > 0 && <i className="ht-rule" aria-hidden="true" style={{ gridRow: i + 1 }} />}
                <article
                  className="ht-stage"
                  data-on={cur === i ? 'true' : 'false'}
                  id={`ht-s-${i}`}
                  ref={(el) => { stages.current[i] = el }}
                  aria-labelledby={`ht-h3-${i}`}
                  aria-describedby={`ht-d-${i}`}
                  aria-keyshortcuts="Escape"
                  tabIndex={-1}
                  onFocus={() => onStageFocus(i)}
                  onKeyDown={(e) => onStageKey(e, i)}
                >
                  <h3 className="ht-h3" id={`ht-h3-${i}`}><span data-l>{t.name}</span><span data-s>{t.short}</span></h3>
                  {/* On phones the lead sits under the name and the next-step text under the link. */}
                  <div className="ht-d ht-info" id={`ht-d-${i}`}><p className="ht-lead">{t.lead}</p><p className="ht-next">{t.next}</p></div>
                  <div className="ht-fr">{t.body}</div>
                  {t.after}
                </article>
              </Fragment>
            ))}
          </div>
        </div>
        <HomeToolIndex exclude={TOOLS.map((t) => t.id)} />
      </div>
    </div>
  )
}

