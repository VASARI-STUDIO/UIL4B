import { useRef, useState } from 'react'

// What rides on the scene's host frame: a mesh's colour points and, for the
// radial and conic types, the centre dot. Positions are percentages of the frame.

let dragCount = 0
const round1 = (v) => Math.round(v * 10) / 10
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const OUTSIDE = 12

function percentIn(rect, e) {
  return [
    clamp(round1(((e.clientX - rect.left) / rect.width) * 100), 0, 100),
    clamp(round1(((e.clientY - rect.top) / rect.height) * 100), 0, 100),
  ]
}

const outside = (rect, e) => e.clientX < rect.left - OUTSIDE || e.clientX > rect.right + OUTSIDE
  || e.clientY < rect.top - OUTSIDE || e.clientY > rect.bottom + OUTSIDE

export function StageOverlay({ state, caps, actions, nextColour, travel }) {
  const drag = useRef(null)
  const [offId, setOffId] = useState(null)
  const mesh = state.type === 'mesh'
  const points = mesh ? state.points : []
  const min = caps.points?.min ?? 3
  const max = caps.points?.max ?? 5

  const startDrag = (e, id) => {
    e.preventDefault()
    const frame = e.currentTarget.parentElement
    drag.current = { id, rect: frame.getBoundingClientRect(), pid: e.pointerId, key: `drag:${++dragCount}`, off: false, moved: false }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
    e.currentTarget.focus({ preventScroll: true })
    if (id) actions.selectItem(id)
  }
  const moveDrag = (e, kind) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pid) return
    const [x, y] = percentIn(d.rect, e)
    d.moved = true
    if (kind === 'pt') {
      actions.movePoint(d.id, x, y, d.key)
      const off = outside(d.rect, e) && points.length > min
      if (off !== d.off) { d.off = off; setOffId(off ? d.id : null) }
    } else {
      actions.setCentre(x, y, d.key)
    }
  }
  const endDrag = (e, kind, cancelled) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pid) return
    drag.current = null
    setOffId(null)
    if (kind === 'pt' && d.off && !cancelled) actions.removeStop(d.id)
  }

  const onPointKey = (e, p) => {
    const step = e.shiftKey ? 10 : 1
    const key = `k:${p.id}`
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); actions.removeStop(p.id); return }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); actions.selectItem(p.id); return }
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
    if (!d) return
    e.preventDefault()
    actions.movePoint(p.id, p.x + d[0], p.y + d[1], key)
  }
  const onCentreKey = (e) => {
    const step = e.shiftKey ? 10 : 1
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
    if (!d) return
    e.preventDefault()
    actions.setCentre(state.cx + d[0], state.cy + d[1], 'k:centre')
  }

  const addAt = (e) => {
    if (e.target !== e.currentTarget) return
    if (points.length >= max) { actions.limit?.('add'); return }
    const [x, y] = percentIn(e.currentTarget.getBoundingClientRect(), e)
    actions.addPoint(x, y, nextColour(points))
  }

  return <>
    {mesh && <div
      className={`gu-pts${travel ? ' gu-travel' : ''}`}
      role="listbox"
      aria-label="Mesh points. Press the scene to add one."
      onClick={addAt}
    >
      {points.map((p, i) => <div
        key={p.id}
        className={`gu-pt${offId === p.id ? ' gu-is-off' : ''}`}
        role="option"
        tabIndex={0}
        aria-selected={p.id === state.sel}
        aria-label={`Point ${i + 1} of ${points.length}, ${p.c}`}
        style={{ left: `${p.x}%`, top: `${p.y}%`, '--c': p.c }}
        onPointerDown={(e) => startDrag(e, p.id)}
        onPointerMove={(e) => moveDrag(e, 'pt')}
        onPointerUp={(e) => endDrag(e, 'pt')}
        onPointerCancel={(e) => endDrag(e, 'pt', true)}
        onFocus={() => actions.selectItem(p.id)}
        onKeyDown={(e) => onPointKey(e, p)}
      />)}
    </div>}
    {caps.centre && !mesh && <div
      className="gu-cdot"
      role="slider"
      tabIndex={0}
      aria-label="Centre of the gradient. Drag, or use the arrow keys."
      aria-valuetext={`${state.cx} percent across, ${state.cy} percent down`}
      style={{ left: `${state.cx}%`, top: `${state.cy}%` }}
      onPointerDown={(e) => startDrag(e, null)}
      onPointerMove={(e) => moveDrag(e, 'cd')}
      onPointerUp={(e) => endDrag(e, 'cd')}
      onPointerCancel={(e) => endDrag(e, 'cd', true)}
      onKeyDown={onCentreKey}
    />}
  </>
}
