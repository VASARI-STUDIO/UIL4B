// DEFERRED One Tap mount. Same default export, held back until the Firebase
// gate opens — see src/utils/firebaseAccess.lazy.js.
//
// WHY IT WAITS ON THE GATE RATHER THAN JUST BEING LAZY. GoogleOneTap reads
// GOOGLE_CLIENT_ID from utils/firebase, so merely IMPORTING it pulls the whole
// Firebase chunk down. A bare `lazy()` would fetch it the moment App renders,
// which is the first paint — the exact thing the deferral exists to avoid. So
// the gate is awaited BEFORE the dynamic import is even started.
//
// `fallback={null}` is right rather than lazy: One Tap renders a floating
// Google prompt over the page, and "not there yet" is what it already looks
// like for the seconds before Google Identity Services loads.
import { Suspense } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { whenFirebaseGate } from '../utils/firebaseAccess'
import { oneTapAllowed } from './oneTapRoutes'
// `lazy` in this file is lazyRoute, not React's: if the file for the One Tap prompt
// failed to download, it waits for the recovery reload instead of crashing.
import { lazyRoute as lazy } from '../utils/lazyRoute'

// The prompt is a nicety, so it waits for the page to finish loading and the
// browser to go idle before anything for it is fetched: the Firebase gate is
// only armed after this, and the Google script after that. A timeout keeps a
// busy page from holding it back for ever.
const IDLE_TIMEOUT_MS = 4000
function afterLoadAndIdle() {
  return new Promise((resolve) => {
    const idle = () => {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => resolve(), { timeout: IDLE_TIMEOUT_MS })
      else setTimeout(resolve, 2500)
    }
    if (document.readyState === 'complete') idle()
    else window.addEventListener('load', idle, { once: true })
  })
}

const GoogleOneTap = lazy(() => afterLoadAndIdle().then(() => whenFirebaseGate()).then(() => import('./GoogleOneTap')))

export default function OneTapMount(props) {
  // Off this route the dynamic import never starts, so no Google script loads.
  const { pathname } = useLocation()
  // Never for someone signed in, and not while a remembered session is still
  // being confirmed (that would fetch the script for a visitor about to be signed in).
  const { user, loading } = useAuth()
  if (!oneTapAllowed(pathname) || user || loading) return null
  return (
    <Suspense fallback={null}>
      <GoogleOneTap {...props} />
    </Suspense>
  )
}
