import { useRef, useState } from 'react'
import { cleanCentre } from '../../utils/gradientCentre'

const clampPct = (n) => Math.min(100, Math.max(0, Math.round(n)))

// The draggable centre point over the canvas. It fills the stage with a layer that
// lets presses through; only the dot takes them. Drag, or focus it and use the
// arrow keys: 1% a press, 10% with Shift.
export function CentreDot({ centre, onChange, label = 'Gradient centre' }) {
  const layer = useRef(null)
  const [dragging, setDragging] = useState(false)
  const c = cleanCentre(centre)

  const fromPointer = (e) => {
    const rect = layer.current?.getBoundingClientRect()
    if (!rect || !rect.width || !rect.height) return
    onChange({ x: clampPct(((e.clientX - rect.left) / rect.width) * 100), y: clampPct(((e.clientY - rect.top) / rect.height) * 100) })
  }
  const down = (e) => {
    if (e.button != null && e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    e.currentTarget.focus({ preventScroll: true })
    setDragging(true)
    fromPointer(e)
  }
  const key = (e) => {
    const step = e.shiftKey ? 10 : 1
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
    if (!by || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    onChange({ x: clampPct(c.x + by[0]), y: clampPct(c.y + by[1]) })
  }
  return (
    <div className="grd-centre-layer" ref={layer}>
      <button
        type="button"
        className={`grd-centre-dot${dragging ? ' is-dragging' : ''}`}
        style={{ left: `${c.x}%`, top: `${c.y}%` }}
        aria-label={`${label}: ${c.x}% across, ${c.y}% down`}
        onPointerDown={down}
        onPointerMove={(e) => { if (dragging) fromPointer(e) }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onLostPointerCapture={() => setDragging(false)}
        onKeyDown={key}
      />
    </div>
  )
}

// One whole-number percentage field. A value in range commits as it is typed; the
// draft shows until the field is left, so clearing it to retype does not snap back.
function PercentField({ axis, value, onCommit, locked, onLockedPress }) {
  const [draft, setDraft] = useState(null)
  return (
    <label className="grd-angle-num grd-centre-num">
      <span className="grd-angle-k">{axis}</span>
      <input
        type="number"
        className="grd-angle-input"
        min={0}
        max={100}
        step={1}
        inputMode="numeric"
        value={draft ?? value}
        aria-label={`Gradient centre ${axis}, percent`}
        readOnly={locked || undefined}
        onClick={locked ? () => onLockedPress?.() : undefined}
        onChange={(e) => {
          if (locked) return
          setDraft(e.target.value)
          const n = Number(e.target.value)
          if (e.target.value !== '' && Number.isFinite(n)) onCommit(clampPct(n))
        }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') { setDraft(null); e.currentTarget.blur() } }}
        onBlur={() => setDraft(null)}
      />
      <span className="grd-angle-unit" aria-hidden="true">%</span>
    </label>
  )
}

// The two numeric fields for the centre, the keyboard-and-typing twin of the dot.
export function CentreFields({ centre, onChange, locked, onLockedPress }) {
  const c = cleanCentre(centre)
  return (
    <div className="grd-centre-fields" role="group" aria-label="Gradient centre">
      <PercentField axis="X" value={c.x} onCommit={(x) => onChange({ x })} locked={locked} onLockedPress={onLockedPress} />
      <PercentField axis="Y" value={c.y} onCommit={(y) => onChange({ y })} locked={locked} onLockedPress={onLockedPress} />
    </div>
  )
}
