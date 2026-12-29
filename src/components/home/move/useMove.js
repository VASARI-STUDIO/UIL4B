import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { getLenis } from '../../../hooks/useSmoothScroll'
import { DASH_AT, HEAD, follow, frameAt, places, settled, through, toolAt, towards } from './moveModel.js'

// THE SCROLL PLAYS THE MOVE. A sticky box is held under the bar inside a taller track; how far it has been
// held picks where the move stands, forwards and backwards (moveModel.js). Only the parts named in `draw` are touched on a
// scroll; React hears when the phase or the tool changes.

const RUN_MS = 610 // the names' run, as home-bookmarks.css times it
const WIDE = 1024
const WARM_AFTER_MS = 1000

export function useMove({ track, reduced, count }) {
  const [state, setState] = useState({ phase: 'names', at: 0, view: 'names' })
  const parts = useRef({})
  const plan = useRef(null)
  const moves = useRef([])
  const last = useRef(null)
  const names = useRef(0)
  const run = useRef({ id: 0, at: 0, snap: true })
  const warm = useRef(0) // how many of the tools have been laid out ahead of their turn

  const scrolled = useCallback(() => {
    const pin = track.firstElementChild
    return pin.getBoundingClientRect().top - track.getBoundingClientRect().top
  }, [track])

  const draw = useCallback(() => {
    const p = parts.current
    if (!plan.current || !track) return
    const { at: spots, zoom, hello, fit } = plan.current
    const to = scrolled() / zoom
    const r = run.current
    const goal = reduced || r.snap ? settled(to, count) : follow(to, count)
    p.side.style.setProperty('--fill', reduced ? 1 : (.2 + .8 * through(to, count)).toFixed(3))
    cancelAnimationFrame(r.id)
    r.id = 0
    const now = performance.now()
    let y = goal
    if (reduced) y = goal < DASH_AT ? 0 : goal
    else if (!r.snap && last.current !== null && last.current !== goal) {
      y = towards(last.current, goal, r.at ? Math.min(50, now - r.at) : 16, count)
    }
    r.snap = false
    r.at = y === goal ? 0 : now
    if (y !== goal && !reduced) r.id = requestAnimationFrame(() => play.current())
    if (y === last.current) return
    last.current = y
    const f = frameAt(y, spots, count)
    const { box, pane } = f
    p.screen.style.cssText = `transform:translate(${box.x}px,${box.y}px);width:${box.w}px;height:${box.h}px`
    p.bar.style.transform = `scale(${f.bar})`
    p.bar.style.width = `${box.w / f.bar}px`
    p.card.style.opacity = f.card
    p.card.style.visibility = f.card ? 'visible' : 'hidden'
    p.dash.style.transform = `scale(${f.dashScale * fit})`
    p.dash.style.opacity = f.dash
    p.dash.style.visibility = pane.show && !f.dash ? 'hidden' : 'visible'
    p.pane.style.cssText = `transform:translateY(${pane.y}px) scale(${pane.scale});width:${pane.w}px;height:${pane.h}px;opacity:${pane.show};visibility:${pane.show ? 'visible' : 'hidden'}`
    f.turns.forEach((t, i) => {
      const el = p.tools[i]
      const next = f.turns[i + 1] ?? 0
      const seen = t > 0 && next < 1
      el.style.visibility = seen && pane.show ? 'inherit' : 'hidden'
      el.style.contentVisibility = i < warm.current || (seen && pane.show) ? 'visible' : ''
      el.style.transform = seen && (t < 1 || next > 0) ? `translateY(${(1 - t) * 100 - next * 18}%)` : 'none'
    })
    p.bye.style.opacity = f.bye
    p.hello.style.opacity = f.hello
    p.hello.style.transform = `translate(${hello.x}px,${hello.y}px)`
    p.side.style.opacity = f.side
    names.current = f.run
    moves.current.forEach((move) => { move.currentTime = f.run * RUN_MS })
    const view = f.run <= 0 ? 'names' : f.names ? 'going' : 'app'
    setState((was) => (was.phase === f.phase && was.at === f.at && was.view === view ? was : { phase: f.phase, at: f.at, view }))
  }, [track, reduced, count, scrolled])

  const play = useRef(draw)
  useLayoutEffect(() => { play.current = draw }, [draw])

  // Every size the plan depends on, read once for each layout.
  useLayoutEffect(() => {
    if (!track) return undefined
    const pin = track.firstElementChild
    const stage = parts.current.screen.parentElement
    const read = () => {
      const p = parts.current
      const box = stage.getBoundingClientRect()
      const zoom = box.width / stage.offsetWidth || 1
      const width = stage.offsetWidth
      const top = (box.top - pin.getBoundingClientRect().top) / zoom
      const wide = window.innerWidth >= WIDE
      const room = pin.offsetHeight / zoom
      // On a short window the dashboard is drawn a little smaller, so all of it is on the screen.
      const above = room < 700 ? 96 : 124
      const dw = Math.min(1180, width)
      let fit = 1
      for (; fit > 0.6; fit -= 0.04) {
        p.dash.style.width = `${dw / fit}px`
        p.dash.style.setProperty('--small', `${Math.ceil(12 / fit * 2) / 2}px`)
        if (p.dash.offsetHeight * fit <= room - above - 24 - HEAD) break
      }
      const at = places({ width, room, top, above, card: { w: p.card.offsetWidth, h: p.card.offsetHeight }, stageH: stage.offsetHeight, dashH: p.dash.offsetHeight * fit, wide })
      const hello = { x: (width - p.hello.offsetWidth) / 2, y: (at.above - p.hello.offsetHeight) / 2 + 4 - top }
      // The list stands midway down the screen it is beside, or midway between the bar and the screen under it.
      const free = at.tool.h - p.side.offsetHeight
      p.side.style.top = `${wide ? at.tool.y + free / 2 : Math.max(16, (at.tool.y + top - p.side.offsetHeight) / 2) - top}px`
      plan.current = { at, zoom, fit, hello }
      last.current = null
      run.current.snap = true
      draw()
    }
    read()
    const size = new ResizeObserver(read)
    ;[track, stage, parts.current.card, parts.current.hello].forEach((el) => size.observe(el))
    const near = new IntersectionObserver((entries) => {
      run.current.snap = true
      draw()
      if (entries.at(-1).isIntersecting) window.addEventListener('scroll', draw, { passive: true })
      else window.removeEventListener('scroll', draw)
    })
    near.observe(track)
    return () => { size.disconnect(); near.disconnect(); window.removeEventListener('scroll', draw); cancelAnimationFrame(run.current.id) }
  }, [track, draw])

  // The tools are out of sight until the scroll opens them, and laying them out is most of what the section costs. So
  // the browser skips them at first (home-move.css), and they are laid out one at a time once it has nothing else to do:
  // on a slow device the rest of the page arrives first. One that is reached sooner is laid out as it shows.
  // A layout effect, because React hides the section while the phone's loads: that stops a layout effect and not a plain
  // one, which would go on to tools it no longer has.
  useLayoutEffect(() => {
    if (!track) return undefined
    const idle = typeof window.requestIdleCallback === 'function'
    const { tools } = parts.current
    let id = 0
    const next = () => { if (warm.current < tools.length) id = idle ? window.requestIdleCallback(step) : window.setTimeout(step, 200) }
    const step = () => { tools[warm.current].style.contentVisibility = 'visible'; warm.current += 1; next() }
    const timer = window.setTimeout(next, WARM_AFTER_MS)
    return () => { window.clearTimeout(timer); if (idle) window.cancelIdleCallback(id); else window.clearTimeout(id) }
  }, [track])

  // The names' own movements are paused in the stylesheet, and the scroll sets how much of them has run.
  const { view } = state
  useLayoutEffect(() => {
    moves.current = track ? parts.current.screen.parentElement.getAnimations({ subtree: true }).filter((move) => move.playState === 'paused') : []
    moves.current.forEach((move) => { move.currentTime = names.current * RUN_MS })
    draw()
  }, [track, view, draw])

  const scrollTo = useCallback((y, instant = false) => {
    const zoom = plan.current?.zoom || 1
    const top = track.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(track.firstElementChild).top) + y * zoom
    run.current.snap = instant
    const lenis = getLenis()
    if (lenis) lenis.scrollTo(top, { immediate: instant, force: true })
    else window.scrollTo({ top, behavior: instant || reduced ? 'instant' : 'smooth' })
  }, [track, reduced])

  // For the keyboard: there at once, drawn and usable before the next key.
  const jump = (y) => flushSync(() => { scrollTo(y, true); draw() })

  const part = useCallback((name, i) => (el) => {
    if (i === undefined) parts.current[name] = el
    else (parts.current[name] ||= [])[i] = el
  }, [])

  useEffect(() => { if (track) draw() }, [track, draw])
  return { ...state, part, scrollTo, toTool: (i) => scrollTo(toolAt(i)), jumpTo: (i) => jump(i < -1 ? 0 : i < 0 ? DASH_AT : toolAt(i)), toNames: () => scrollTo(0, true) }
}
