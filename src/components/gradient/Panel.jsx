import { useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PNG_SIZES } from '../../utils/gradientCapabilities.js'
import { inspectorFor } from '../../utils/gradientUseModel.js'
import { CopyLabel, useCopied } from './CopyLabel.jsx'
import { COPY_LABELS, codeText, downloadPng, hasTailwind } from './exportActions.js'
import { Icon } from './Icons.jsx'
import { lookKey } from './paint.js'
import ColorPickerPop from '../ColorPickerPop'
import useSlideIndicator from '../../hooks/useSlideIndicator'

// The right panel; the phone sheet draws these same sections. Every control is drawn from capsFor(type, use) through
// inspectorFor: a control the use or the type does not take has no node at all.

const HEX = /^#[0-9a-f]{6}$/i
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const TYPE_NAMES = { linear: 'Linear', radial: 'Radial', conic: 'Conic', mesh: 'Mesh' }
const BLEND_NAMES = { oklch: 'Perceived', srgb: 'Standard' }

export function Pills({ label, value, options, onPick }) {
  const id = useId()
  const ref = useRef(null)
  // The selected pill slides to the one chosen, as pill groups do across the app.
  useSlideIndicator(ref, value)
  return <div className="gu-ctl">
    <div className="gu-ctl-h"><span className="gu-lbl" id={id}>{label}</span></div>
    <div ref={ref} className="gu-tl-pills" role="group" aria-labelledby={id}>
      {options.map(([v, text, pro]) => <button
        key={String(v)}
        type="button"
        className="gu-tl-pill"
        aria-pressed={value === v}
        onClick={() => onPick(v)}
      >{text}{pro && <span className="gu-pro">Pro</span>}</button>)}
    </div>
  </div>
}

function HexField({ value, label, onCommit }) {
  const [draft, setDraft] = useState(null)
  const shown = draft ?? value
  const norm = (t) => t.trim().replace(/^#?/, '#')
  return <input
    className="gu-field gu-field--hex"
    type="text"
    value={shown}
    maxLength={7}
    spellCheck={false}
    autoComplete="off"
    aria-label={label}
    aria-invalid={draft !== null && !HEX.test(norm(draft))}
    onChange={(e) => {
      setDraft(e.target.value)
      const n = norm(e.target.value)
      if (HEX.test(n)) onCommit(n.toUpperCase())
    }}
    onBlur={() => setDraft(null)}
  />
}

function NumField({ value, min, max, label, onCommit }) {
  const [draft, setDraft] = useState(null)
  return <input
    className="gu-field gu-field--num"
    type="number"
    inputMode="decimal"
    min={min}
    max={max}
    value={draft ?? String(Math.round(value * 10) / 10)}
    aria-label={label}
    onChange={(e) => {
      setDraft(e.target.value)
      const n = Number(e.target.value)
      if (e.target.value !== '' && Number.isFinite(n)) onCommit(clamp(n, min, max))
    }}
    onBlur={() => setDraft(null)}
  />
}

function Dial({ value, label, onChange }) {
  const el = useRef(null)
  const angleAt = (e) => {
    const r = el.current.getBoundingClientRect()
    let a = (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI
    a = (a + 360) % 360
    return e.shiftKey ? (Math.round(a / 15) * 15) % 360 : Math.round(a) % 360
  }
  const dragging = useRef(false)
  const a = Math.round(value)
  return <div
    ref={el}
    className="gu-dial"
    role="slider"
    tabIndex={0}
    aria-valuemin={0}
    aria-valuemax={359}
    aria-valuenow={a}
    aria-label={label}
    onPointerDown={(e) => {
      e.preventDefault()
      dragging.current = true
      try { el.current.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
      el.current.focus({ preventScroll: true })
      onChange(angleAt(e), 'dial:drag')
    }}
    onPointerMove={(e) => { if (dragging.current) onChange(angleAt(e), 'dial:drag') }}
    onPointerUp={() => { dragging.current = false }}
    onPointerCancel={() => { dragging.current = false }}
    onKeyDown={(e) => {
      const step = e.shiftKey ? 10 : 1
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(value + step, 'dial:key') }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onChange(value - step, 'dial:key') }
    }}
  ><i style={{ transform: `rotate(${a}deg)` }} /></div>
}

export function StopGroup({ state, use, actions, nextCount, isPro, onTints, tintOpen = null }) {
  const { caps, heading } = inspectorFor(state, use)
  const mesh = state.type === 'mesh'
  const isBase = mesh && state.sel === 'base'
  const list = mesh ? state.points : state.stops
  const it = isBase ? { id: 'base', c: state.base } : list.find((x) => x.id === state.sel) || list[0]
  const locked = !isBase && state.locks.includes(it.id)
  const min = mesh ? caps.points.min : caps.stops.min
  const noun = mesh ? 'point' : 'stop'
  return <section className="gu-group" aria-label="Colour">
    <h3 className="gu-group-h">{isBase ? 'Base colour' : heading}</h3>
    <div className="gu-row">
      <ColorPickerPop portal value={it.c.toLowerCase()} ariaLabel="Pick a colour" triggerClassName="gu-sw" onChange={(hex) => actions.setColour(it.id, hex.toUpperCase())} />
      <HexField value={it.c} label="Hex colour" onCommit={(hex) => actions.setColour(it.id, hex)} />
      {!mesh && <>
        <NumField value={it.p} min={0} max={100} label="Position in percent" onCommit={(p) => actions.moveStop(it.id, p, `pos:${it.id}`)} />
        <span className="gu-lbl">%</span>
      </>}
    </div>
    {(!isBase || onTints) && <div className="gu-row">
      {onTints && <button type="button" className="gu-tl-btn" aria-haspopup="menu" aria-expanded={tintOpen === it.id} onClick={(e) => onTints(e, it)}>
        Tints{!isPro && <span className="gu-pro">Pro</span>}
      </button>}
      {!isBase && <button type="button" className="gu-tl-btn" aria-pressed={locked} aria-label={`${locked ? 'Unlock' : 'Lock'} this colour`} onClick={() => actions.toggleLock(it.id)}>
        <Icon name={locked ? 'lock' : 'unlock'} />{locked ? 'Locked' : 'Lock'}
      </button>}
      {!isBase && nextCount > min && <button type="button" className="gu-tl-btn gu-tl-btn--square" aria-label={`Remove this ${noun}`} title={`Remove this ${noun}`} onClick={() => actions.removeStop(it.id)}>
        <Icon name="x" />
      </button>}
    </div>}
    {mesh && <div className="gu-row">
      <button type="button" className="gu-tl-btn" aria-pressed={isBase} onClick={() => actions.selectItem(isBase ? state.points[0].id : 'base')}>
        <span className="gu-basedot" style={{ '--c': state.base }} aria-hidden="true" />Base colour
      </button>
    </div>}
    <p className="gu-hint">{mesh ? 'Press the scene to add a point. Drag one off the edge to remove it.' : 'Press the bar to add a stop. Drag a stop down to remove it.'}</p>
  </section>
}

export function ShapeGroup({ state, caps, actions, isPro }) {
  const out = []
  if (caps.typePicker) out.push(<Pills key="type" label="Type" value={state.type} options={caps.types.map((t) => [t, TYPE_NAMES[t], t === 'mesh' && !isPro])} onPick={actions.setType} />)
  if (caps.angle) {
    out.push(<div className="gu-ctl" key="angle">
      <div className="gu-ctl-h"><span className="gu-lbl">{caps.angle}</span></div>
      <div className="gu-row">
        <Dial value={state.angle} label={caps.angle} onChange={(a, key) => actions.setAngle(a, key)} />
        <NumField value={Math.round(state.angle)} min={0} max={359} label={`${caps.angle} in degrees`} onCommit={(a) => actions.setAngle(a, 'angle:field')} />
        <span className="gu-lbl">deg</span>
      </div>
    </div>)
  }
  if (caps.centre) {
    out.push(<div className="gu-ctl" key="centre">
      <div className="gu-ctl-h"><span className="gu-lbl">Centre</span></div>
      <div className="gu-row">
        <span className="gu-lbl">X</span>
        <NumField value={state.cx} min={0} max={100} label="Centre across, percent" onCommit={(v) => actions.setCentre(v, state.cy, 'centre:x')} />
        <span className="gu-lbl">Y</span>
        <NumField value={state.cy} min={0} max={100} label="Centre down, percent" onCommit={(v) => actions.setCentre(state.cx, v, 'centre:y')} />
      </div>
      <p className="gu-hint">Drag the dot on the scene.</p>
    </div>)
  }
  if (caps.shape) out.push(<Pills key="shape" label="Shape" value={state.shape} options={[['circle', 'Circle'], ['ellipse', 'Ellipse']]} onPick={actions.setShape} />)
  if (caps.reach) out.push(<Pills key="reach" label="Reach" value={state.reach} options={[['closest-side', 'Closest side'], ['farthest-corner', 'Farthest corner']]} onPick={actions.setReach} />)
  if (caps.softness) {
    out.push(<div className="gu-ctl" key="soft">
      <div className="gu-ctl-h"><span className="gu-lbl">Softness</span></div>
      <div className="gu-tl-slider">
        <input type="range" min="0" max="100" step="1" value={state.softness} aria-label="Softness" onChange={(e) => actions.setSoftness(Number(e.target.value), 'softness')} />
        <span className="gu-tl-slider-v">{state.softness}</span>
      </div>
    </div>)
  }
  if (caps.blend === 'both') out.push(<Pills key="blend" label="Blend" value={state.blend} options={['oklch', 'srgb'].map((v) => [v, BLEND_NAMES[v]])} onPick={actions.setBlend} />)
  if (caps.textSide) out.push(<Pills key="side" label="Text side" value={state.textSide} options={[['left', 'Left'], ['right', 'Right']]} onPick={(v) => actions.setUseOption('textSide', v)} />)
  if (caps.wash) out.push(<Pills key="wash" label="Wash strength" value={state.wash} options={[20, 40, 60, 100].map((v) => [v, `${v}%`])} onPick={(v) => actions.setUseOption('wash', v)} />)
  if (caps.ratio) out.push(<Pills key="ratio" label="Shape of the post" value={state.ratio} options={[['4:5', '4 to 5'], ['1:1', 'Square']]} onPick={(v) => actions.setUseOption('ratio', v)} />)
  if (caps.headline) out.push(<Pills key="hl" label="Headline" value={!!state.headline} options={[[true, 'On'], [false, 'Off']]} onPick={(v) => actions.setUseOption('headline', v)} />)
  if (caps.mark) out.push(<Pills key="mark" label="Mark" value={!!state.mark} options={[[true, 'On'], [false, 'Off']]} onPick={(v) => actions.setUseOption('mark', v)} />)
  if (caps.grain) out.push(<Pills key="grain" label="Grain" value={state.grain} options={[['off', 'Off'], ['fine', 'Fine', true], ['coarse', 'Coarse', true]]} onPick={actions.setGrain} />)
  if (caps.keep) {
    out.push(<div className="gu-ctl" key="keep">
      <div className="gu-tl-pills">
        <button type="button" className="gu-tl-pill" aria-pressed={!!state.keep} onClick={() => actions.setKeep(!state.keep)}>Keep shape</button>
      </div>
      <p className="gu-hint">Random then keeps the type, angle and centre.</p>
    </div>)
  }
  return out.length ? <section className="gu-group" aria-label="Shape"><h3 className="gu-group-h">Shape</h3>{out}</section> : null
}

export function StartFrom({ tiles, state, hasPalette, actions }) {
  return <section className="gu-group" aria-label="Start from">
    <h3 className="gu-group-h">Start from</h3>
    {tiles.map((g) => <div className="gu-set" key={g.title}>
      <p className="gu-setname">{g.title}</p>
      {g.items.length
        ? <div className="gu-tiles">{g.items.map((t) => <button
          key={t.preset.name}
          type="button"
          className="gu-tile"
          aria-pressed={state.name === t.name && lookKey(state) === t.look}
          onClick={() => actions.applyPreset(t.preset)}
        ><span className="gu-tt" style={t.style} /><span className="gu-tn">{t.name}</span></button>)}</div>
        : !hasPalette && g.title === 'From your palette' && <p className="gu-empty">No palette yet. <Link to="/create/palette">Make a palette</Link></p>}
    </div>)}
  </section>
}

const FORMAT_TABS = [['css', 'CSS'], ['cssvar', 'Variable'], ['tw', 'Tailwind']]

// The use's one export: code with a copy button, or a PNG caption with a download.
export function Foot({ use, state, caps, guard, toast, onMore, writeCode }) {
  const [tab, setTab] = useState('css')
  const [busy, setBusy] = useState(false)
  const { copied, copy } = useCopied(writeCode)
  const png = caps.footer.id === 'png'
  const tw = hasTailwind(state, use)
  // Only the CSS-only use has tabs; Tailwind drops out when it cannot be written.
  const kind = use === 'css' ? (tab === 'tw' && !tw ? 'css' : tab) : caps.footer.id
  const tabs = FORMAT_TABS.filter(([id]) => id !== 'tw' || tw)
  const sizes = PNG_SIZES[use]
  const [w, h] = use === 'post' && state.ratio === '1:1' ? sizes[1] : sizes[0]

  const copyCode = async () => {
    if (!(await guard(kind))) return
    if (!(await copy(codeText(kind, state, use)))) toast?.('Copy did not work. Select the code and copy it', 'error')
  }
  const download = async () => {
    if (busy || !(await guard('png'))) return
    setBusy(true)
    try { await downloadPng(state, use, w, h) } catch { toast?.('The PNG could not be made. Try again', 'error') } finally { setBusy(false) }
  }

  return <div className="gu-panel-foot">
    {png
      ? <>
        <p className="gu-fcap">PNG, {w} x {h}, 1x</p>
        <button type="button" className="gu-tl-btn gu-tl-btn--accent gu-tl-btn--wide" disabled={busy} onClick={download}><Icon name="down" />{busy ? 'Making PNG' : `Download PNG ${w} x ${h}`}</button>
      </>
      : <>
        {use === 'css' && <div className="gu-tabs" role="tablist" aria-label="Format">
          {tabs.map(([id, text]) => <button key={id} type="button" role="tab" aria-selected={kind === id} onClick={() => setTab(id)}>{text}</button>)}
        </div>}
        <pre className="gu-code" tabIndex={0} aria-label="Code">{codeText(kind, state, use, { display: true })}</pre>
        {state.type === 'mesh' && <p className="gu-hint">Close match: the PNG is smoother.</p>}
        <button type="button" className="gu-tl-btn gu-tl-btn--accent gu-tl-btn--wide" onClick={copyCode}><CopyLabel label={COPY_LABELS[kind]} copied={copied} /></button>
      </>}
    <button type="button" className="gu-tl-btn gu-tl-btn--wide" onClick={onMore}>More formats</button>
  </div>
}

export function Panel({ use, state, actions, tiles, hasPalette, guard, toast, onMore, writeCode, isPro, onTints, tintOpen }) {
  const { caps } = inspectorFor(state, use)
  const count = state.type === 'mesh' ? state.points.length : state.stops.length
  return <aside className="gu-panel" aria-label="Controls">
    <div className="gu-panel-scroll">
      <StopGroup state={state} use={use} actions={actions} nextCount={count} isPro={isPro} onTints={onTints} tintOpen={tintOpen} />
      <ShapeGroup state={state} caps={caps} actions={actions} isPro={isPro} />
      <StartFrom tiles={tiles} state={state} hasPalette={hasPalette} actions={actions} />
    </div>
    <Foot use={use} state={state} caps={caps} guard={guard} toast={toast} onMore={onMore} writeCode={writeCode} />
  </aside>
}
