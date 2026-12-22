// Sizes the inline preview host so its foot clears what sits under it, and the page never scrolls:
// the room between the host's top and the viewport's bottom, less what is below. From 768 that is
// the docked bar and a gap. On a phone it is whatever follows the host in the page (a note, a
// status line) and the body's own bottom padding, which already clears the dock and the tab bar.
// Re-measured on resize and when the content around it changes height. Off leaves the CSS
// default in place. `min` is the least height it will give the host; a tablet whose host sits below a
// tall panel passes a lower one so the host still ends above the bar.
import { useLayoutEffect } from 'react'

const BELOW = 84
const MIN = 360
// A phone gives the host the room there is, down to this, so its footer never sits under the dock.
const PHONE_MIN = 240

/** Height of everything that follows `el` inside the tool's body, and that body's bottom padding. */
function phoneBelow(el) {
  const body = el.closest('.tl-body')
  // The 8 px is the grid gap between the host and what follows, which the sibling heights miss.
  let below = (body ? parseFloat(getComputedStyle(body).paddingBottom) || 0 : BELOW) + 8
  for (let node = el; node && node !== body; node = node.parentElement) {
    for (let next = node.nextElementSibling; next; next = next.nextElementSibling) {
      if (getComputedStyle(next).position !== 'fixed') below += next.getBoundingClientRect().height
    }
  }
  return below
}

export default function useFitHeight(hostRef, enabled, phone = false, min = phone ? PHONE_MIN : MIN) {
  useLayoutEffect(() => {
    const el = hostRef.current
    if (!el) return undefined
    if (!enabled) { el.style.removeProperty('--tpv-h'); return undefined }
    const run = () => {
      const below = phone ? phoneBelow(el) : BELOW
      const room = window.innerHeight - Math.round(el.getBoundingClientRect().top) - below
      el.style.setProperty('--tpv-h', `${Math.max(min, room)}px`)
    }
    run()
    window.addEventListener('resize', run)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null
    ro?.observe(document.body)
    return () => { window.removeEventListener('resize', run); ro?.disconnect() }
  }, [hostRef, enabled, phone, min])
}

// The side panel beside the stage (from 1024) ends above the docked bar, like the stage does:
// `--tpv-h` is the room from the panel's top to the bar, and the panel scrolls inside it. The panel
// is found by selector because the page owns it and a notice above it moves its top. Below 1024 the
// panel is a card in the flow (or the phone sheet) and is left alone.
export function useFitPanel(selector) {
  useLayoutEffect(() => {
    const run = () => {
      const el = document.querySelector(selector)
      if (!el) return
      if (window.innerWidth < 1024) { el.style.removeProperty('--tpv-h'); return }
      const top = Math.round(el.getBoundingClientRect().top)
      el.style.setProperty('--tpv-h', `${Math.max(MIN, window.innerHeight - top - BELOW)}px`)
    }
    run()
    window.addEventListener('resize', run)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null
    ro?.observe(document.body)
    return () => { window.removeEventListener('resize', run); ro?.disconnect() }
  }, [selector])
}
