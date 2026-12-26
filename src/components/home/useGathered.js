import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// WHEN THE BOOKMARKS RUN INTO THE APP. Both bookmarks sections (computer and phone) use it.
//
// The visitor's own scrolling decides. The heading and the names are held still under the top bar (a
// sticky box in a taller track, home-bookmarks.css) and the scroll plays the names into the app and out
// again, forwards and backwards: how far the box has been held is how far the movement has run.
// The stylesheet alone decides where there is room for that. Where the track is no taller than its box
// (a short window, enlarged text, reduced motion) nothing is held: the names run in by themselves once
// the heading has gone under the bar.
//
// Nothing changes under somebody using the section with a keyboard: it holds until focus has left.

const UNDER_BAR = 72 // the top bar's height and a little more
// Everything from that line down, however far below the window, so a jump past the section still counts.
const fromTheBar = { rootMargin: `-${UNDER_BAR}px 0px 1000000px 0px` }

// The parts of the held scroll, as shares of it: the names stand, run in, the list opens, and it stays.
const SET_OFF = 0.06
const ARRIVED = 0.6
const OPENED = 0.8
const share = (v, from, to) => Math.min(1, Math.max(0, (v - from) / (to - from)))

/** How many ms of the movement a share `p` of the held scroll has played: `run` for the names, then `open` for the list. */
export const playedAt = (p, run, open) => Math.round(share(p, SET_OFF, ARRIVED) * run + share(p, ARRIVED, OPENED) * open)
/** What shows once `ms` of it has played. */
export const viewAt = (ms, run) => (ms <= 0 ? 'names' : ms < run ? 'going' : 'app')

/** `track` holds the sticky box as its first child; `run` and `open` are the lengths of the two movements in ms.
 *  `drawn` turns true once everything that moves is on the page.
 *  Returns 'names', 'going' while they run in, or 'app' (always 'names' when `off`); whether the scroll is
 *  playing it; and the handlers that hold it, for the section's box. */
export function useGathered({ heading, track, reduced, run, open, off = false, drawn = true }) {
  const [past, setPast] = useState(false)
  const [held, setHeld] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [moment, setMoment] = useState('names')
  // The stylesheet's paused movements in the view that shows, and how many ms of them have played.
  const moves = useRef([])
  const played = useRef(0)
  const holding = useRef(false)
  const [view, setView] = useState('names')

  useEffect(() => {
    if (!heading) return undefined
    // The last entry: a quick scroll can report leaving and coming back together.
    const watch = new IntersectionObserver((entries) => setPast(
      !entries.at(-1).isIntersecting
      // With enlarged text on a phone (phone/useLargeText.js) the list is far taller than the names and
      // opening it would move the page, so the names stay. Each still leads to its tool.
      && !document.documentElement.hasAttribute('data-large-text')
    ), fromTheBar)
    watch.observe(heading)
    return () => watch.disconnect()
  }, [heading])

  useLayoutEffect(() => {
    if (!track) return undefined
    const box = track.firstElementChild
    const read = () => {
      const room = track.offsetHeight - box.offsetHeight
      setPinned(room > 1)
      if (room <= 1) return
      const ms = playedAt((box.getBoundingClientRect().top - track.getBoundingClientRect().top) / room, run, open)
      if (ms === played.current) return
      played.current = ms
      if (!holding.current) moves.current.forEach((move) => { move.currentTime = ms })
      setMoment(viewAt(ms, run))
    }
    read()
    const size = new ResizeObserver(read)
    size.observe(track)
    size.observe(box)
    // The scroll is read only while the section is on screen, and once more as it leaves.
    const near = new IntersectionObserver((entries) => {
      read()
      if (entries.at(-1).isIntersecting) window.addEventListener('scroll', read, { passive: true })
      else window.removeEventListener('scroll', read)
    })
    near.observe(track)
    return () => {
      size.disconnect()
      near.disconnect()
      window.removeEventListener('scroll', read)
    }
  }, [track, run, open])

  const at = pinned ? moment : past ? 'app' : 'names'
  // Taken up while the names are on the move, the section goes back to them: the app card in use stays.
  const kept = view === 'names' || (pinned && view === 'going') ? 'names' : 'app'
  const want = off ? 'names' : held ? kept : at
  if (pinned) {
    if (want !== view) setView(want)
  } else {
    if (want === 'names' && view !== 'names') setView('names')
    if (want === 'app' && view === 'names') setView(reduced ? 'app' : 'going')
  }

  // Each view has its own movements. Under a keyboard the list stays whole, wherever the page is.
  useLayoutEffect(() => {
    holding.current = held
    moves.current = pinned && track ? track.firstElementChild.getAnimations({ subtree: true }).filter((move) => move.playState === 'paused') : []
    moves.current.forEach((move) => { move.currentTime = held ? run + open : played.current })
  }, [track, pinned, view, held, run, open, drawn])

  useEffect(() => {
    if (view !== 'going' || pinned) return undefined
    const timer = setTimeout(() => setView('app'), run)
    return () => clearTimeout(timer)
  }, [view, pinned, run])

  const hold = {
    // The heading takes focus when a link lands on the section, which is not using it.
    onFocus: (e) => { if (e.target !== heading && e.target.matches(':focus-visible')) setHeld(true) },
    onBlur: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false) },
  }
  return { view, hold, pinned }
}
