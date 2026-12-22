import { useEffect } from 'react'
import { getLenis } from './useSmoothScroll'

// On a phone, or any short screen, the on-screen keyboard covers the lower half, so matches that
// appear under a search field are hidden. While the visitor is searching, move the field up to just
// under the header. `active` is true while there is something typed.
const SHORT = '(max-width: 767px), (max-height: 500px)'

export function useLiftSearch(ref, active) {
  useEffect(() => {
    if (!active) return undefined
    const raf = requestAnimationFrame(() => {
      const el = ref.current
      // Only for someone typing: a ?q= in the address must not move the page.
      if (!el || document.activeElement !== el || !window.matchMedia?.(SHORT).matches) return
      // scroll-margin-top resolves --chrome-h (the fixed header) to pixels for us.
      el.style.scrollMarginTop = 'calc(var(--chrome-h, 64px) + 8px)'
      // The browser scrolls a caret out of the page's scroll padding on every keystroke, so a field
      // lifted above that line would be pulled back down by the next letter. Stop at the lower one.
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      const off = el.getBoundingClientRect().top - Math.max(parseFloat(getComputedStyle(el).scrollMarginTop), padding)
      if (Math.abs(off) <= 2) return
      // Through Lenis when it owns the scroll, so its position doesn't go stale.
      const lenis = getLenis()
      if (lenis) { lenis.resize(); lenis.scrollTo(window.scrollY + off, { immediate: true }) } else window.scrollBy({ top: off, behavior: 'instant' })
    })
    return () => cancelAnimationFrame(raf)
  }, [ref, active])
}
