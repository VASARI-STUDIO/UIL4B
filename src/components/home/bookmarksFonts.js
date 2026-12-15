import { useEffect } from 'react'
import { loadHomeFaces } from './homeFaces.js'

// The sample brand's faces (served from our own origin, see homeFaces.js), loaded
// when the section is near rather than up front: Archivo at its widest cut and
// IBM Plex Sans.
const NEAR = '600px'

export function loadBookmarkFonts() {
  loadHomeFaces()
}

/** Loads the faces once `el` is within NEAR of the viewport. */
export function useBookmarkFonts(el) {
  useEffect(() => {
    if (!el) return undefined
    if (typeof IntersectionObserver === 'undefined') {
      loadBookmarkFonts()
      return undefined
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        loadBookmarkFonts()
        observer.disconnect()
      }
    }, { rootMargin: NEAR })
    observer.observe(el)
    return () => observer.disconnect()
  }, [el])
}
