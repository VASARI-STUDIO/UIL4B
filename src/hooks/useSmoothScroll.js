import { useEffect } from 'react'
import { useAppearance } from '../contexts/AppearanceContext'

// App-wide smooth scroll. A single Lenis instance lives as a module singleton so
// any part of the app can reach the live scroller without prop-drilling or a
// dedicated context: the route-change scroll reset (App), the home motion system
// (useHomeMotion subscribes ScrollTrigger to it instead of owning its own Lenis),
// and modal scroll-locks (ExportPanel stops/starts it while open).
//
// Reduced motion is authoritative via AppearanceContext: when it is on we never
// instantiate Lenis and leave native scrolling completely untouched — getLenis()
// returns null and every caller falls back to the browser's own scroll. The
// effect is keyed on that toggle, so flipping the setting live tears Lenis down or
// rebuilds it cleanly. One rAF loop drives the instance and nothing else does.

let lenisInstance = null

export function getLenis() {
  return lenisInstance
}

export function setLenis(instance) {
  lenisInstance = instance
}

export default function useSmoothScroll() {
  const { reducedMotion } = useAppearance()

  useEffect(() => {
    if (reducedMotion) return undefined

    // Lenis is fetched and started once the page is idle, not during the first
    // paint: its parse and setup were a long task on the mobile profile, and
    // nothing needs the smooth scroller before the visitor first scrolls.
    // getLenis() is null until then and every caller already falls back to the
    // browser's own scroll (same as under reduced motion).
    let cancelled = false
    let teardown = null
    const mount = (Lenis) => {

    // `allowNestedScroll` is the whole answer to "the popup doesn't scroll, the
    // page behind it does", and it is deliberately set HERE rather than at each
    // popup.
    //
    // Lenis intercepts the wheel globally and drives the page itself. Without
    // this option it hands an inner element back to the browser only when that
    // element — or an ancestor — carries `data-lenis-prevent`. The app had FOUR
    // of those attributes in total (three in PaletteBuilder, one in
    // IconLibrary) against a dozen scrollable overlays, so for the rest the
    // wheel scrolled the page while the user's pointer sat inside the popup.
    // That is a reported bug, and it reproduces exactly: with
    // the pointer in the prompt modal's body, one wheel gesture moved the PAGE
    // 500px and the modal 0.
    //
    // Adding the attribute to the overlays we know about today is how the count
    // got to four: it fixes the popups someone remembered and silently omits the
    // next one. With this option Lenis asks the DOM instead of asking us — it
    // measures the element under the pointer and stays out of the way while that
    // element can still scroll in the gesture's direction — so a popup added
    // next year inherits the behaviour without knowing this file exists.
    //
    // It does NOT take the page away from Lenis: an element that cannot scroll
    // any further hands the gesture straight back, so ordinary page scrolling,
    // and the horizontal rails (whose containment is `overscroll-behavior-inline`
    // and so leaves the vertical axis to Lenis), are untouched.
    //
    // What stops a popup passing the gesture on once it reaches its own end is
    // `overscroll-behavior: contain` on the scrolling element — Lenis reads it
    // and keeps out at the boundary too. Most overlay bodies already set it; the
    // ones that go through useModalDialog/usePopover now get it from the
    // `[data-lenis-prevent]` rule in global.css.
    // In-page links ride a fixed-length tween, not the wheel's lerp. A lerp covers a
    // share of the remaining distance per frame, so how long a jump takes grows with
    // how far it goes: a contents link to a heading 4000px down was still 60px short
    // of its landing line half a second after the click. 0.45s ends every jump inside
    // that half second, whatever the distance.
    // The wheel lerp is 0.2, twice Lenis's default: each tick settles in about a
    // quarter of a second, a light ease rather than a long glide.
    const lenis = new Lenis({ lerp: 0.2, smoothWheel: true, anchors: { duration: 0.45 }, allowNestedScroll: true })
    setLenis(lenis)

    // Lenis measures the page once and re-measures on a ResizeObserver that waits
    // 250ms. A lazy page mounts just after the loading shell, so a contents link
    // clicked in that window was clamped to the shell's height and stopped short.
    // Measuring again on the way down, before Lenis's own click handler (bubble
    // phase on the same window) reads the limit, makes every in-page jump land.
    const remeasureBeforeAnchor = (event) => {
      if (event.target instanceof Element && event.target.closest('a[href*="#"]')) lenis.resize()
    }
    window.addEventListener('click', remeasureBeforeAnchor, true)

    // A lerped scroll ends when the rounded value equals the rounded target. A
    // target on an exact half pixel (a heading at 4138.5) is approached from
    // one side and never rounds to it, so the scroll never completes and the
    // page stays "scrolling". Every target is a whole pixel instead.
    const fromTo = lenis.animate.fromTo.bind(lenis.animate)
    lenis.animate.fromTo = (from, to, options) => fromTo(from, Math.round(to), options)

    let rafId = 0
    const raf = (time) => {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)

    teardown = () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('click', remeasureBeforeAnchor, true)
      lenis.destroy()
      setLenis(null)
    }
    }

    const start = () => {
      import('lenis').then(({ default: Lenis }) => {
        if (!cancelled) mount(Lenis)
      }).catch(() => {})
    }
    let cancelSchedule
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(start, { timeout: 2000 })
      cancelSchedule = () => window.cancelIdleCallback?.(id)
    } else {
      const id = window.setTimeout(start, 1200)
      cancelSchedule = () => window.clearTimeout(id)
    }

    return () => {
      cancelled = true
      cancelSchedule()
      teardown?.()
    }
  }, [reducedMotion])
}
