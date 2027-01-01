import { createContext, useContext, useState, useCallback, useEffect, useRef, Suspense } from 'react'
import { lazyRoute } from '../utils/lazyRoute'
import { trackUpgradeClick, trackUpgradeGate } from '../utils/analytics'

// The modal and its stylesheet load on demand, not with the first paint, and
// are fetched once the page is idle so the first open does not wait.
const loadModal = () => import('../components/ProUpgradeModal')
const ProUpgradeModal = lazyRoute(loadModal)

// App-wide Pro-upgrade modal (Image 3). Any gated feature calls
//   const { openProModal } = useProModal()
//   openProModal({ title, subtitle, features })  // all optional
// to raise the canonical upgrade modal over the current page. One component,
// reused by every Pro gate site-wide — no per-page upgrade popups.
const ProModalContext = createContext(null)

export function ProModalProvider({ children }) {
  const [opts, setOpts] = useState(null)

  // P-001: the canonical upgrade-gate event. Fired HERE rather than at the 16
  // call sites, so a gate added later is measured by existing rather than by
  // someone remembering. `gate` names which wall the user hit; without it the
  // count says people upgrade but not what pushed them.
  //
  // EVERY call site now names one. The `next.title` fallback is kept because
  // analytics must never throw, but it is no longer load-bearing:
  // tests/unit/upgrade-gate-names.test.js fails the build if any openProModal
  // call omits `gate`. The fallback was actively harmful while it was in use —
  // several walls share a title, and three separate ones read "Go beyond N
  // colours", so the dashboard reported one wall where there were three.
  // `onClose` (optional) runs once when this popup closes, however it closes: the
  // try-first catches use it to undo what they applied. The popup lives here, above
  // the routes, so leaving for /plans does not take it down mid-way. A popup that
  // replaces one still open closes that one first, so its undo is never lost.
  const onCloseRef = useRef(null)
  const openProModal = useCallback((next = {}) => {
    try { trackUpgradeGate(next.gate || next.title || 'unnamed') } catch { /* analytics must never block a gate */ }
    const prev = onCloseRef.current
    onCloseRef.current = typeof next.onClose === 'function' ? next.onClose : null
    if (prev && prev !== onCloseRef.current) prev()
    setOpts(next)
  }, [])
  const closeProModal = useCallback(() => {
    const done = onCloseRef.current
    onCloseRef.current = null
    setOpts(null)
    done?.()
  }, [])

  useEffect(() => {
    const warm = () => { loadModal().catch(() => {}) }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 4000 })
      return () => window.cancelIdleCallback?.(id)
    }
    const t = setTimeout(warm, 2000)
    return () => clearTimeout(t)
  }, [])

  return (
    <ProModalContext.Provider value={{ openProModal, closeProModal }}>
      {children}
      {opts && <Suspense fallback={null}><ProUpgradeModal opts={opts} onClose={closeProModal} /></Suspense>}
    </ProModalContext.Provider>
  )
}

// The same event for a wall that does not raise this modal but links to
// /plans (every Pro CTA goes to /plans).
// Kept in this file so there is still ONE place the upgrade-gate event fires
// from (tests/unit/upgrade-gate-names.test.js).
// Such a wall is a link, so meeting it and pressing it are one press. A gate
// that opens a popup of its own passes `pressed: false`; the popup reports the press.
export function reportUpgradeGate(gate, { pressed = true } = {}) {
  try { trackUpgradeGate(gate || 'unnamed') } catch { /* analytics must never block a gate */ }
  if (pressed) reportUpgradeClick(gate)
}

export function reportUpgradeClick(gate) {
  try { trackUpgradeClick(gate || 'unnamed') } catch { /* analytics must never block a gate */ }
}

export function useProModal() {
  const ctx = useContext(ProModalContext)
  if (!ctx) throw new Error('useProModal must be used within a ProModalProvider')
  return ctx
}
