import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getLenis } from '../../../hooks/useSmoothScroll'
import { DASH_AT, frameAt, places, settled, toolAt } from './moveModel.js'

// THE SCROLL PLAYS THE MOVE. A sticky box is held under the bar inside a taller track; how far it has been
// held is how far the move has run, forwards and backwards. Only the parts named in `draw` are touched on a
// scroll; React hears when the phase or the tool changes.

const RUN_MS = 610 // the names' run, as home-bookmarks.css times it
const WIDE = 1024

export function useMove({ track, reduced, count }) {
  const [state, setState] = useState({ phase: 'names', at: 0, view: 'names' })
  const parts = useRef({})
  const plan = useRef(null)
  const moves = useRef([])
  const last = useRef(null)

  const scrolled = useCallback(() => {
    const pin = track.firstElementChild
    return pin.getBoundingClientRect().top - track.getBoundingClientRect().top
  }, [track])

  const draw = useCallback(() => {
    const p = parts.current
    if (!plan.current || !track) return
    const { at: spots, tile, zoom, hello } = plan.current
    const raw = scrolled() / zoom
    const y = reduced ? settled(raw, count) : raw
    if (y === last.current) return
    last.current = y
    const f = frameAt(y, spots, tile, count)
    const { box, pane } = f
    p.screen.style.cssText = `transform:translate(${box.x}px,${box.y}px);width:${box.w}px;height:${box.h}px`
    p.bar.style.transform = `scale(${f.bar})`
    p.bar.style.width = `${box.w / f.bar}px`
    p.card.style.opacity = f.card
    p.card.style.visibility = f.card ? 'visible' : 'hidden'
    p.dash.style.transform = `scale(${f.dashScale})`
    p.dash.style.opacity = f.dash
    p.dash.style.visibility = f.dash && f.slide < 1 ? 'visible' : 'hidden'
    p.pane.style.cssText = `transform:translate(${pane.x}px,${pane.y}px) scale(${pane.scale});width:${pane.w}px;height:${pane.h}px;border-radius:${pane.r}px;opacity:${pane.show};visibility:${pane.show ? 'visible' : 'hidden'}`
    f.turns.forEach((t, i) => {
      const el = p.tools[i]
      const next = f.turns[i + 1] ?? 0
      const seen = t > 0 && next < 1
      el.style.visibility = seen && pane.show ? 'inherit' : 'hidden'
      el.style.transform = seen && (t < 1 || next > 0) ? `translateY(${(1 - t) * 100 - next * 18}%)` : 'none'
    })
    p.bye.style.opacity = f.bye
    p.hello.style.opacity = f.hello
    p.hello.style.transform = `translate(${hello.from.x + (hello.to.x - hello.from.x) * f.across}px,${hello.from.y + (hello.to.y - hello.from.y) * f.down}px) scale(${1 + (hello.scale - 1) * f.down})`
    p.side.style.opacity = f.side
    p.side.style.transform = `translateY(${(1 - f.side) * 24}px)`
    p.side.style.setProperty('--gone', Math.min(1, Math.max(0, (y - toolAt(0)) / (toolAt(count - 1) - toolAt(0)))))
    moves.current.forEach((move) => { move.currentTime = f.run * RUN_MS })
    const view = f.run <= 0 ? 'names' : f.names ? 'going' : 'app'
    setState((was) => (was.phase === f.phase && was.at === f.at && was.view === view ? was : { phase: f.phase, at: f.at, view }))
  }, [track, reduced, count, scrolled])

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
      p.dash.style.width = `${Math.min(1180, width)}px`
      const at = places({ width, room: pin.offsetHeight / zoom, top, card: { w: p.card.offsetWidth, h: p.card.offsetHeight }, stageH: stage.offsetHeight, dashH: p.dash.offsetHeight, wide })
      const pic = p.dash.querySelector('[data-opens]')
      let x = 0
      let y = 0
      for (let el = pic; el && el !== p.dash; el = el.offsetParent) { x += el.offsetLeft; y += el.offsetTop }
      const hw = p.hello.offsetWidth
      const from = { x: (width - hw) / 2, y: (at.above - p.hello.offsetHeight) / 2 + 4 - top }
      // Beside the tools the heading steps back and the tool on show is the large line.
      const scale = wide ? .5 : 1
      const hh = p.hello.offsetHeight * scale
      const to = wide ? { x: 0, y: at.tool.y + Math.max(8, (at.tool.h - hh - 32 - p.side.offsetHeight) / 2) } : { x: from.x, y: 24 - top }
      const sideY = to.y + hh + (wide ? 32 : 16)
      p.side.style.top = `${sideY}px`
      plan.current = { at, tile: { x, y, w: pic.offsetWidth, h: pic.offsetHeight }, zoom, hello: { from, to, scale } }
      last.current = null
      draw()
    }
    read()
    const size = new ResizeObserver(read)
    ;[track, stage, parts.current.card, parts.current.hello].forEach((el) => size.observe(el))
    const near = new IntersectionObserver((entries) => {
      draw()
      if (entries.at(-1).isIntersecting) window.addEventListener('scroll', draw, { passive: true })
      else window.removeEventListener('scroll', draw)
    })
    near.observe(track)
    return () => { size.disconnect(); near.disconnect(); window.removeEventListener('scroll', draw) }
  }, [track, draw])

  // The names' own movements are paused in the stylesheet, and the scroll sets how much of them has run.
  const { view } = state
  useLayoutEffect(() => {
    moves.current = track ? parts.current.screen.parentElement.getAnimations({ subtree: true }).filter((move) => move.playState === 'paused') : []
    last.current = null
    draw()
  }, [track, view, draw])

  const scrollTo = useCallback((y, instant = false) => {
    const zoom = plan.current?.zoom || 1
    const top = track.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(track.firstElementChild).top) + y * zoom
    const lenis = getLenis()
    if (lenis) lenis.scrollTo(top, { immediate: instant, force: true })
    else window.scrollTo({ top, behavior: instant || reduced ? 'instant' : 'smooth' })
  }, [track, reduced])

  const part = useCallback((name, i) => (el) => {
    if (i === undefined) parts.current[name] = el
    else (parts.current[name] ||= [])[i] = el
  }, [])

  useEffect(() => { if (track) draw() }, [track, draw])
  return { ...state, part, scrollTo, toTool: (i, instant) => scrollTo(toolAt(i), instant), toDash: () => scrollTo(DASH_AT, true), toNames: () => scrollTo(0, true) }
}
