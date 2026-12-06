/* eslint-disable react-refresh/only-export-components -- Contract maths also used by node tests. */
import React, { useId, useLayoutEffect, useRef, useState } from 'react'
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

export default function SceneFrame({
  viewport, children, label = 'Scene preview', caption, loading, error, attribution, overlay,
}) {
  const { width, height } = validateViewport(viewport)
  const stage = useRef(null)
  const captionId = useId()
  const [available, setAvailable] = useState({ width: 0, height: 0 })
  const [inspect, setInspect] = useState(false)
  useLayoutEffect(() => {
    const element = stage.current
    const measure = () => setAvailable({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const scale = inspect ? 1 : fitViewport({ width, height }, available)
  return (
    <figure className="tp-frame" aria-label={label} aria-describedby={captionId}>
      <div className="tp-frame-toolbar">
        <span className="tp-size">{width} x {height} CSS px · {Math.round(scale * 10000) / 100}%</span>
        <button type="button" className="tl-btn tp-button" aria-pressed={inspect}
          onClick={() => setInspect((value) => !value)}>
          {inspect ? 'Fit preview' : 'Inspect at logical size'}
        </button>
      </div>
      <div ref={stage} className="tp-stage" data-inspect={inspect} aria-busy={Boolean(loading)}>
        <div className="tp-fitted" style={{ width: width * scale, height: height * scale }}>
          <div className="tp-viewport" role="group" aria-label={label}
            hidden={Boolean(loading || error)}
            data-logical-width={width} data-logical-height={height} data-fit-scale={scale}
            style={{ width, height, transform: `scale(${scale})` }}>
            {children}
          </div>
        </div>
        {overlay && <div className="tp-overlay">{overlay}</div>}
      </div>
      {loading && <div role="status">{loading === true ? 'Loading preview...' : loading}</div>}
      {error && <div role="alert">{error}</div>}
      <figcaption id={captionId} className="tp-caption">
        <span>Sample{caption ? ': ' : ''}{caption}</span>
        {attribution && <span className="tp-attribution">{attribution}</span>}
      </figcaption>
    </figure>
  )
}
