import { LINE_CORNERS, LINE_ENDS } from '../../utils/iconLineStyle'

// The icon editor's line controls: Ends and Corners, each three close-ups of one thick line.
// A row that would change nothing on this icon says so and keeps its height, so stepping through
// icons moves nothing.

const LOCK = (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v9H5z" /></svg>
)

// Ends: the line stops at the same thin mark in all three; Flat ends on it, Round and Square go past.
function EndPic({ v }) {
  return (
    <svg className="ied-ln-pic" width="48" height="24" viewBox="0 0 48 24" fill="none" aria-hidden="true">
      <path d="M4 12H32" stroke="currentColor" strokeWidth="14" />
      {v !== 'butt' && <path d="M22 12H32" stroke="currentColor" strokeWidth="14" strokeLinecap={v} />}
      <path d="M32 1V5M32 19V23" stroke="currentColor" strokeWidth="2" />
      {v !== 'butt' && <path className="ied-ln-mark" d="M32 5V19" strokeWidth="2" />}
    </svg>
  )
}

// Corners: a true 90 degree corner, both arms the same length, its point in the middle.
function CornerPic({ v }) {
  return (
    <svg className="ied-ln-pic" width="42" height="24" viewBox="0 0 42 24" fill="none" aria-hidden="true">
      <path d="M9.5 20.5 21 9 32.5 20.5" stroke="currentColor" strokeWidth="9" strokeLinejoin={v} />
    </svg>
  )
}

function Row({ kind, title, options, value, isPro, none, Pic, onPick, onKeyDown }) {
  const label = `ied-ln-${kind}`
  return (
    <div className="ied-ln" data-line={kind}>
      <span className="ied-ln-l">
        <span className="ied-lbl" id={label}>{title}</span>
        {!isPro && !none && <small>More in Pro</small>}
      </span>
      {none ? <p className="ied-ln-none">{none}</p> : (
        <div className="ied-ln-set" role="radiogroup" aria-labelledby={label} onKeyDown={onKeyDown}>
          {options.map((o) => {
            const locked = !isPro && o.v !== 'round'
            return (
              <button
                key={o.v}
                type="button"
                role="radio"
                aria-checked={value === o.v}
                aria-label={locked ? `${o.name}, Pro` : o.name}
                tabIndex={value === o.v ? 0 : -1}
                className="ied-ln-b"
                data-v={o.v}
                data-opens-popup={locked ? '' : undefined}
                onClick={(e) => onPick(o, e.currentTarget, locked)}
              >
                <Pic v={o.v} />
                <span className="ied-ln-n">{o.name}{locked && LOCK}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** `effect` is { ends, corners, curved } from utils/iconLineEffect, or null while it is not known. */
export default function IconLineRows({ cap, join, isPro, effect, onEnds, onCorners, onKeyDown }) {
  return (
    <>
      <Row kind="ends" title="Ends" options={LINE_ENDS} value={cap} isPro={isPro} Pic={EndPic} onPick={onEnds} onKeyDown={onKeyDown}
        none={effect && !effect.ends ? 'No open ends on this icon' : ''} />
      <Row kind="corners" title="Corners" options={LINE_CORNERS} value={join} isPro={isPro} Pic={CornerPic} onPick={onCorners} onKeyDown={onKeyDown}
        none={effect && !effect.corners ? (effect.curved ? 'Drawn as curves, so no corners to change' : 'No corners on this icon') : ''} />
    </>
  )
}
