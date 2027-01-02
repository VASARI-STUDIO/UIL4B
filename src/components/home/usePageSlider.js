import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../spectrum/reducedMotion'

// One page at a time on a row the browser scrolls itself: a swipe, a trackpad and the arrows all move the same row, and
// scroll-snap (home-showcase.css) stops it on a page. This keeps track of which page that is, and moves to a given one.

// How long the row has to be still before it counts as stopped.
const STILL_MS = 120

/** `at` is the page in the middle; `go(i)` moves to one. `start` is the one shown first. `onChange(i)` runs when another page
    has become the middle one, however it was moved. */
export default function usePageSlider(count, start, onChange) {
  const trackRef = useRef(null)
  const atRef = useRef(start)
  // The page a press is on its way to. Until it lands, the pages it passes don't count as the current one.
  const aim = useRef(null)
  const [at, setAt] = useState(start)

  const settle = useCallback((i) => {
    if (i === atRef.current) return
    atRef.current = i
    setAt(i)
    onChange(i)
  }, [onChange])

  // Where the row has to be for page i to sit in the middle. The first and last stop at the page's own margin.
  const leftOf = useCallback((i) => {
    const track = trackRef.current
    const page = track.children[i]
    const middle = page.offsetLeft + page.offsetWidth / 2 - track.clientWidth / 2
    return Math.max(0, Math.min(middle, track.scrollWidth - track.clientWidth))
  }, [])

  const go = useCallback((i) => {
    const to = Math.max(0, Math.min(count - 1, i))
    if (!trackRef.current || to === atRef.current) return
    aim.current = to
    settle(to)
    trackRef.current.scrollTo({ left: leftOf(to), behavior: prefersReducedMotion() ? 'instant' : 'smooth' })
  }, [count, leftOf, settle])

  // Before the first paint, and again when the row changes size, the current page is put in the middle without moving.
  useLayoutEffect(() => {
    const track = trackRef.current
    const place = () => {
      aim.current = null
      track.scrollTo({ left: leftOf(atRef.current), behavior: 'instant' })
    }
    place()
    if (typeof ResizeObserver === 'undefined') return undefined
    let width = track.clientWidth
    let page = track.children[0].offsetWidth
    const observer = new ResizeObserver(() => {
      if (track.clientWidth === width && track.children[0].offsetWidth === page) return
      width = track.clientWidth
      page = track.children[0].offsetWidth
      place()
    })
    observer.observe(track)
    observer.observe(track.children[0])
    return () => observer.disconnect()
  }, [leftOf])

  useEffect(() => {
    const track = trackRef.current
    let frame = 0
    let still = 0
    const nearest = () => {
      let best = 0
      let gap = Infinity
      for (let i = 0; i < count; i += 1) {
        const d = Math.abs(leftOf(i) - track.scrollLeft)
        if (d < gap) { gap = d; best = i }
      }
      return best
    }
    const read = () => {
      frame = 0
      // While something else loads the section can be hidden. Its row is not there to measure, and the page it was on stands.
      if (!trackRef.current) return
      if (aim.current === null) settle(nearest())
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read)
      window.clearTimeout(still)
      still = window.setTimeout(() => { aim.current = null; read() }, STILL_MS)
    }
    // A hand on the row takes over from a press.
    const onHand = () => { aim.current = null }
    // One swipe, one page. Scroll-snap sees to a flick; a finger drawn right across the row carries it further than that, so when
    // it lifts the row goes to the page next to the one the swipe began on.
    let from = null
    const onTouch = () => {
      onHand()
      from = atRef.current
    }
    const onLift = (event) => {
      if (event.touches.length || from === null) return
      const by = nearest() - from
      if (Math.abs(by) > 1) go(from + Math.sign(by))
      from = null
    }
    track.addEventListener('scroll', onScroll, { passive: true })
    track.addEventListener('touchstart', onTouch, { passive: true })
    track.addEventListener('touchend', onLift, { passive: true })
    track.addEventListener('wheel', onHand, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(still)
      track.removeEventListener('scroll', onScroll)
      track.removeEventListener('touchstart', onTouch)
      track.removeEventListener('touchend', onLift)
      track.removeEventListener('wheel', onHand)
    }
  }, [count, go, leftOf, settle])

  return { trackRef, at, atRef, go }
}
