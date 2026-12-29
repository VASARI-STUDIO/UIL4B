import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import AngleWheel from './AngleWheel'
import MenuSelect from './MenuSelect'
import ToolIcon from './ToolIcon'
import { TintsMore } from './GradientTints'
import { GradientMenu } from './GradientToolbar'
import { inkOn } from '../../utils/gradientStage'

const BLENDS = [
  { value: 'oklch', label: 'Perceived', desc: 'Perceived (OKLCH)' },
  { value: 'srgb', label: 'Standard', desc: 'Standard (sRGB)' },
]
const MOOT_NAME = (name) => `${name} sets its own shape, so type and angle don’t change this picture. The CSS uses the gradient underneath.`

// A whole number typed or stepped with the arrows (Shift: 10).
function NumField({ value, min, max, suffix = '%', label, caption, onCommit, locked, onLockedPress }) {
  const [draft, setDraft] = useState(null)
  const set = (n) => { if (Number.isFinite(n)) onCommit(Math.min(max, Math.max(min, Math.round(n)))) }
  const commit = () => { if (draft != null && draft.trim() !== '') set(parseFloat(draft)); setDraft(null) }
  const input = (
    <input
      className="grd-num"
      inputMode="numeric"
      aria-label={label}
      value={draft ?? `${Math.round(value)}${suffix}`}
      readOnly={locked}
      onFocus={(e) => { if (locked) onLockedPress?.(); else e.target.select() }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (locked) return
        if (e.key === 'Enter') commit()
        else if (e.key === 'Escape' && draft != null) { e.stopPropagation(); setDraft(null) }
        else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault()
          setDraft(null)
          set(value + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1))
        }
      }}
    />
  )
  return caption ? <label className="grd-nf"><span className="grd-lab" aria-hidden="true">{caption}</span>{input}</label> : input
}

export function ShapeRows({ type, angle, onAngle, centre, onCentre, mesh, blend, onBlend, keeps, locked, onLockedPress, moot }) {
  const kept = keeps.filter((k) => k.checked)
  const keep = (
    <div className="grd-kp">
      <span className="grd-lab" aria-hidden="true">Keep</span>
      <GradientMenu
        label={`Keep on Random${kept.length ? `: ${kept.map((k) => k.label.toLowerCase()).join(', ')}` : ''}`}
        tip="Keep on Random"
        buttonClass={`grd-round${kept.length ? ' is-on' : ''}`}
        button={<ToolIcon name={kept.length ? 'lock-simple' : 'lock-simple-open'} size={16} />}
        items={keeps}
      />
    </div>
  )
  const blendSel = (
    <div className="grd-blend">
      <span className="grd-lab" aria-hidden="true">Colour blend</span>
      <MenuSelect className="grd-blend-sel" ariaLabel="Colour blend" value={blend} options={BLENDS} onChange={onBlend} />
    </div>
  )
  const line = moot && <p className="grd-moot">{MOOT_NAME(moot)}</p>
  if (type === 'Mesh') {
    const { point, index, sampled } = mesh
    const field = (caption, key, min, max) => (
      <NumField caption={caption} label={`${caption}, point ${index + 1}`} value={point[key]} min={min} max={max}
        onCommit={(v) => mesh.onEdit(index, { [key]: v }, key === 'size' ? 'size' : 'position')} locked={locked} onLockedPress={onLockedPress} />
    )
    return (
      <>
        {sampled > 0 && <p className="grd-moot">Five points sample your {sampled} stops. This is point {index + 1}.</p>}
        <div className="grd-shape">{field('Across', 'x', -10, 110)}{field('Down', 'y', -10, 110)}{field('Spread', 'size', 20, 160)}<span className="grd-grow" />{keep}</div>
        <div className="grd-shape grd-shape--blend">{blendSel}</div>
      </>
    )
  }
  const angleField = (
    <div className="grd-ang">
      <span className="grd-lab" aria-hidden="true">Angle</span>
      <AngleWheel label="Angle" ariaLabel="Gradient angle" numberLabel="Gradient angle in degrees" value={angle}
        onChange={onAngle} locked={locked} onLockedPress={onLockedPress} />
    </div>
  )
  const xy = (
    <>
      <NumField caption="Across" label="Centre, across" value={centre.x} min={0} max={100} onCommit={(x) => onCentre({ x })} locked={locked} onLockedPress={onLockedPress} />
      <NumField caption="Down" label="Centre, down" value={centre.y} min={0} max={100} onCommit={(y) => onCentre({ y })} locked={locked} onLockedPress={onLockedPress} />
    </>
  )
  if (type === 'Linear') return <><div className="grd-shape">{angleField}{blendSel}{keep}</div>{line}</>
  return (
    <>
      <div className={`grd-shape${type === 'Conic' ? ' grd-shape--conic' : ''}`}>{type === 'Conic' && angleField}{xy}<span className="grd-grow" />{keep}</div>
      <div className="grd-shape grd-shape--blend">{blendSel}</div>
      {line}
    </>
  )
}

export function Stops({
  stops, mesh, roleOf, ownName, targets, active, picked, multi, selecting, full, locked, onLockedPress, listRef, reveal, onListKey,
  HexInput, onHex, onPos, onSelectRow, onHold, onHoldEnd, onRowMenu, onPick, onRemove, onAdd, onStartSelect, onEndSelect,
  onLock, note, points, message, painting, tall, renderSwatch,
}) {
  const n = stops.length
  const chosen = stops[active] || stops[0]
  const [view, setView] = useState({ first: 1, fit: n })
  const sync = () => {
    const list = listRef.current
    if (!list) return
    const row = list.querySelector('.grd-st')?.offsetHeight || 44
    const next = { first: Math.round(list.scrollTop / row) + 1, fit: Math.max(1, Math.floor((list.clientHeight + 4) / row)) }
    setView((v) => (v.first === next.first && v.fit === next.fit ? v : next))
  }
  useEffect(sync)
  const count = useRef(n)
  // The chosen row stays in view. Only the list scrolls, never the panel around it.
  useEffect(() => {
    const fewer = n < count.current
    count.current = n
    const show = () => {
      const list = listRef.current
      const run = reveal?.current
      const target = run && multi && run.at === active && picked.includes(run.first) ? run.first : active
      const on = list?.contains(document.activeElement) ? document.activeElement : null
      const byKey = on?.matches(':focus-visible') ? on.closest('.grd-st') : null
      // The keyboard's row wins, so focus is never out of sight.
      const row = byKey || list?.querySelector(`.grd-stop-select[data-stop="${target}"]`)?.closest('.grd-st')
      if (!row) return
      // On a phone the sheet scrolls, not the list, under its sticky header.
      const box = list.closest('.grd-sheet-body')
      if (box) {
        // A colour press moves on to the next stop; the colours stay under the finger.
        // The same for a row being pressed, or one just removed.
        if (painting || (!byKey && (on || fewer))) return
        const a = row.getBoundingClientRect()
        const b = box.getBoundingClientRect()
        const under = b.top + (box.querySelector('.grd-stops-sec > .grd-sech')?.offsetHeight || 0)
        if (a.top < under) box.scrollTop -= under - a.top
        else if (a.bottom > b.bottom) box.scrollTop += a.bottom - b.bottom
        return
      }
      const top = row.offsetTop
      if (top < list.scrollTop) list.scrollTop = top
      else if (top + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + row.offsetHeight - list.clientHeight
    }
    show()
    // Again after the frame: scroll snapping can put the old row back when the list resizes.
    const frame = requestAnimationFrame(show)
    return () => cancelAnimationFrame(frame)
  }, [active, n, message, painting, selecting, multi, picked, listRef, reveal])
  const word = mesh && n < 6 ? 'Points' : 'Stops'
  const hidden = view.fit < n
  return (
    <section className="grd-sec grd-stops-sec" aria-label={word}>
      <div className="grd-sech">
        <b>{word}</b>
        <span className="grd-ct">{hidden ? `${view.first}–${Math.min(n, view.first + view.fit - 1)} of ${n}` : n}</span>
        <span className="grd-grow" />
        {!multi && !selecting && <button type="button" className="grd-textbtn" onClick={onStartSelect} aria-label="Select stops">Select</button>}
        <button type="button" className="grd-textbtn grd-textbtn--icon grd-add" onClick={onAdd} aria-label="Add a stop"
          aria-disabled={full || undefined} title={full ? '12 stops is the most' : mesh && n < 5 ? 'Add a point' : 'Add a stop'}>
          <ToolIcon name="plus" size={18} />
        </button>
      </div>
      <div className="sr-only" role="status">{note}</div>
      <div ref={listRef} className={`grd-lst${n >= 6 ? ' grd-lst--six' : ''}${tall || multi || selecting ? ' grd-lst--tall' : ''}`} role="group" aria-label="Stop list" onScroll={sync} onKeyDown={onListKey}>
        {stops.map((s, i) => {
          const on = multi ? picked.includes(i) : active === i
          const name = roleOf(i)
          const point = points?.[i]
          const kept = s.lockColour || s.lockPosition
          const hex = s.color.toUpperCase()
          return (
            <div
              key={i}
              className={`grd-st${on ? ' is-on' : ''}`}
              onClick={(e) => { if (!e.target.closest('button, input')) onSelectRow(i, e) }}
              onContextMenu={(e) => onRowMenu(e, i)}
            >
              {(multi || selecting) && (
                <input type="checkbox" className="grd-ck" checked={on} aria-label={`Select ${name}`} onChange={() => {}} onClick={(e) => onSelectRow(i, e)} />
              )}
              <span className="grd-st-pick" onClick={(e) => { if (!(multi && picked.includes(i))) onSelectRow(i, e) }}>
                {renderSwatch ? renderSwatch(i, <span style={{ background: s.color, '--k': inkOn(s.color) }} aria-hidden="true">{mesh && n < 6 ? i + 1 : ''}</span>) : (
                <button type="button" className="grd-sw" data-opens={`pick-${i}`} aria-label={`Pick stop ${i + 1} colour`} onClick={() => onPick(i)}>
                  <span style={{ background: s.color, '--k': inkOn(s.color) }} aria-hidden="true">{mesh && n < 6 ? i + 1 : ''}</span>
                </button>
                )}
              </span>
              <span className="grd-st-hex"><HexInput color={s.color} label={`Stop ${i + 1} hex`} onCommit={(v) => onHex(i, v)} /></span>
              <button type="button" className="grd-stop-select" data-stop={i} aria-pressed={on} aria-label={`Select stop ${i + 1}, ${hex}`}
                title={name} onClick={(e) => onSelectRow(i, e)} onPointerDown={(e) => onHold(i, e)}
                onPointerUp={onHoldEnd} onPointerCancel={onHoldEnd} onPointerLeave={onHoldEnd}>
                <span className={`grd-st-role${point ? ' grd-st-at' : ''}`}>{point ? <><span>{Math.round(point.x)} across,</span> <span>{Math.round(point.y)} down</span></> : mesh && n < 6 ? '' : name}</span>
              </button>
              {!point && (
                <span className="grd-st-pos" onFocus={(e) => { if (!on) onSelectRow(i, e) }}>
                  <NumField label={`Stop ${i + 1} position`} value={s.position} min={0} max={100} onCommit={(v) => onPos(i, v)} locked={locked} onLockedPress={onLockedPress} />
                </span>
              )}
              {multi || selecting ? null : kept && !on ? (
                <span className="grd-st-end grd-st-kept" role="img" title="Kept on Random" aria-label="Kept on Random"><ToolIcon name="lock-simple" size={16} /></span>
              ) : (
                <button type="button" className="grd-st-end grd-stop-x" onClick={(e) => onRemove(i, e)} aria-disabled={n <= 2 || undefined}
                  aria-label={`Remove ${mesh ? 'point' : 'stop'} ${i + 1}`}
                  title={n <= 2 ? `Needs two ${mesh ? 'points' : 'stops'}` : mesh ? 'Remove point' : 'Remove'}>
                  <ToolIcon name="x" size={16} />
                </button>
              )}
            </div>
          )
        })}
      </div>
      {multi || selecting ? (
        <>
          <div className="grd-all">
            <HexInput color={targets.every((i) => stops[i].color === stops[targets[0]].color) ? chosen.color : ''}
              label="Colour for every selected stop" placeholder="Mixed colours" onCommit={(v) => onHex(targets[0], v)} />
          </div>
          <div className="grd-keeprow">
            <span>{targets.length} selected</span>
            <span className="grd-grow" />
            <button type="button" className="grd-tg" onClick={onEndSelect}>Clear</button>
            <button type="button" className="grd-tg" aria-disabled={n <= 2 || undefined} title={n <= 2 ? 'Needs two stops' : n - targets.length < 2 ? 'Keeps two stops' : undefined}
              onClick={(e) => onRemove(targets[0], e)}>Delete</button>
            <button type="button" className="grd-tg is-on" onClick={onEndSelect}>Done</button>
          </div>
          {multi && (
            <div className="grd-keeprow">
              <span className="grd-keep-words">Keep {targets.length} {points ? 'points' : 'stops'}<br /> on Random</span>
              <span className="grd-grow" />
              {[['colour', 'Colour', 'lockColour'], ['position', 'Position', 'lockPosition']].map(([kind, label, key]) => {
                // One press keeps them all; only when all are kept does it free them.
                const free = targets.find((i) => !stops[i][key])
                const kept = free === undefined
                const what = `the ${targets.length} selected ${points ? 'points' : 'stops'}' ${kind}s`
                return (
                  <button key={kind} type="button" className={`grd-tg${kept ? ' is-on' : ''}`} aria-pressed={kept}
                    aria-label={kept ? `${what[0].toUpperCase()}${what.slice(1)} are kept. Press to let Random change them.` : `Keep ${what} when you press Random`}
                    onClick={() => onLock(free ?? targets[0], kind)}>
                    <ToolIcon name={kept ? 'lock-simple' : 'lock-simple-open'} size={14} />{label}
                  </button>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <div className="grd-keeprow">
          <span className="grd-keep-words">Keep {ownName(active) && !points ? 'this' : roleOf(active)}<br /> on Random</span>
          <span className="grd-grow" />
          {[['colour', 'Colour', chosen.lockColour], ['position', 'Position', chosen.lockPosition]].map(([kind, label, kept]) => (
            <button key={kind} type="button" className={`grd-tg${kept ? ' is-on' : ''}`} aria-pressed={!!kept} aria-label={`${label}, keep on Random`}
              title={`Keep this ${kind} when you press Random`} onClick={() => onLock(active, kind)}>
              <ToolIcon name={kept ? 'lock-simple' : 'lock-simple-open'} size={14} />{label}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

export function Paint({ paint }) {
  const { line, isPro, tab, onTab, tints, source, sourceOptions, onSource, makePalette, chips, hidden, shades, rootRef, roving } = paint
  const onTints = tab === 'tints'
  return (
    <section className="grd-sec grd-paint-sec" aria-label="Colours" ref={rootRef} {...(onTints ? {} : roving)}>
      <div className="grd-sech">
        <span className="grd-ptabs">
          <button type="button" className={onTints ? '' : 'is-on'} aria-pressed={!onTints} onClick={() => onTab('colours')}>Colours</button>
          <button type="button" className={onTints ? 'is-on' : ''} aria-pressed={onTints} onClick={() => onTab('tints')} aria-label={isPro ? 'Tints' : 'Tints (Pro)'}>
            Tints{!isPro && <span className="grd-pro">Pro</span>}
          </button>
        </span>
        <span className="grd-grow" />
        {!onTints && <MenuSelect className="grd-paint-src" ariaLabel="Colour source" value={source} options={sourceOptions} onChange={onSource} />}
      </div>
      <div className="grd-sub">
        <span id="grd-paint-status" role="status" title={line}>{line}</span>
        <span className="grd-grow" />
        {onTints ? !isPro && <TintsMore /> : makePalette && <Link to="/create/palette">Make a palette</Link>}
      </div>
      {onTints ? tints : (
        <>
          <div className="grd-chips" role="group" aria-label="Palette colours">
            {chips}
            {hidden > 0 && <Link to="/create/palette" className="grd-chips-more">+{hidden}<span className="sr-only"> more colours in Palette</span></Link>}
          </div>
          {shades}
        </>
      )}
    </section>
  )
}

/** The side panel from 768 up: two columns on a tablet, one on a computer. */
export default function GradientPanel({ type, onType, shape, stops, paint, fill, code, messages, onKeyDown, drill, onCloseDrill }) {
  const side = useRef(null)
  const was = useRef(null)
  // Leaving an inner panel puts focus back on the row that opened it.
  useEffect(() => {
    if (was.current && !drill) [...document.querySelectorAll(`.grd [data-opens="${was.current}"]`)].find((el) => el.getClientRects().length)?.focus()
    was.current = drill?.key || null
  }, [drill])
  const keys = (e) => {
    if (drill && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCloseDrill(); return }
    onKeyDown?.(e)
  }
  return (
    <aside ref={side} className={`grd-side${drill ? ' is-drill' : ''}`} aria-label="Gradient controls" onKeyDown={keys}>
      {drill?.body}
      {drill && messages}
      {!drill && <>
      <div className="grd-pcol grd-pcol--a">
        <div className="grd-tabs" role="group" aria-label="Gradient type">
          {['Linear', 'Radial', 'Conic', 'Mesh'].map((t) => (
            <button key={t} type="button" aria-pressed={type === t} className={type === t ? 'is-on' : ''} onClick={() => onType(t)}>{t}</button>
          ))}
        </div>
        <ShapeRows type={type} {...shape} />
        <Stops {...stops} mesh={type === 'Mesh'} tall={type !== 'Linear'} />
      </div>
      <div className="grd-pcol grd-pcol--b">
        <Paint paint={paint} />
        {fill}
        {code}
        {messages}
      </div>
      </>}
    </aside>
  )
}
