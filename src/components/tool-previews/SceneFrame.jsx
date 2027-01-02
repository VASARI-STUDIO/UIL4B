/* eslint-disable react-refresh/only-export-components -- Contract maths also used by node tests. */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import ToolIcon from '../tool/ToolIcon'
import '../../styles/tool-previews/shared.css'

export function validateViewport(viewport) {
  if (!viewport || !Number.isFinite(viewport.width) || viewport.width <= 0 ||
      !Number.isFinite(viewport.height) || viewport.height <= 0) {
    throw new TypeError('A scene viewport needs finite positive width and height.')
  }
  return { width: viewport.width, height: viewport.height }
}

export function fitViewport(viewport, available) {
  const { width, height } = validateViewport(viewport)
  if (!Number.isFinite(available.width) || !Number.isFinite(available.height) ||
      available.width <= 0 || available.height <= 0) return 0
  return Math.min(available.width / width, available.height / height)
}

/**
 * The scale a scene is drawn at. `contain` (the default) fits the whole viewport and letterboxes.
 * `width` fits the width and never goes above 100%; a scene that is not `fill` is also kept
 * inside the stage height, so a fixed-size scene (a social card) is never cut off.
 */
export function sceneScale(fit, viewport, available, fill = false) {
  if (fit !== 'width') return fitViewport(viewport, available)
  const { width, height } = validateViewport(viewport)
  if (!Number.isFinite(available.width) || available.width <= 0) return 0
  const byWidth = available.width / width
  const byHeight = !fill && available.height > 0 ? available.height / height : Infinity
  return Math.min(1, byWidth, byHeight)
}

/**
 * Optional props for a host that supplies its own chrome (PreviewStage):
 * `fit="width"` and `fill` (the scene's logical height grows to fill the stage), `bare` (no
 * toolbar or caption: the host prints the scale), and `scroll` (the scene keeps its own height, and the stage scrolls when it is taller), and
 * `moreBand` (the "More below" cue always gets its own band under the stage, as on a phone, never over the scene), and
 * `onScale(scale, size)`. A new `resetKey` (the scene's id) sends the stage back to the top.
 */
export default function SceneFrame({
  viewport, children, label = 'Scene preview', caption, loading, error, attribution, overlay,
  fit = 'contain', fill = false, bare = false, scroll: scrollProp = false, moreBand = false, onScale, resetKey,
}) {
  const { width, height } = validateViewport(viewport)
  // A host-chrome stage fitted to width always scrolls rather than cutting a tall scene off.
  const scroll = scrollProp || (bare && fit === 'width')
  const stage = useRef(null)
  const captionId = useId()
  const [available, setAvailable] = useState({ width: 0, height: 0 })
  const [inspect, setInspect] = useState(false)
  const viewportEl = useRef(null)
  const [contentHeight, setContentHeight] = useState(0)
  useLayoutEffect(() => {
    const element = stage.current
    const measure = () => setAvailable({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const element = viewportEl.current
    if (!scroll || !element) return undefined
    const measure = () => setContentHeight(element.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [scroll])
  // Another scene opens at its top, before paint. Anything else (theme, width, colours) keeps the place.
  useLayoutEffect(() => { if (stage.current) stage.current.scrollTop = 0 }, [resetKey])
  // The "More below" cue: shown while the stage scrolls and is not within 8px of its bottom.
  const [moreBelow, setMoreBelow] = useState(false)
  const [scrolls, setScrolls] = useState(false)
  useEffect(() => {
    const element = stage.current
    if (!scroll || !element) return undefined
    const check = () => {
      const scrolls = /auto|scroll/.test(getComputedStyle(element).overflowY)
      const left = element.scrollHeight - element.clientHeight - element.scrollTop
      setScrolls(scrolls && element.scrollHeight - element.clientHeight > 1)
      setMoreBelow(scrolls && element.scrollHeight - element.clientHeight > 8 && left > 8)
    }
    check()
    element.addEventListener('scroll', check, { passive: true })
    const observer = new ResizeObserver(check)
    observer.observe(element)
    // The box round it too: that is what scrolls, and after a phone is turned it shrinks last.
    if (viewportEl.current) { observer.observe(viewportEl.current); observer.observe(viewportEl.current.parentElement) }
    return () => { element.removeEventListener('scroll', check); observer.disconnect() }
  }, [scroll, children, available.height, contentHeight])
  // On a phone the cue gets its own band under the stage instead of floating over the content.
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)')
    const sync = () => setPhone(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  const band = (phone || moreBand) && scroll && scrolls
  const scrollDown = () => {
    const element = stage.current
    if (!element) return
    const reduced = document.documentElement.dataset.reducedMotion === 'true' ||
      (document.documentElement.dataset.reducedMotion !== 'false' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    element.scrollBy({ top: element.clientHeight * 0.8, behavior: reduced ? 'auto' : 'smooth' })
  }
  const scale = inspect ? 1 : sceneScale(fit, { width, height }, available, fill)
  const filled = fit === 'width' && fill && !inspect && scale > 0
    ? Math.max(height, Math.ceil(available.height / scale)) : height
  const logicalHeight = scroll ? Math.max(filled, contentHeight) : filled
  useEffect(() => { if (onScale) onScale(scale, { width, height: logicalHeight }) }, [onScale, scale, width, logicalHeight])
  return (
    <figure className={bare ? 'tp-frame tp-frame--bare' : 'tp-frame'} aria-label={label} aria-describedby={bare ? undefined : captionId}>
      {!bare && <div className="tp-frame-toolbar">
        <span className="tp-size">{width} x {height} CSS px · {Math.round(scale * 10000) / 100}%</span>
        <button type="button" className="tl-btn tp-button" aria-pressed={inspect}
          onClick={() => setInspect((value) => !value)}>
          {inspect ? 'Fit preview' : 'Inspect at logical size'}
        </button>
      </div>}
      {/* A scroll container with no focusable content is a tab stop of its own in Chromium. An explicit
          -1 keeps a stage that fits out of the tab order; one that scrolls is a named stop. */}
      <div ref={stage} className="tp-stage" data-inspect={inspect} data-scrolls={scroll}
        {...(scroll && scrolls ? { tabIndex: 0, role: "region", "aria-label": `${label}, scrolls` } : scroll ? { tabIndex: -1 } : {})} aria-busy={Boolean(loading)}>
        <div className="tp-fitted" style={{ width: width * scale, height: logicalHeight * scale }}>
          <div ref={viewportEl} className="tp-viewport" role="group" aria-label={label}
            hidden={Boolean(loading || error)}
            data-logical-width={width} data-logical-height={logicalHeight} data-fit-scale={scale}
            style={{ width, height: scroll ? undefined : logicalHeight, minHeight: scroll ? filled : undefined, transform: `scale(${scale})` }}>
            {children}
          </div>
        </div>
        {overlay && <div className="tp-overlay">{overlay}</div>}
        {scroll && scrolls && (
          <div className="tp-more-anchor" aria-hidden="true">
            <i className="tp-ring" style={{ height: available.height }} />
          </div>
        )}
        {scroll && moreBelow && !band && (
          <div className="tp-more-anchor">
            <button type="button" className="tp-more" onClick={scrollDown} aria-label="More below, scroll the preview down">
              <span aria-hidden="true">More below</span><ToolIcon name="caret-down" size={16} />
            </button>
          </div>
        )}
      </div>
      {band && (
        <div className="tp-more-band">
          {moreBelow && (
            <button type="button" className="tp-more" onClick={scrollDown} aria-label="More below, scroll the preview down">
              <span aria-hidden="true">More below</span><ToolIcon name="caret-down" size={16} />
            </button>
          )}
        </div>
      )}
      {loading && <div role="status">{loading === true ? 'Loading preview...' : loading}</div>}
      {error && <div role="alert">{error}</div>}
      {!bare && (
        <figcaption id={captionId} className="tp-caption">
          <span>Sample{caption ? ': ' : ''}{caption}</span>
          {attribution && <span className="tp-attribution">{attribution}</span>}
        </figcaption>
      )}
    </figure>
  )
}
