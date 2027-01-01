// DOM helpers every converter mode shares. Kept apart from utils/mediaEncode.js,
// which is DOM-free on purpose so its numbers can be unit-tested as numbers.
import { useCallback, useEffect, useRef } from 'react'
import useExportGate from '../../hooks/useExportGate'
import { getLenis } from '../../hooks/useSmoothScroll'
import { exportMade } from '../../utils/productEvents'

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not decode image'))
    img.src = src
  })
}

// Reduced motion, mirroring useHomeMotion's source of truth: AppearanceContext
// writes html[data-reduced-motion] and the app treats that toggle as
// authoritative (a visitor may deliberately opt back into motion), so only fall
// back to the OS query when the attribute is missing.
export function prefersReducedMotion() {
  const attr = document.documentElement.getAttribute('data-reduced-motion')
  if (attr === 'true') return true
  if (attr === 'false') return false
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

// The height of everything pinned to the top of the viewport: the app header,
// and the sticky tool toolbar under it once it has stuck. Scrolling a node to
// its own offsetTop would park it underneath both.
export function stickyTopOffset() {
  const bar = document.querySelector('[data-tool-toolbar]')
  if (bar) return (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight
  const nav = document.querySelector('.pnav')
  return nav ? nav.getBoundingClientRect().height : 0
}

/** Scroll the page so `top` (a document y) sits under the sticky chrome. */
export function scrollDocTo(top) {
  const reduced = prefersReducedMotion()
  // Lenis owns the scroll position whenever smooth scrolling is on; a raw
  // window.scrollTo would desync its virtual position. Reduced motion never
  // instantiates it.
  // Lenis caps a scroll at the page height it last measured, which lags a
  // panel that has just opened, so it measures again first.
  const lenis = getLenis()
  if (lenis) {
    lenis.resize()
    lenis.scrollTo(top, reduced ? { immediate: true } : undefined)
  }
  else window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
}

// Where the run result is revealed. At this width and below the bench is one
// column: the result sits under the frame strip or the source, the settings
// under it, and the run's action bar is pinned to the bottom of the screen —
// so a result can land above or below what the visitor is looking at.
export const REVEAL_QUERY = '(max-width: 960px)'
const REVEAL_GAP = 12

/**
 * Bring a finished run's result into view on a one-column bench. Does nothing
 * when the result is already fully visible between the sticky toolbar and the
 * pinned action bar, or on a two-column bench where it sits beside the panel.
 * Honours reduced motion (an instant jump instead of a smooth scroll).
 */
export function revealResult(node) {
  if (!node || !node.isConnected) return
  if (!window.matchMedia?.(REVEAL_QUERY).matches) return
  const top = stickyTopOffset()
  const actionbar = node.closest('.fc-bench')?.querySelector('.fc-actionbar')
  // On a phone the action bar rests on top of the fixed tab bar, so both cover
  // the foot of the screen. The tab bar is display:none from 768px up.
  const tabbar = document.querySelector('.pnav-tabs')
  const tabbarH = tabbar && getComputedStyle(tabbar).display !== 'none' ? tabbar.getBoundingClientRect().height : 0
  // The Video tab's pinned tool strip, on a phone, covers more of it.
  const rail = node.closest('.fc-bench')?.querySelector('.fc-rail--bar')
  const bottom = window.innerHeight - tabbarH - (actionbar ? actionbar.getBoundingClientRect().height : 0)
    - (rail ? rail.getBoundingClientRect().height : 0)
  const r = node.getBoundingClientRect()
  if (r.top >= top && r.bottom <= bottom) return
  scrollDocTo(Math.max(0, r.top + window.scrollY - top - REVEAL_GAP))
}

/**
 * On a phone, bring a clip that has just loaded to just under the toolbar, so
 * the picture shows whole above the pinned tool strip and Convert bar. `node`
 * is the source panel. Focus is left where it is.
 */
export function revealClip(node) {
  const stage = node?.querySelector('.fc-vstage')
  if (!stage) return
  const height = (el) => (el ? el.getBoundingClientRect().height : 0)
  const bench = node.closest('.fc-bench')
  const top = stickyTopOffset()
  const free = window.innerHeight - top - height(document.querySelector('.pnav-tabs'))
    - height(bench?.querySelector('.fc-actionbar')) - height(bench?.querySelector('.fc-rail--bar'))
  // The panel itself has no box on a phone, so its first part marks the top.
  const r = node.firstElementChild.getBoundingClientRect()
  const s = stage.getBoundingClientRect()
  // Room to spare leaves a small gap above. Too little, and the switch over the
  // picture goes under the toolbar first, so the picture itself still shows whole.
  const spare = free - (s.bottom - r.top)
  const shift = spare >= 0 ? -Math.min(8, spare) : Math.min(-spare, s.top - r.top)
  scrollDocTo(Math.max(0, r.top + window.scrollY - top + shift))
}

// Anything that says the person has moved on by themselves.
const OWN_MOVES = ['wheel', 'touchstart', 'pointerdown', 'keydown']

/**
 * One reveal per picked clip, on a phone. `arm()` when a file is picked; once
 * `size` (the clip's own, known when it has loaded) arrives, the source panel
 * found from `mediaRefs` is brought into view. A scroll, touch, click or key in
 * between calls it off, and so does leaving.
 */
export function useClipReveal(size, mediaRefs) {
  const off = useRef(null)
  const arm = useCallback(() => {
    off.current?.()
    if (!window.matchMedia?.('(max-width: 767px)').matches) return
    const stop = () => {
      OWN_MOVES.forEach(type => window.removeEventListener(type, stop, true))
      off.current = null
    }
    OWN_MOVES.forEach(type => window.addEventListener(type, stop, { capture: true, passive: true }))
    off.current = stop
  }, [])
  useEffect(() => () => off.current?.(), [])
  useEffect(() => {
    if (!size || !off.current) return undefined
    // Two frames: the stage takes the clip's ratio, then the pinned bars are measured.
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        if (!off.current) return
        off.current()
        revealClip(mediaRefs.map(m => m.current).find(Boolean)?.closest('.fc-source'))
      })
    })
    return () => cancelAnimationFrame(raf)
    // The refs are stable; only a new size is news.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size])
  return arm
}

// THE RAW DOWNLOAD. The account gate is NOT here, and that is deliberate:
// calling this directly skips the gate, so do not — go through
// useGatedDownload below, which every mode that hands over a file uses.
function triggerDownload(blobOrUrl, filename) {
  const url = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  if (typeof blobOrUrl !== 'string') URL.revokeObjectURL(url)
  exportMade(filename)
}

/**
 * A file needs a free account; converting and previewing never do.
 *
 * RETURNS WHETHER THE FILE ACTUALLY LEFT. It used to return undefined, and
 * every caller ignored it: `gatedDownload(...)` then `toast('Downloaded ZIP
 * with N images')` on the next line, unawaited. For a visitor with no account
 * the gate opens a signup dialog and the download never happens — so the
 * success toast rendered BEHIND the dialog, telling them a file they did not
 * get had arrived. A dismissed gate is not a failure and says nothing; it is
 * the visitor's own answer, and the dialog already explained itself.
 * tests/user-sim/98-converter-honest-toasts.spec.js holds this.
 */
export function useGatedDownload() {
  const requireExportAccount = useExportGate()
  return useCallback(async (blobOrUrl, filename, reason) => {
    if (!(await requireExportAccount(reason))) return false
    triggerDownload(blobOrUrl, filename)
    return true
  }, [requireExportAccount])
}

/**
 * Keep the global toast clear of the pinned action bar. The bar comes and goes
 * as tabs change and files arrive, and its height changes with its notes, so
 * it is found again on every change under `rootRef` and measured while it
 * lives: its height goes to --fc-bar-live on <html>, which the page sheet
 * adds to the toast's offset on a phone. --fc-bar-rest is the same without a
 * running job's progress, for what must not change size while one runs.
 */
export function useActionBarLift(rootRef) {
  useEffect(() => {
    const root = rootRef.current
    const html = document.documentElement
    if (!root) return undefined
    let bar = null
    let sizer = null
    const publish = () => {
      const h = `${Math.round(bar ? bar.getBoundingClientRect().height : 0)}px`
      html.style.setProperty('--fc-bar-live', h)
      if (!bar?.querySelector('.fc-job')) html.style.setProperty('--fc-bar-rest', h)
    }
    const find = () => {
      const next = [...root.querySelectorAll('.fc-actionbar')].find(el => !el.closest('[hidden]')) || null
      if (next === bar) return
      sizer?.disconnect()
      bar = next
      html.classList.toggle('fc-has-bar', !!bar)
      if (bar && typeof ResizeObserver !== 'undefined') {
        sizer = new ResizeObserver(publish)
        sizer.observe(bar)
      }
      publish()
    }
    find()
    const watcher = new MutationObserver(find)
    watcher.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] })
    return () => {
      watcher.disconnect()
      sizer?.disconnect()
      html.classList.remove('fc-has-bar')
      html.style.removeProperty('--fc-bar-live')
      html.style.removeProperty('--fc-bar-rest')
    }
  }, [rootRef])
}
