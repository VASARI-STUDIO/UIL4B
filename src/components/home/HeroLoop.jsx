import { Suspense, useEffect } from 'react'
import { lazyRoute as lazy } from '../../utils/lazyRoute'
import { loopFrame } from './heroLoopSize'
import { loadHomeFaces } from './homeFaces'
import LoopStill from './LoopStill'

// THE HERO LOOP'S MODULE, loaded on its own so it never sits on the hero's
// critical path. HomeHero reserves this frame's box before the module arrives
// (home-hero.css, `.hh-slot`), so mounting it moves nothing.
//
// It draws one size, the one HomeHero picked, inside the frame at that size's
// fixed dimensions (the phone's fills the room left on the first screen). Each size is its own chunk, so a visitor downloads only the
// loop they see. A size without a panel stays an empty frame, hidden from
// assistive tech.
const PANELS = {
  large: lazy(() => import('./hero-loop/LoopLarge')),
  wide: lazy(() => import('./hero-loop/LoopStandard')),
  tablet: lazy(() => import('./hero-loop/LoopTablet')),
  phone: lazy(() => import('./phone/PhoneDemo')),
}

// Rendered beside the panel inside its own Suspense boundary, so its effect runs
// only once the panel's chunk has loaded and committed: that is the moment the
// loop has something to show, and the frame's entrance waits for it.
function LoopReady({ onReady }) {
  useEffect(() => { onReady() }, [onReady])
  return null
}

export default function HeroLoop({ size, playing, onReady, paused, onPaused }) {
  const Panel = PANELS[size]

  // The Font Pair scene sets the sample brand's heading and its alternatives in
  // their own faces. loadHomeFaces adds the stylesheet once however many times a
  // loop mounts, and a face downloads only when text uses it.
  // A size with no panel has nothing to wait for.
  useEffect(() => {
    if (!Panel) onReady?.()
  }, [Panel, onReady])

  useEffect(() => {
    if (!Panel) return
    // The stylesheet would otherwise share
    // the first load's bandwidth with the CSS and the Geist/Switzer files. The
    // scenes name a fallback stack, so text is visible until the faces land; the
    // fetch starts once the browser is idle (or after the timeout, whichever is first).
    const start = () => loadHomeFaces()
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(start, { timeout: 3000 })
      return () => window.cancelIdleCallback?.(id)
    }
    const id = window.setTimeout(start, 1500)
    return () => window.clearTimeout(id)
  }, [Panel])

  return (
    <div className="hh-loop" data-size={size} style={loopFrame(size)} aria-hidden={Panel ? undefined : 'true'}>
      {Panel && (
        <Suspense fallback={<LoopStill size={size} />}>
          <Panel active={playing} paused={paused} onPaused={onPaused} />
          {onReady && <LoopReady onReady={onReady} />}
        </Suspense>
      )}
    </div>
  )
}
