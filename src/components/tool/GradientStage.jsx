import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import ToolIcon from './ToolIcon'
import { isTextEntry } from '../../utils/gradientHistory'
import {
  bearing, centreFromPointer, inkOn, layoutStage, meshPointFromPointer, meshSpreadFromPointer,
  percentFromPointer, pressOnLine, stageGeometry, turnedAngle,
} from '../../utils/gradientStage'
import '../../styles/pages/gradient-stage.css'

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const stepOf = (e) => {
  const by = ARROWS[e.key]
  if (!by || e.altKey || e.ctrlKey || e.metaKey) return null
  const n = e.shiftKey ? 10 : 1
  // Right and up count up; left and down count down.
  return { x: by[0] * n, y: by[1] * n, value: (by[0] - by[1]) * n }
}
export function Kept({ stop }) {
  if (!stop.lockColour && !stop.lockPosition) return null
  return <span className="grd-disc-lock" aria-hidden="true"><ToolIcon name="lock-simple" size={11} /></span>
}

const TurnIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4.3 11a8.3 8.3 0 0 1 15.4 0" />
    <path fill="currentColor" strokeWidth="1" d="M1.2 9.2 8.3 11.7 2.6 16.7zM22.8 9.2 15.7 11.7l5.7 5z" />
  </svg>
)
// useLargeText sets this once the phone draws text well above its size.
const readLarge = () => document.documentElement.hasAttribute('data-large-text')
const watchLarge = (changed) => {
  const watch = new MutationObserver(changed)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-large-text'] })
  return () => watch.disconnect()
}

const SpreadIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4" />
  </svg>
)

const Line = ({ d, guide }) => (
  <>
    <path className="grd-ln-ink" d={d} strokeDasharray={guide ? '2 7' : undefined} strokeLinecap={guide ? 'round' : undefined} />
    <path className="grd-ln" d={d} strokeDasharray={guide ? '2 7' : undefined} strokeLinecap={guide ? 'round' : undefined} />
  </>
)

// How long a finger rests on the line before it holds a new stop.
const HOLD_MS = 280

/**
 * The picture you edit on. The paint comes in as children; everything here is the handles over it.
 * `bare` shows the gradient alone; `locked` leaves the picture unedited. `quiet` leaves out the chosen
 * point's ring and tag until a point is pointed at, pressed or focused (`onWake`).
 */
export default function GradientStage({
  ref, children, previewAs, type, angle, centre, stops, points, active, picked, multi, selecting = false, quiet, onWake, bare, locked, phone, tablet, handlesHidden, onHandlesHidden,
  railDrag, nameOf, onStopDown, onStopKey, onRelease, onSelect, onAdd, onStop, onCentre, onAngle, onPoint, onSpread, renderTag,
}) {
  const large = useSyncExternalStore(watchLarge, readLarge, () => false)
  const own = useRef(null)
  const [size, setSize] = useState(null)
  const [drag, setDrag] = useState(null)
  const [ghost, setGhost] = useState(null)
  const [ownHidden, setOwnHidden] = useState(false)
  // The page passes these so More can hide the handles too.
  const hidden = handlesHidden ?? ownHidden
  const setHidden = onHandlesHidden ?? setOwnHidden
  const [heldRing, setHeldRing] = useState(null)
  const endRef = useRef(null)

  const setRefs = (el) => {
    own.current = el
    if (ref) ref.current = el
  }
  useLayoutEffect(() => {
    const el = own.current
    const read = () => setSize((s) => (s && s.width === el.clientWidth && s.height === el.clientHeight ? s : { width: el.clientWidth, height: el.clientHeight }))
    read()
    if (typeof ResizeObserver !== 'function') return undefined
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => () => endRef.current?.(), [])
  // Choosing a stop brings the handles back.
  useEffect(() => { setHidden(false) }, [active])
  useEffect(() => {
    const key = (e) => {
      if (e.key?.toLowerCase() !== 'h' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
      if (isTextEntry(e.target) || e.target?.closest?.('[role="dialog"], [role="menu"], select, [role="listbox"]')) return
      setHidden((v) => !v)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  const mesh = type === 'Mesh'
  // Mesh points run in position order, whatever order the list is in.
  const order = stops.map((_, i) => i)
  if (mesh) order.sort((a, b) => stops[a].position - stops[b].position || a - b)
  const shown = order.map((i) => stops[i])
  const chosen = Math.max(0, order.indexOf(active))
  const show = size && size.width > 0 && !bare && !locked && !hidden
  const view = show ? layoutStage({
    type, ...size, angle, centre, phone, large, tablet, points, stops: shown, active: chosen, multi: multi || selecting,
    dragging: !!drag || railDrag, fromRail: railDrag, heldRing,
  }) : null
  if (view && quiet) Object.assign(view, { ellipse: null, ring: null, tag: null })
  const rouse = quiet ? onWake : undefined

  const local = (e) => {
    const r = own.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top, width: r.width, height: r.height }
  }
  const geometryNow = () => {
    const r = own.current.getBoundingClientRect()
    return stageGeometry({ type, width: r.width, height: r.height, angle, centre, phone, points })
  }

  // One gesture: nothing changes until the pointer has travelled, so a plain press stays a press.
  const gesture = (e, { move, tap, what: kind, stop }) => {
    const what = () => (typeof kind === 'function' ? kind() : kind)
    if (e.cancelable) e.preventDefault()
    const from = { x: e.clientX, y: e.clientY }
    let moved = false
    const onMove = (ev) => {
      if (!moved && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 3) return
      if (!moved) { moved = true; setDrag(what()); setHidden(false) }
      if (ev.cancelable) ev.preventDefault()
      move?.(ev)
    }
    const end = () => {
      stop?.()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', end)
      endRef.current = null
      setDrag(null)
      setHeldRing(null)
    }
    const up = () => {
      end()
      if (moved) onRelease?.(what())
      else tap?.()
    }
    endRef.current?.()
    endRef.current = end
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', end)
  }

  const dragStopTo = (i, geometry) => (ev, at = i) => {
    const p = local(ev)
    onStop(at, percentFromPointer(geometry, p.x, p.y))
  }
  const dragCentre = (ev) => {
    const p = local(ev)
    onCentre(centreFromPointer(p.x, p.y, p.width, p.height))
  }
  const turn = (e) => {
    const p = local(e)
    const from = bearing(p.x, p.y, p.width, p.height)
    return (ev) => {
      const q = local(ev)
      onAngle(turnedAngle(angle, from, bearing(q.x, q.y, q.width, q.height), ev.shiftKey))
    }
  }

  const discDown = (e, k) => {
    if (e.button > 0) return
    e.stopPropagation()
    rouse?.()
    const i = order[k]
    if (!onStopDown(i, e)) { e.preventDefault(); return }
    e.currentTarget.focus({ preventScroll: true })
    if (mesh) {
      gesture(e, { what: 'point', move: (ev) => { const p = local(ev); onPoint(k, meshPointFromPointer(p.x, p.y, p.width, p.height)) } })
    } else if (type === 'Radial' && stops[i].position < 4) {
      gesture(e, { what: 'centre', move: dragCentre })
    } else {
      gesture(e, { what: 'stop', move: dragStopTo(i, geometryNow()) })
    }
  }
  const handle = (e, what, move) => {
    if (e.button > 0) return
    e.stopPropagation()
    e.currentTarget.focus({ preventScroll: true })
    gesture(e, { what, move })
  }

  const pictureDown = (e) => {
    if (e.button > 0 || bare || e.target.closest('button, .grd-tag')) return
    const tap = e.pointerType === 'touch' ? () => setHidden((v) => !v) : undefined
    if (locked) { if (tap) gesture(e, { tap }); return }
    const p = local(e)
    const pct = view && !multi ? pressOnLine(view.geometry, p.x, p.y, phone) : null
    if (pct != null && !tap) {
      const i = onAdd(pct)
      if (i == null) return
      setGhost(null)
      gesture(e, { what: 'stop', move: dragStopTo(i, geometryNow()) })
      return
    }
    const move = type === 'Linear' ? turn(e) : mesh ? undefined : dragCentre
    const what = type === 'Linear' ? 'turn' : 'centre'
    if (pct != null) {
      // By touch, a tap on the line adds a stop, and a hold adds one to drag. A swipe that only
      // crosses the line is a swipe like any other: it used to leave a stop nobody asked for.
      let added = null
      const add = () => { added = onAdd(pct); setGhost(null) }
      const place = dragStopTo(0, geometryNow())
      const hold = setTimeout(add, HOLD_MS)
      gesture(e, {
        what: () => (added == null ? what : 'stop'),
        move: (ev) => {
          clearTimeout(hold)
          if (added == null) move?.(ev)
          else place(ev, added)
        },
        tap: () => { clearTimeout(hold); if (added == null) add() },
        stop: () => clearTimeout(hold),
      })
      return
    }
    gesture(e, { what, move, tap })
  }

  const hover = (e) => {
    if (e.pointerType === 'touch' || drag || !view || multi || e.target.closest('button')) { setGhost(null); return }
    const p = local(e)
    const pct = pressOnLine(view.geometry, p.x, p.y, phone)
    setGhost(pct == null ? null : view.geometry.at(pct))
  }

  const discKey = (e, k) => {
    const by = stepOf(e)
    if (mesh && by) {
      e.preventDefault()
      onPoint(k, { x: points[k].x + by.x, y: points[k].y + by.y })
      return
    }
    onStopKey(order[k], e, 'disc')
  }
  const angleKey = (e) => {
    const by = stepOf(e)
    if (!by) return
    e.preventDefault()
    onAngle((((angle + by.value) % 360) + 360) % 360)
  }
  const centreKey = (e) => {
    const by = stepOf(e)
    if (!by) return
    e.preventDefault()
    onCentre({ x: centre.x + by.x, y: centre.y + by.y })
  }
  const spreadKey = (e) => {
    const by = stepOf(e)
    if (!by || !points[chosen]) return
    e.preventDefault()
    onSpread(chosen, Math.max(20, Math.min(160, points[chosen].size + by.value)))
  }

  const at = (x, y) => ({ left: `${x}px`, top: `${y}px` })
  const tag = view?.tag
  const bubbleStop = view?.bubble ? shown[chosen] : null

  return (
    <div
      ref={setRefs}
      className={`grd-stage${type === 'Linear' && !locked && !bare ? ' is-turn' : ''}${ghost ? ' is-add' : ''}${drag ? ' is-held' : ''}${phone ? ' is-phone' : ''}${stops.length > 8 && phone ? ' is-many' : ''}`}
      data-ctx={previewAs}
      onPointerDown={pictureDown}
      onPointerMove={hover}
      onPointerLeave={() => setGhost(null)}
    >
      {children}
      {view && (
        <div className="grd-over">
          <svg className="grd-lines" aria-hidden="true">
            {view.lines.map((l, n) => <Line key={n} d={l.d} guide={l.kind === 'guide'} />)}
            {view.ellipse && <ellipse className="grd-ring" {...view.ellipse} />}
            {view.ring?.spoke && <path className="grd-thin-ink" d={view.ring.spoke} />}
            {view.ring?.spoke && <path className="grd-thin" d={view.ring.spoke} />}
            {tag?.join && <path className="grd-thin-ink" d={tag.join} />}
            {tag?.join && <path className="grd-thin" d={tag.join} />}
          </svg>
          {view.discs.map((d) => {
            const i = order[d.i]
            const colour = mesh ? points[d.i].color : stops[i].color
            const on = i === active && !multi
            const sel = multi && picked.includes(i)
            const value = mesh ? Math.round(points[d.i].x) : Math.round(stops[i].position)
            return (
              <button
                key={d.i}
                type="button"
                role="slider"
                data-disc={d.i}
                className={`grd-disc${on ? ' is-on' : ''}${sel ? ' is-sel' : ''}`}
                style={{ ...at(d.x, d.y), '--c': colour, '--k': inkOn(colour) }}
                aria-label={`${mesh ? `Point ${d.i + 1}` : nameOf(i)}, ${colour.toUpperCase()}${sel ? ', selected' : ''}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={value}
                aria-valuetext={mesh ? `${value}% across, ${Math.round(points[d.i].y)}% down` : `${value}%`}
                onPointerDown={(e) => discDown(e, d.i)}
                onPointerEnter={(e) => { if (e.pointerType !== 'touch') rouse?.() }}
                onFocus={() => { rouse?.(); onSelect(i) }}
                onKeyDown={(e) => discKey(e, d.i)}
              >
                {mesh && <span className="grd-disc-no" aria-hidden="true">{d.i + 1}</span>}
                {view.centreOnStop && i === 0 && <span className="grd-disc-cd" aria-hidden="true" />}
                <Kept stop={stops[i]} />
              </button>
            )
          })}
          {view.centre && (
            <button
              type="button"
              className="grd-knob grd-centre-dot"
              style={at(view.centre.x, view.centre.y)}
              aria-label={`Centre, ${centre.x}% across, ${centre.y}% down`}
              onPointerDown={(e) => handle(e, 'centre', dragCentre)}
              onKeyDown={centreKey}
            />
          )}
          {view.knob && (
            <button
              type="button"
              role="slider"
              className="grd-knob grd-turn"
              style={at(view.knob.x, view.knob.y)}
              aria-label="Turn the gradient"
              aria-valuemin={0}
              aria-valuemax={359}
              aria-valuenow={angle}
              aria-valuetext={`${angle} degrees`}
              onPointerDown={(e) => handle(e, 'turn', turn(e))}
              onKeyDown={angleKey}
            ><TurnIcon /></button>
          )}
          {view.ring?.x != null && (
            <button
              type="button"
              role="slider"
              className="grd-knob grd-spread"
              style={at(view.ring.x, view.ring.y)}
              aria-label={`Spread, point ${chosen + 1}`}
              aria-valuemin={20}
              aria-valuemax={160}
              aria-valuenow={points[chosen].size}
              onPointerDown={(e) => {
                setHeldRing(view.ring.step)
                handle(e, 'spread', (ev) => { const p = local(ev); onSpread(chosen, meshSpreadFromPointer(p.x, p.y, p.width, p.height, points[chosen], chosen)) })
              }}
              onKeyDown={spreadKey}
            ><span style={{ rotate: `${view.ring.turn}deg` }}><SpreadIcon /></span></button>
          )}
          {view.labels.map((l) => <span key={l.i} className="grd-pct" aria-hidden="true" style={at(l.x, l.y)}>{l.text}</span>)}
          {ghost && <span className="grd-ghost" aria-hidden="true" style={at(ghost[0], ghost[1])}><ToolIcon name="plus" size={12} /></span>}
          {bubbleStop && (
            <div className="grd-bubble" aria-hidden="true" style={at(view.bubble.x, view.bubble.y)}>
              <i style={{ background: bubbleStop.color }} />
              <span><b>{bubbleStop.color.toUpperCase()}</b>{mesh ? `${points[chosen].x}%, ${points[chosen].y}%` : `${Math.round(bubbleStop.position)}%`}</span>
            </div>
          )}
          {tag && (
            <div className={`grd-tag${tag.step ? ' is-step' : ''}${tag.step && (tag.step.previous == null || tag.step.next == null) ? ' is-end' : ''}`} style={at(tag.x, tag.y)}>
              {tag.step?.previous != null && (
                <button type="button" className="grd-tag-step" aria-label="Stop before" onClick={() => onSelect(order[tag.step.previous])}><ToolIcon name="caret-left" size={16} /></button>
              )}
              {renderTag(order[chosen], (
                <>
                  <b>{stops[order[chosen]].color.toUpperCase()}</b>
                  {!mesh && `${Math.round(stops[order[chosen]].position)}%`}
                  {phone && !tag.step && <ToolIcon name="caret-down" size={12} />}
                </>
              ))}
              {tag.step?.next != null && (
                <button type="button" className="grd-tag-step" aria-label="Stop after" onClick={() => onSelect(order[tag.step.next])}><ToolIcon name="caret-right" size={16} /></button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
