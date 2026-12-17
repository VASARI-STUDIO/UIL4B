import { useEffect, useRef } from 'react'
import { whenSettled } from './useCloseOnBack.js'

// Makes the system Back button close a full-screen dialog instead of leaving
// the page. While `active`, one history entry is pushed (a copy of the current
// state plus a marker, so the router sees the same entry and the URL does not
// change); Back pops it and `onClose` runs. When the dialog closes any other
// way, the entry is taken off again, but only if it is still the current one.
//
// If an overlay is still taking its own entry off (a sheet handing over to this
// dialog), the push waits for that back() so it is not the entry that pops, and
// the popstate that back() causes is ignored here.
//
// Strict Mode runs an effect, its cleanup, then the effect again, all
// synchronously in one commit. The cleanup therefore defers the pop to a
// microtask and checks whether the effect has come back first, so a dev
// double-run does not close the dialog it just opened. A microtask, not a
// timer, keeps the window short: a navigation made after the dialog closes
// cannot slip in before the pop. If one already did (the entry or the URL is no
// longer what it was at cleanup), the pop is skipped, since back() would undo
// that navigation instead of removing this dialog's entry.
const MARKER = 'dialogBack'

export default function useBackClosesDialog(active, onClose) {
  const live = useRef(false)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])

  useEffect(() => {
    if (!active) return undefined
    live.current = true
    let alive = true
    let listening = false
    const onPop = (event) => {
      if (event.__overlaySelf) return
      closeRef.current()
    }
    whenSettled(() => {
      if (!alive) return
      if (!window.history.state?.[MARKER]) {
        window.history.pushState({ ...window.history.state, [MARKER]: 1 }, '')
      }
      window.addEventListener('popstate', onPop)
      listening = true
    })
    return () => {
      live.current = false
      alive = false
      if (listening) window.removeEventListener('popstate', onPop)
      const stateAtClose = window.history.state
      const hrefAtClose = window.location.href
      queueMicrotask(() => {
        if (live.current) return
        const { state } = window.history
        // A navigation that landed first has its own entry: popping now would
        // undo it. Only the entry this dialog pushed, still current, comes off.
        if (state !== stateAtClose || window.location.href !== hrefAtClose) return
        if (state?.[MARKER]) window.history.back()
      })
    }
  }, [active])
}
