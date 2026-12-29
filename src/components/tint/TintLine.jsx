import { useRef } from 'react'
import { textColorForBg } from '../../utils/colors'
import { lineY, linePieces } from '../../utils/tintLine'
import { FrameButton } from '../tool/ToolFrame'
import MenuSelect from '../tool/MenuSelect'

const pct = (L) => Math.round(L * 100)

/** This cell's piece of the lightness line. Drawn by the browser in the cell's own ink, so it is sharp at any size. */
export function LinePiece({ d }) {
  return (
    <svg className="tn-curve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d={d} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/**
 * One step's point on the line. Yours is solid and fixed. The others drag, or take the arrow keys: along the line's
 * own direction to change the lightness, across it to reach the next point.
 * `line` is { across, hot, tab, onHot, onTab, onPull } (see useTintLine).
 */
export function LinePoint({ step, i, yours, line }) {
  const drag = useRef(null)
  const style = { '--y': `${lineY(step.L)}%`, '--l': `${step.L * 100}%` }
  if (yours || !line) return <i className={`tn-dot tn-dot--still${yours ? ' tn-dot--mine' : ''}`} style={style} aria-hidden="true"><i className="tn-knob" /></i>
  const { across } = line
  const where = (e) => (across ? e.clientY : e.clientX)
  const start = (e) => {
    if (e.button !== 0 || drag.current) return
    const box = e.currentTarget.parentElement.getBoundingClientRect()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { from: where(e), L: step.L, span: across ? box.height * -0.94 : box.width, went: false }
    line.onTab(i)
  }
  const move = (e) => {
    const d = drag.current
    if (!d) return
    const by = where(e) - d.from
    if (!d.went && Math.abs(by) < 3) return
    if (!d.went) line.onHot(i)
    d.went = true
    line.onPull(i, d.L + by / d.span, 'move')
  }
  const end = (e, how) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    // A press that never moved is a press on the step under the point: it copies, as anywhere else on the step.
    if (!d.went) { if (how === 'end') e.currentTarget.closest('.tn-c')?.querySelector('.tn-hit')?.click(); return }
    line.onHot(null)
    line.onPull(i, d.L + (where(e) - d.from) / d.span, how)
  }
  const onKey = (e) => {
    if (e.key === 'Escape' && drag.current) {
      e.stopPropagation()
      e.nativeEvent.stopImmediatePropagation()
      end({ clientX: 0, clientY: 0 }, 'cancel')
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const by = (across ? { ArrowUp: 1, ArrowDown: -1 } : { ArrowRight: 1, ArrowLeft: -1 })[e.key] || { PageUp: 5, PageDown: -5 }[e.key]
    const go = (across ? { ArrowRight: 1, ArrowLeft: -1 } : { ArrowDown: 1, ArrowUp: -1 })[e.key]
    if (!by && !go && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    if (by) { line.onPull(i, (pct(step.L) + by) / 100, 'key'); return }
    const all = [...e.currentTarget.closest('[data-line]').querySelectorAll('[role="slider"]')]
    const at = all.indexOf(e.currentTarget)
    const next = all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : Math.min(all.length - 1, Math.max(0, at + go))]
    line.onTab(Number(next.dataset.i))
    next.focus()
  }
  return (
    <span
      className="tn-dot"
      role="slider"
      tabIndex={line.tab === i ? 0 : -1}
      data-i={i}
      data-hot={line.hot === i ? '' : undefined}
      data-on={line.tab === i ? '' : undefined}
      aria-label={`Step ${step.label}`}
      aria-orientation={across ? 'vertical' : 'horizontal'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct(step.L)}
      aria-valuetext={`${pct(step.L)} percent light`}
      style={style}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={(e) => end(e, 'end')}
      onPointerCancel={(e) => end(e, 'cancel')}
      onFocus={() => line.onTab(i)}
      onKeyDown={onKey}
    >
      <i className="tn-knob" />
    </span>
  )
}

/**
 * A phone's points are narrower than a thumb, so the chosen one can also be picked by name and moved with full-size
 * buttons. They follow the same rule as a drag.
 */
export function TintLineNudge({ ramp, at, line }) {
  const step = ramp[line.tab]
  const press = (by) => (
    <FrameButton kind="out" className="tn-nudge-b" aria-label={`Make step ${step.label} ${by > 0 ? 'lighter' : 'darker'}`} aria-disabled={line.can(line.tab, by) ? undefined : true}
      onClick={() => { if (line.can(line.tab, by)) line.onPull(line.tab, (pct(step.L) + by) / 100, 'key') }}>
      {by > 0 ? 'Lighter' : 'Darker'}
    </FrameButton>
  )
  return (
    <div className="tn-nudge">
      <MenuSelect
        id="tn-nudge-step"
        className="tn-nudge-step"
        ariaLabel="Step to change"
        triggerLabel={`Step ${step.label}`}
        value={step.label}
        options={ramp.filter((t) => t.label !== at).map((t) => ({ value: t.label, label: t.label, icon: <i className="tn-chip" style={{ '--c': t.hex }} /> }))}
        onChange={(label) => line.onTab(ramp.findIndex((t) => t.label === label))}
      />
      <span className="tn-nudge-v" aria-live="polite">{pct(step.L)}%</span>
      {press(-2)}
      {press(2)}
    </div>
  )
}

/** The scale as a strip with its line: at the top of Adjust on a phone, and as the picture in the Pro window. */
export function TintLineStrip({ ramp, at, line }) {
  const pieces = linePieces(ramp.map((t) => t.L), ramp.map(() => 1))
  const last = ramp.length - 1
  return (
    <div className="tn-ls" data-line={line ? '' : undefined} role={line ? 'group' : undefined} aria-label={line ? 'Lightness line' : undefined} aria-hidden={line ? undefined : true}>
      {ramp.map((t, i) => (
        <span key={t.label} className="tn-ls-c" style={{ '--c': t.hex, '--k': textColorForBg(t.hex) }}>
          <span className="tn-ls-in">
            <LinePiece d={pieces[i]} />
            {(i === 0 || i === last || t.label === at || line?.hot === i) && <span className="tn-lv" data-hot={line?.hot === i ? '' : undefined} data-under={line?.hot === i && lineY(t.L) < 14 ? '' : undefined} style={{ '--y': `${lineY(t.L)}%` }} aria-hidden="true">{pct(t.L)}%</span>}
            <LinePoint step={t} i={i} yours={t.label === at} line={line} />
          </span>
        </span>
      ))}
    </div>
  )
}
