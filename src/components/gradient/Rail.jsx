import { useRef, useState } from 'react'
import { gradientImage } from '../../utils/gradientExport.js'

// The stop rail under the scene: a bar painted with the gradient left to right
// and a handle per stop. Press the bar to add a stop, drag a handle to move it,
// drag it 24px below the bar to remove it. Handles sit at `p` percent of the
// bar's width through container units, so no measuring is needed.

let dragCount = 0
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const DROP_OFF = 24

export function Rail({ state, caps, actions, travel }) {
  const drag = useRef(null)
  const [live, setLive] = useState(null) // { id, p, off } while a handle moves
  const sorted = [...state.stops].sort((a, b) => a.p - b.p)
  const bar = gradientImage({ ...state, type: 'linear', angle: 90 }, true)
  const min = caps.stops.min
  const max = caps.stops.max

  const percentAt = (rect, e) => Math.round(clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100))

  const onDown = (e) => {
    if (e.button > 0) return
    const rail = e.currentTarget
    const handle = e.target.closest('[data-stop]')
    const rect = rail.getBoundingClientRect()
    e.preventDefault()
    let id
    if (handle) {
      id = handle.dataset.stop
      actions.selectItem(id)
    } else {
      if (state.stops.length >= max) { actions.limit?.('add'); return }
      const key = `drag:${++dragCount}`
      id = actions.addStop(percentAt(rect, e), key)
      drag.current = { id, rect, pid: e.pointerId, key, off: false }
      try { rail.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
      setLive({ id, p: percentAt(rect, e), off: false })
      // The new stop takes focus once drawn, so the arrow keys nudge it straight away.
      requestAnimationFrame(() => rail.querySelector(`[data-stop="${id}"]`)?.focus({ preventScroll: true }))
      return
    }
    drag.current = { id, rect, pid: e.pointerId, key: `drag:${++dragCount}`, off: false }
    try { rail.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
    const at = state.stops.find((s) => s.id === id)
    setLive({ id, p: at ? at.p : 0, off: false })
  }
  const onMove = (e) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pid) return
    const p = percentAt(d.rect, e)
    const off = e.clientY - d.rect.bottom > DROP_OFF && state.stops.length > min
    d.off = off
    actions.moveStop(d.id, p, d.key)
    setLive({ id: d.id, p, off })
  }
  const onUp = (e, cancelled) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pid) return
    drag.current = null
    setLive(null)
    if (d.off && !cancelled) { actions.removeStop(d.id); return }
    // The stop that was pressed or added keeps focus, so the arrow keys nudge it next.
    e.currentTarget?.querySelector?.(`[data-stop="${d.id}"]`)?.focus({ preventScroll: true })
  }

  const onKey = (e, s) => {
    const step = e.shiftKey ? 10 : 1
    let p = s.p
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') p += step
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') p -= step
    else if (e.key === 'Home') p = 0
    else if (e.key === 'End') p = 100
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); actions.removeStop(s.id); return }
    else return
    e.preventDefault()
    actions.moveStop(s.id, p, `k:${s.id}`)
  }

  return <div
    className={`gu-rail${travel ? ' gu-travel' : ''}`}
    role="listbox"
    aria-label="Colour stops. Press the bar to add one."
    style={{ backgroundImage: bar, containerType: 'inline-size' }}
    onPointerDown={onDown}
    onPointerMove={onMove}
    onPointerUp={(e) => onUp(e)}
    onPointerCancel={(e) => onUp(e, true)}
  >
    {state.stops.map((s) => {
      const showing = live && live.id === s.id
      return <div
        key={s.id}
        data-stop={s.id}
        className={`gu-h${showing && live.off ? ' gu-is-off' : ''}`}
        role="option"
        tabIndex={0}
        aria-selected={s.id === state.sel}
        aria-label={`Stop ${sorted.indexOf(s) + 1} of ${sorted.length}, ${s.c}, ${s.p} percent`}
        style={{ '--c': s.c, transform: `translateX(${s.p}cqw)` }}
        onFocus={() => actions.selectItem(s.id)}
        onKeyDown={(e) => onKey(e, s)}
      >
        {showing && <span className="gu-tip" aria-hidden="true">{s.p}%</span>}
      </div>
    })}
  </div>
}
