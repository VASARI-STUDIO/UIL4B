// One project cover, drawn at the size of the frame it is given.

import { createElement, useLayoutEffect, useRef, useState } from 'react'
import { loadFont } from '../../utils/googleFonts'
import { coverArt, headingWeight, toElement } from './coverArt'
import './cover.css'

/**
 * `view` is coverView(project) or a sample. `kind` overrides the choice. `fix` ([w, h]) draws at a
 * set size for thumbnails. The frame holds its own shape, so nothing moves when the drawing lands.
 */
export default function Cover({ view, kind, fix, className = '' }) {
  const frame = useRef(null)
  const [size, setSize] = useState(null)
  // Bumped when a face arrives: the lines were measured in the fallback and are set again.
  const [, setFaces] = useState(0)
  const fixed = !!fix

  useLayoutEffect(() => {
    const node = frame.current
    if (fixed || !node) return undefined
    const read = () => {
      const w = node.clientWidth
      const h = node.clientHeight
      setSize((old) => (old && old[0] === w && old[1] === h ? old : [w, h]))
    }
    read()
    if (typeof ResizeObserver === 'undefined') return undefined
    const watch = new ResizeObserver(read)
    watch.observe(node)
    return () => watch.disconnect()
  }, [fixed])

  const heading = view.fonts?.[0]
  const body = view.fonts?.[1]
  useLayoutEffect(() => {
    let live = true
    const use = async (family, weights) => {
      await loadFont(family, weights)
      await Promise.all(weights.map((w) => document.fonts?.load(`${w} 20px "${family}"`)))
      if (live) setFaces((n) => n + 1)
    }
    // A face that never arrives leaves the fallback drawing in place.
    if (heading) use(heading, [headingWeight(heading)]).catch(() => {})
    if (body) use(body, [400, 500]).catch(() => {})
    return () => { live = false }
  }, [heading, body])

  const [W, H] = fix || size || [0, 0]
  return (
    <span ref={frame} className={`cover-art ${className}`.trim()} aria-hidden="true" style={fix ? { width: fix[0], height: fix[1] } : undefined}>
      {W > 0 && H > 0 ? toElement(coverArt(view, W, H, kind), createElement) : null}
    </span>
  )
}
