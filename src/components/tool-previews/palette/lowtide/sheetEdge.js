// The sheet's 1 px edge, kept 1 px on screen. The stage scales a scene with a transform (31% for the
// A2 poster in a 1440 dialog), so a logical 1 px line would draw at a third of a pixel and vanish. The stage
// writes the scale it used on the viewport as `data-fit-scale`; this sets `--hair` on the sheet to 1 / scale.
import { useLayoutEffect } from 'react'

/** The logical width of a line that draws 1 px wide at `scale`. 1 when the scale is unknown or not below 1. */
export function hairline(scale) {
  const s = Number(scale)
  return `${Number.isFinite(s) && s > 0 && s < 1 ? +(1 / s).toFixed(3) : 1}px`
}

/** @param {{current: HTMLElement|null}} ref the sheet's root element */
export function useSheetEdge(ref) {
  useLayoutEffect(() => {
    const el = ref.current
    const host = el?.closest('.tp-viewport')
    if (!el || !host) return undefined
    const sync = () => el.style.setProperty('--hair', hairline(host.dataset.fitScale))
    sync()
    const watch = new MutationObserver(sync)
    watch.observe(host, { attributes: true, attributeFilter: ['data-fit-scale'] })
    return () => watch.disconnect()
  }, [ref])
}

/** Fetches a scene's font files when its chunk loads, so the first paint uses them, not the fallback. */
export function preloadFonts(hrefs) {
  if (typeof document === 'undefined') return
  for (const href of hrefs) {
    if (document.head.querySelector(`link[rel="preload"][href="${href}"]`)) continue
    const link = document.createElement('link')
    link.rel = 'preload'
    link.as = 'font'
    link.type = 'font/woff2'
    link.crossOrigin = 'anonymous'
    link.href = href
    document.head.appendChild(link)
  }
}
