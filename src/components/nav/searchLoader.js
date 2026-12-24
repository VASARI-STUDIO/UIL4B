import { useEffect } from 'react'
import { quietLoad } from '../../utils/quietLoad'
import { warmMenuArt } from './menuModel'

// What the build calls the window's own files.
const FILES = 'CommandPalette'

let palette = null
export const loadSearch = () => import('../CommandPalette').then((m) => { palette = m.default; return palette })

/** The window's component, once it has arrived. */
export const loadedSearch = () => palette

/** The press itself: a miss is shown in the window, so the page behind it is not reloaded. */
export function openSearch() {
  const load = loadSearch()
  quietLoad(FILES, () => load)
  return load
}

/** Fetches the window ahead of the press. A miss is silent: the press itself tries again. */
export function warmSearch() {
  if (palette || navigator.onLine === false) return
  quietLoad(FILES, loadSearch)
}

/** Warms the window and the menus' pictures once the page is loaded and idle. */
export function useWarmSearch() {
  useEffect(() => {
    let idle
    const warm = () => { warmSearch(); warmMenuArt() }
    const start = () => {
      idle = window.requestIdleCallback ? window.requestIdleCallback(warm, { timeout: 4000 }) : setTimeout(warm, 2000)
    }
    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
    return () => {
      window.removeEventListener('load', start)
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle)
      else clearTimeout(idle)
    }
  }, [])
}
