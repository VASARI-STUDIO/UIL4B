import { useEffect, useState } from 'react'

// WHEN THE BOOKMARKS RUN INTO THE APP. Both bookmarks sections (computer and phone) use it.
//
// The visitor's own scrolling decides: once the heading has gone under the top bar the names run into
// the app, which lists every tool, and scrolling back up brings the names out again. Nothing changes
// under somebody using the section with a keyboard: it holds until focus has left.

const UNDER_BAR = 72 // the top bar's height and a little more
// Everything from that line down, however far below the window, so a jump past the section still counts.
const fromTheBar = { rootMargin: `-${UNDER_BAR}px 0px 1000000px 0px` }

/** 'names', 'going' while they run in, or 'app' (always 'names' when `off`); and the handlers that hold it, for the section's box. */
export function useGathered(heading, reduced, ms, off = false) {
  const [past, setPast] = useState(false)
  const [held, setHeld] = useState(false)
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

  const want = off ? 'names' : held ? (view === 'names' ? 'names' : 'app') : past ? 'app' : 'names'
  if (want === 'names' && view !== 'names') setView('names')
  if (want === 'app' && view === 'names') setView(reduced ? 'app' : 'going')

  useEffect(() => {
    if (view !== 'going') return undefined
    const timer = setTimeout(() => setView('app'), ms)
    return () => clearTimeout(timer)
  }, [view, ms])

  const hold = {
    // The heading takes focus when a link lands on the section, which is not using it.
    onFocus: (e) => { if (e.target !== heading && e.target.matches(':focus-visible')) setHeld(true) },
    onBlur: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false) },
  }
  return [view, hold]
}
