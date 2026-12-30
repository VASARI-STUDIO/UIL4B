import { useLayoutEffect, useRef, useState } from 'react'
import ToolIcon from './ToolIcon'

// Least picture left above a sheet, by sheet.
const LEAST = { stops: 138, code: 148, shape: 190, random: 140, pick: 160 }
// Where a tall sheet may end: under one of these, never through it.
const ROWS = '.grd-st, .grd-sech, .grd-sub, .grd-chips, .grd-tn, .grd-tnl, .grd-shape, .grd-tabs, .grd-keeprow, .grd-all, .grd-scale, .grd-gen-row, .grd-shuf-row, .grd-pool'

// Large phone text puts the shape fields on two rows: the sheet may stand taller, and may end between them.
const large = () => document.documentElement.hasAttribute('data-large-text')

function capFor(kind) {
  const h = window.innerHeight
  // A small phone on its side: the bars take 120, and a strip of the picture stays.
  if (h < 480) return Math.max(160, h - 168)
  const least = kind === 'random' && large() ? 68 : h < 500 ? 84 : h < 640 ? ({ pick: 168, stops: 108 }[kind] || 116) : kind === 'shape' && large() ? 116 : LEAST[kind] || 148
  // The picker hides the colour bar, so it may stand that much taller.
  return Math.max(160, h - (kind === 'pick' ? 172 : 160) - least)
}

/** The phone's one sheet. It sits under the picture and bar, which shrink and stay in view. */
export default function GradientSheet({ sheetRef, kind, title, aside, onClose, bodyRef, foot, count = 0, part = '', children, ...rest }) {
  const inner = useRef(null)
  const [height, setHeight] = useState(null)
  // Removing a stop leaves the sheet and its scroll as they were, so the next tap lands on the row under the finger.
  const was = useRef({ count, part, inner: 0 })
  const [held, setHeld] = useState({ part, px: 0 })
  useLayoutEffect(() => {
    const { count: before, part: from, inner: px } = was.current
    if (from !== part || count > before) setHeld({ part, px: 0 })
    else if (count < before) {
      // Straight on the element too: a layout before the next render would already move the scroll.
      if (!inner.current.style.minHeight) inner.current.style.minHeight = `${px}px`
      setHeld((h) => ({ part, px: h.px || px }))
    }
    was.current = { ...was.current, count, part }
  }, [count, part])
  const hold = held.part === part ? held.px : 0
  useLayoutEffect(() => {
    const box = inner.current
    const sheet = sheetRef.current
    if (!box || !sheet) return undefined
    if (hold) {
      const free = () => setHeld({ part, px: 0 })
      window.addEventListener('resize', free)
      return () => window.removeEventListener('resize', free)
    }
    const run = () => {
      was.current.inner = Math.max(box.offsetHeight, box.scrollHeight)
      // With large text on an upright phone, More options takes a row of its own under the title.
      const aside = sheet.querySelector('.grd-sheet-more')
      const more = aside && getComputedStyle(aside).position !== 'absolute' ? aside.offsetHeight : 0
      const head = (title ? 52 : 0) + more + (sheet.querySelector('.grd-sheet-foot')?.offsetHeight || 0)
      const cap = capFor(kind)
      let next = head + box.offsetHeight
      if (next > cap) {
        const top = box.getBoundingClientRect().top
        const rows = [...box.querySelectorAll(large() ? `${ROWS}, .grd-nf, .grd-gen-row button` : ROWS)].map((row) => row.getBoundingClientRect()).filter((r) => r.height)
        const fit = Math.max(0, ...rows.map((r) => r.bottom - top).filter((bottom) => head + bottom <= cap))
        // A little air under the last row, but never the top edge of the next one.
        const after = Math.min(...rows.map((r) => r.top - top).filter((start) => start >= fit - 1), fit + 8)
        // With large text on a short screen the sheet takes all its height: ending on a whole row could leave the heading alone, or one row.
        next = fit && !(large() && (fit < 80 || window.innerHeight < 480)) ? Math.min(cap, head + Math.floor(after)) : cap
      }
      setHeight(next)
    }
    run()
    window.addEventListener('resize', run)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null
    ro?.observe(box)
    return () => { window.removeEventListener('resize', run); ro?.disconnect() }
  }, [kind, title, sheetRef, hold, part])

  return (
    <div ref={sheetRef} className={`grd-sheet grd-sheet--${kind}`} style={height ? { height } : undefined} role="dialog"
      aria-label="Gradient controls" tabIndex={-1} {...rest}>
      {title && <p className="grd-sheet-t">{title}</p>}
      {aside}
      <button type="button" className="grd-sheet-x" aria-label="Close controls" onClick={onClose}><ToolIcon name="x" size={18} /></button>
      <div className="grd-sheet-body" ref={bodyRef}><div ref={inner} className="grd-sheet-in" style={hold ? { minHeight: hold } : undefined}>{children}</div></div>
      {foot && <div className="grd-sheet-foot">{foot}</div>}
    </div>
  )
}

const PER_DEGREE = 6

/** The wide angle scale under the thumb: 1 degree steps, a label every 15. Keys and typing live in the field below. */
export function AngleScale({ value, onChange, locked, onLockedPress }) {
  const drag = useRef(null)
  const ticks = []
  for (let d = Math.ceil((value - 40) / 5) * 5; d <= value + 40; d += 5) ticks.push(d)
  const wrap = (d) => ((d % 360) + 360) % 360
  const end = () => { drag.current = null }
  return (
    <div className="grd-scale" aria-hidden="true"
      onPointerDown={(e) => {
        if (locked) { onLockedPress?.(); return }
        drag.current = { x: e.clientX, from: value }
        e.currentTarget.setPointerCapture?.(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (drag.current) onChange(wrap(drag.current.from - Math.round((e.clientX - drag.current.x) / PER_DEGREE)))
      }}
      onPointerUp={end} onPointerCancel={end}>
      {ticks.map((d) => (
        <span key={d} className={`grd-tick${d % 15 === 0 ? ' is-major' : ''}`} style={{ left: `calc(50% + ${(d - value) * PER_DEGREE}px)` }}>
          {d % 15 === 0 && <b>{wrap(d)}°</b>}
        </span>
      ))}
      <i className="grd-scale-mark" />
    </div>
  )
}
