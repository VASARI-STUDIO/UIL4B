// The sheet's frame on the stage: a 1 px edge kept 1 px on screen, and a 16 px gutter all round. The stage scales a
// scene with a transform (31% for the A2 poster in a 1440 dialog) and fits it flush to the stage's tight side, so a
// logical 1 px line would draw at a third of a pixel and the soft shadow would be clipped. The stage writes the scale it
// used on the viewport as `data-fit-scale`; this works out how much further the sheet must shrink to leave the
// gutter (`--sheet-k`, 1 when the stage already has room) and sets `--hair` to 1 / (both scales) on the sheet.
import { useContext, useLayoutEffect } from 'react'
import { SceneShrinkContext } from '../../sceneShrink.js'

export const GUTTER = 16

/** The logical width of a line that draws 1 px wide at `scale`. 1 when the scale is unknown or not below 1. */
export function hairline(scale) {
  const s = Number(scale)
  return `${Number.isFinite(s) && s > 0 && s < 1 ? +(1 / s).toFixed(3) : 1}px`
}

/** How far a sheet drawn `w` by `h` screen px must shrink to sit `gutter` px inside a `stageW` by `stageH` stage; 1 when it already does. */
export function gutterShrink(w, h, stageW, stageH, gutter = GUTTER) {
  if (!(w > 0) || !(h > 0) || !(stageW > 0) || !(stageH > 0)) return 1
  const k = Math.min(1, (stageW - 2 * gutter) / w, (stageH - 2 * gutter) / h)
  return k > 0 ? +k.toFixed(4) : 1
}

/** @param {{current: HTMLElement|null}} ref the sheet's root element */
export function useSheetEdge(ref) {
  const report = useContext(SceneShrinkContext)
  useLayoutEffect(() => {
    const el = ref.current
    const host = el?.closest('.tp-viewport')
    const stage = host?.closest('.tp-stage')
    if (!el || !host || !stage) return undefined
    const sync = () => {
      const s = Number(host.dataset.fitScale) || 1
      const k = gutterShrink(host.offsetWidth * s, host.offsetHeight * s, stage.clientWidth, stage.clientHeight)
      el.style.setProperty('--sheet-k', k)
      el.style.setProperty('--hair', hairline(s * k))
      report?.(k)
    }
    sync()
    const watch = new MutationObserver(sync)
    watch.observe(host, { attributes: true, attributeFilter: ['data-fit-scale'] })
    const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sync)
    size?.observe(stage)
    return () => { watch.disconnect(); size?.disconnect(); report?.(1) }
  }, [ref, report])
}

/** Hides `el` until `fonts` (CSS font shorthands) are ready, so it is never drawn in the fallback face.
 *  A failed or slow font shows the sheet anyway. Returns the cleanup. */
export function holdForFonts(el, fonts, fontSet, ms = 3000) {
  if (!el || !fontSet?.load) return () => {}
  // With reduced motion every element has a very short transition, which would
  // draw the sheet for one frame after the hide. global.css stops it.
  el.setAttribute?.('data-font-hold', '')
  el.style.visibility = 'hidden'
  let timer = null
  const show = () => {
    clearTimeout(timer)
    el.style.visibility = ''
    el.removeAttribute?.('data-font-hold')
  }
  timer = setTimeout(show, ms)
  Promise.all(fonts.map((f) => fontSet.load(f))).then(show, show)
  return show
}

/** Fetches a scene's font files when the scene is first drawn, not when its chunk loads with the page. */
export function useSheetFonts(ref, hrefs, fonts) {
  useLayoutEffect(() => {
    preloadFonts(hrefs)
    return holdForFonts(ref.current, fonts, document.fonts)
  }, [ref, hrefs, fonts])
}

function preloadFonts(hrefs) {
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
