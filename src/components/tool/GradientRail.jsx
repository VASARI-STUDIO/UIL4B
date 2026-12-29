import { useState } from 'react'
import ToolIcon from './ToolIcon'
import { Kept } from './GradientStage'
import { inkOn } from '../../utils/gradientStage'

/**
 * The colour bar under the picture: always straight and the same length, so it is the place for exact
 * positions and for ends. A mesh with a point per stop shows its points instead.
 * `remove` is the phone's Remove button, at the end of the bar.
 */
export default function GradientRail({
  barRef, handleRef, type, background, stops, points, active, picked, multi, locked, full, dragIdx, nameOf,
  onRailDown, onHandleDown, onSelect, onPress, onStopKey, onTints, onEscape, remove,
}) {
  const [ghost, setGhost] = useState(null)
  const escape = (e) => { if (e.key === 'Escape') onEscape(e) }

  if (type === 'Mesh' && stops.length <= points.length) {
    const order = stops.map((_, i) => i).sort((a, b) => stops[a].position - stops[b].position || a - b)
    return (
      <div className="grd-rail-wrap">
        <div className="grd-points" role="group" aria-label="Points" onKeyDown={escape}>
          {order.map((i, k) => {
            const on = multi ? picked.includes(i) : active === i
            const colour = stops[i].color
            return (
              <button key={i} type="button" className={on ? 'is-on' : ''} style={{ '--c': colour, '--k': inkOn(colour) }} aria-label={`Point ${k + 1}, ${colour.toUpperCase()}`} aria-pressed={on} onClick={(e) => onPress(i, e)} onContextMenu={(e) => onTints(e, i)}>
                <span>{k + 1}</span>
              </button>
            )
          })}
        </div>
        {remove}
      </div>
    )
  }

  const hover = (e) => {
    if (e.pointerType === 'touch' || dragIdx != null || locked || full || e.target.closest('.grd-handle')) { setGhost(null); return }
    const r = barRef.current.getBoundingClientRect()
    setGhost(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)))
  }

  return (
    <div className={`grd-rail-wrap${stops.length > 8 ? ' is-many' : ''}`}>
      <div
        className="grd-rail"
        ref={barRef}
        onPointerDown={onRailDown}
        onPointerMove={hover}
        onPointerLeave={() => setGhost(null)}
        onKeyDown={escape}
        title={locked ? undefined : 'Best for exact places. Press to add a stop.'}
        role="group"
        aria-label="Gradient stop rail. Press empty space to add a stop and drag to place it."
      >
        <span className="grd-rail-track" style={{ background }} />
        {!locked && stops.map((s, i) => (
          <button
            key={i}
            type="button"
            role="slider"
            ref={(el) => handleRef(i, el)}
            className={`grd-handle${active === i && !multi ? ' is-active' : ''}${multi && picked.includes(i) ? ' is-sel' : ''}${dragIdx === i ? ' is-dragging' : ''}`}
            style={{ left: `${s.position}%`, '--grd-stop': s.color }}
            aria-label={`${nameOf(i)}, ${s.color.toUpperCase()}${multi && picked.includes(i) ? ', selected' : ''}${s.lockColour ? ', colour kept' : ''}${s.lockPosition ? ', position kept' : ''}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(s.position)}
            aria-valuetext={`${Math.round(s.position)}%`}
            onPointerDown={(e) => onHandleDown(e, i)}
            onContextMenu={(e) => onTints(e, i)}
            onFocus={() => onSelect(i)}
            onKeyDown={(e) => onStopKey(i, e, 'rail')}
          >
            <span className="grd-handle-dot" aria-hidden="true" />
            <Kept stop={s} />
          </button>
        ))}
        {ghost != null && <span className="grd-ghost" aria-hidden="true" style={{ left: `${ghost}%` }}><ToolIcon name="plus" size={12} /></span>}
      </div>
      {remove}
    </div>
  )
}
