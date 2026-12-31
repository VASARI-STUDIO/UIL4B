import { useEffect, useLayoutEffect, useRef } from 'react'

const EASE = 'cubic-bezier(.23,1,.32,1)'
const WIPE = 'cubic-bezier(.5,0,.1,1)'

// The name on an animation that changes where a column is.
const SLIDE = 'pal-slide'
/** True while the columns are on their way to new places, so what is under a pointer is about to change. */
export const boardSliding = () => [...document.querySelectorAll('.pal-desk .pal-col')].some((el) => el.getAnimations?.().some((m) => m.id === SLIDE))

const still = () => {
  // The site's own switch wins over the system setting, either way.
  const chosen = document.documentElement.dataset.reducedMotion
  return chosen ? chosen === 'true' : Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

// How the colours move when the palette changes. `roll` is a counter that goes up
// on every Randomise, `quiet` is true while a slider or picker is being dragged.
export function useBoardMotion({ colors, locked, roll, quiet, rows }) {
  const was = useRef(null)
  useLayoutEffect(() => {
    const cols = [...document.querySelectorAll('.pal-desk .pal-col')]
    const now = cols.map((el, k) => ({ colour: colors[k], rect: el.getBoundingClientRect() }))
    const before = was.current
    was.current = { list: now, roll }
    if (!before || quiet || still() || !cols[0]?.animate) return
    const old = before.list.map((p) => p.colour)
    const changed = now.filter((p, k) => p.colour !== old[k]).length
    const rolled = before.roll !== roll
    if (!changed && !rolled && now.length === old.length) return
    const step = Math.min(36, 144 / Math.max(1, cols.length - 1))
    const moved = now.length === old.length && changed > 0 && [...old].sort().join() === [...colors].sort().join()
    cols.forEach((el, k) => {
      const from = before.list[k]
      if (rolled) {
        if (locked.has(k)) {
          el.querySelector('.is-locked')?.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 280, delay: k * step, easing: EASE })
        } else if (from && from.colour !== colors[k]) {
          const ghost = document.createElement('span')
          ghost.className = 'pal-ghost'
          ghost.setAttribute('aria-hidden', 'true')
          ghost.style.setProperty('--pal-was', from.colour)
          el.prepend(ghost)
          const end = rows ? 'inset(0 0 0 100%)' : 'inset(0 0 100% 0)'
          const run = ghost.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: end }], { duration: 340, delay: k * step, easing: WIPE, fill: 'both' })
          run.onfinish = run.oncancel = () => ghost.remove()
        }
      } else if (moved) {
        const src = before.list[old.indexOf(colors[k])]
        const dx = src.rect.left - now[k].rect.left
        const dy = src.rect.top - now[k].rect.top
        if (Math.abs(dx) + Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { id: SLIDE, duration: 260, easing: EASE })
      } else if (now.length > old.length && !old.includes(colors[k])) {
        el.animate([{ flexGrow: 0.001, minHeight: 0 }, { flexGrow: 1, minHeight: 0 }], { id: SLIDE, duration: 260, easing: EASE })
      } else if (now.length === old.length && changed > 1 && from.colour !== colors[k]) {
        el.animate([{ backgroundColor: from.colour }, { backgroundColor: colors[k] }], { duration: 220, delay: k * 24, easing: EASE, fill: 'backwards' })
      }
    })
  })
}

// On Undo and Reset (`tick` goes up) each slider thumb travels from where it was
// to where it now is, one after the other. The numbers change at once.
export function useSliderTravel(tick) {
  const was = useRef({ tick, values: [] })
  const stop = useRef(null)
  useLayoutEffect(() => {
    stop.current?.()
    const inputs = [...document.querySelectorAll('.pal-desk .pal-dock input[type="range"]')]
    const to = inputs.map((el) => el.value)
    const from = was.current.values
    const moved = was.current.tick !== tick
    was.current = { tick, values: to }
    if (!moved || still()) return
    const ease = (x) => 1 - (1 - x) ** 4
    let start = 0
    let frame = 0
    const step = (now) => {
      start ||= now
      let going = false
      inputs.forEach((el, k) => {
        const a = Number(from[k] ?? from[from.length - 1] ?? to[k])
        const b = Number(to[k])
        const at = Math.min(1, Math.max(0, (now - start - k * 20) / 300))
        if (at < 1) going = true
        el.value = at < 1 ? a + (b - a) * ease(at) : b
      })
      if (going) frame = requestAnimationFrame(step)
    }
    step(performance.now())
    stop.current = () => {
      cancelAnimationFrame(frame)
      inputs.forEach((el, k) => { el.value = to[k] })
    }
  })
  useEffect(() => () => stop.current?.(), [])
}

// Where messages sit: just above the role line on computers, above the buttons
// or panel elsewhere. palette-new.css reads the variable.
export function useMessageSpot(exploring) {
  useEffect(() => {
    const root = document.documentElement
    const place = () => {
      const tops = [...document.querySelectorAll('.pal-desk :is(.pal-id, .pal-foot, .pal-dock)')]
        .filter((el) => el.offsetHeight && (window.innerWidth >= 1024 ? el.matches('.pal-id') : !el.matches('.pal-id')))
        .map((el) => el.getBoundingClientRect().top)
      // Under 1024 Explore covers the foot, so a message sits on top of it, never over its tiles.
      // Its height, not its place: it may still be sliding in.
      const explore = window.innerWidth < 1024 && document.querySelector('.pal-desk .plb-sx')?.offsetHeight
      // On its side a phone has Explore beside the rows, so the message sits beside it, at the foot.
      const side = explore && document.querySelector('.pal-desk.is-side')
      if (side) root.style.setProperty('--pal-toast-b', '8px')
      else if (explore) root.style.setProperty('--pal-toast-b', `${explore + 8}px`)
      // A tablet's message sits over the dock's top right.
      else if (document.querySelector('.pal-desk.is-tab')) root.style.setProperty('--pal-toast-b', '84px')
      else if (tops.length) root.style.setProperty('--pal-toast-b', `${Math.max(8, Math.round(window.innerHeight - Math.min(...tops) + 8))}px`)
      const panel = window.innerWidth >= 1024 || side ? document.querySelector('.pal-desk .plb-sx')?.offsetWidth || 0 : 0
      root.style.setProperty('--pal-toast-r', `${16 + panel}px`)
    }
    const watch = new MutationObserver((list) => { if (list.some((m) => m.target.classList?.contains('toast'))) place() })
    watch.observe(root, { subtree: true, attributes: true, attributeFilter: ['class'] })
    place()
    const panel = exploring ? document.querySelector('.pal-desk .plb-sx') : null
    const grown = panel ? new ResizeObserver(place) : null
    grown?.observe(panel)
    return () => { watch.disconnect(); grown?.disconnect(); root.style.removeProperty('--pal-toast-b'); root.style.removeProperty('--pal-toast-r') }
  }, [exploring])
}
