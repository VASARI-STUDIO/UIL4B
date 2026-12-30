import { useCallback, useEffect } from 'react'
import { stickyTopOffset } from './shared'

// On a phone held upright the controls sit further down the page than the picture they change.
// The picture's holder sticks under the toolbar and the picture shrinks as the page scrolls, down
// to a size that leaves most of the screen to the controls. The holder keeps its full height in
// the page, so nothing below it moves.
const QUERY = '(max-width: 767px) and (min-height: 480px)'
const SHARE = 0.44 // of the room between the toolbar and the pinned bars
const LEAST = 96 // px: a smaller picture says nothing
const GAP = 8

const height = (el) => (el ? el.getBoundingClientRect().height : 0)

// The holder on screen, the toolbar's lower edge, and the small size. Null when there is no
// picture, or no room for both it and the controls.
function measure(bench) {
  const hold = [...(bench?.querySelectorAll('.fc-hold') ?? [])].find((el) => !el.hidden)
  if (!hold || !window.matchMedia?.(QUERY).matches) return null
  const top = stickyTopOffset()
  const free = window.innerHeight - top - height(document.querySelector('.pnav-tabs'))
    - height(bench.querySelector('.fc-actionbar')) - height(bench.querySelector('.fc-rail--bar'))
  const least = Math.round(Math.max(LEAST, free * SHARE))
  return free - least - GAP < LEAST ? null : { hold, top, least }
}

// The browser's own video controls darken half of a small picture, so they show there only for the
// tools that need Play; the page marks the others with data-bare.
function controls(hold, show) {
  const video = hold.querySelector('video')
  if (video && video.controls !== show) video.controls = show
}

function clear(bench) {
  bench?.style.removeProperty('--fc-pin-top')
  bench?.querySelectorAll('.fc-hold').forEach((el) => {
    delete el.dataset.pin
    delete el.dataset.small
    controls(el, true)
    el.removeAttribute('style')
  })
}

/**
 * Keeps the picture in `benchRef` in view while `on`. Returns the page's top limit for a control
 * that is brought into view: under the toolbar, and under the small picture where there is one.
 */
export default function usePinnedPicture(benchRef, on) {
  useEffect(() => {
    if (!on) return undefined
    const bench = benchRef.current
    let raf = 0
    const draw = () => {
      raf = 0
      const m = measure(bench)
      if (!m) { clear(bench); return }
      const { hold, top, least } = m
      if (!hold.dataset.small) hold.dataset.full = Math.round(hold.getBoundingClientRect().height)
      const full = Number(hold.dataset.full)
      const small = Math.min(full, least)
      hold.dataset.pin = ''
      hold.style.top = `${top - (full - small)}px`
      const gone = Math.min(full - small, Math.max(0, top - hold.getBoundingClientRect().top))
      if (gone > 0) {
        hold.dataset.small = ''
        hold.style.minHeight = `${full}px`
        hold.style.setProperty('--fc-pic-h', `${full - gone}px`)
      } else {
        delete hold.dataset.small
        hold.style.minHeight = ''
        hold.style.removeProperty('--fc-pic-h')
      }
      controls(hold, !(gone > 0 && 'bare' in bench.dataset))
      bench.style.setProperty('--fc-pin-top', `${top + small + GAP}px`)
    }
    const queue = () => { raf ||= requestAnimationFrame(draw) }
    draw()
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    const sizer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(queue) : null
    bench?.querySelectorAll('.fc-hold, .fc-actionbar, .fc-rail--bar').forEach((el) => sizer?.observe(el))
    // The Before and After views swap one holder for the other.
    const watcher = new MutationObserver(() => {
      bench.querySelectorAll('.fc-hold').forEach((el) => sizer?.observe(el))
      queue()
    })
    if (bench) watcher.observe(bench, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'data-bare'] })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
      sizer?.disconnect()
      watcher.disconnect()
      clear(bench)
    }
  }, [benchRef, on])

  return useCallback(() => {
    const m = on ? measure(benchRef.current) : null
    if (!m) return stickyTopOffset()
    return m.top + Math.min(Number(m.hold.dataset.full) || m.least, m.least) + GAP
  }, [benchRef, on])
}
