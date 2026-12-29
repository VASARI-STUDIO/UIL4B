import { curveIconPath, LIGHTNESS_RANGE, SATURATION_MAX } from '../../utils/tintRamp'

const CURVES = ['Even', 'Soft ends', 'High contrast']

function Slider({ name, min, max, value, start, shown, track, thumb, text, onChange }) {
  const id = `tn-${name.toLowerCase()}`
  return (
    <div className="tn-g tn-sl">
      <div className="tn-top">
        <label htmlFor={id}>{name}</label>
        {value !== start && <button type="button" className="tn-rst" onClick={() => { onChange(start); document.getElementById(id)?.focus() }} aria-label={`Reset ${name.toLowerCase()}`}>Reset</button>}
        <span>{shown}</span>
      </div>
      <div className="tf-slide tn-trk" style={{ '--tf-track': track, '--tf-thumb': thumb }}>
        <input id={id} type="range" min={min} max={max} value={value} aria-valuetext={text} onChange={(e) => onChange(Number(e.target.value))} />
      </div>
    </div>
  )
}

function Choice({ name, note, options, value, onChange }) {
  // With nothing chosen, the first is where the keyboard comes in.
  const none = !options.some((o) => o.value === value)
  const onKey = (e, i) => {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!dir) return
    e.preventDefault()
    const next = (i + dir + options.length) % options.length
    onChange(options[next].value)
    e.currentTarget.parentElement.children[next]?.focus()
  }
  return (
    <div className="tn-g">
      <div className="tn-gl"><span>{name}</span>{typeof note === 'string' ? <small>{note}</small> : note}</div>
      <div className="tn-tabs" role="radiogroup" aria-label={name}>
        {options.map((o, i) => (
          <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value || (none && i === 0) ? 0 : -1} title={o.title} onClick={() => onChange(o.value)} onKeyDown={(e) => onKey(e, i)}>
            {o.icon !== undefined && <svg className="tn-cv" viewBox="0 0 20 16" aria-hidden="true" focusable="false"><path d={curveIconPath(o.icon)} /></svg>}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// The button that was pressed may have gone, so the keyboard carries on from the line itself.
const toLine = (e, act) => {
  const from = e.currentTarget
  act()
  requestAnimationFrame(() => { if (!from.isConnected) document.querySelector('.tn [data-line] [role="slider"][tabindex="0"]')?.focus({ preventScroll: true }) })
}

// Beside Curve, or over the line itself on a phone: that it can be dragged, or that it has been.
function LineNote({ own, pro, how, onReset, onUndo }) {
  return (
    <span className="tn-note">
      {own ? <span>Your own shape</span> : <span className="tn-note-how">{how}{!pro && <> <b className="tn-pro">Pro</b></>}</span>}
      {onUndo && <button type="button" className="tn-rst" onClick={(e) => toLine(e, onUndo)} title="Undo (Ctrl+Z)" aria-label="Undo the last change to the line">Undo</button>}
      {own && <button type="button" className="tn-rst" onClick={(e) => toLine(e, onReset)} aria-label="Reset the line">Reset</button>}
    </span>
  )
}

export default function TintControls({ own, linePro, strip, onLineReset, onLineUndo, lightness, saturation, steps, curve, spacing, tracks, thumb, onLightness, onSaturation, onSteps, onCurve, onSpacing }) {
  const signed = lightness === 0 ? '0' : `${lightness > 0 ? '+' : '\u2212'}${Math.abs(lightness)}`
  const note = (how) => <LineNote own={own} pro={linePro} how={how} onReset={onLineReset} onUndo={onLineUndo} />
  return (
    <>
      {strip && (
        <div className="tn-g">
          <div className="tn-gl"><span>Lightness line</span>{note('Drag to shape')}</div>
          {strip}
        </div>
      )}
      <Slider name="Lightness" min={-LIGHTNESS_RANGE} max={LIGHTNESS_RANGE} value={lightness} start={0} shown={signed} track={tracks.lightness} thumb={thumb} onChange={onLightness}
        text={lightness === 0 ? 'Unchanged' : `${Math.abs(lightness)} ${lightness > 0 ? 'lighter' : 'darker'}`} />
      <Slider name="Saturation" min={0} max={SATURATION_MAX} value={saturation} start={100} shown={`${saturation}%`} track={tracks.saturation} thumb={thumb} onChange={onSaturation}
        text={`${saturation} percent of the source colour`} />
      {/* On a phone held sideways this stands in for the words beside Curve: the curves are free, dragging is Pro. */}
      {!strip && !linePro && <span className="tn-g tn-drag">Drag the line <b className="tn-pro">Pro</b></span>}
      <Choice name="Steps" value={steps} onChange={onSteps} options={[9, 11, 13].map((n) => ({ value: n, label: String(n) }))} />
      <Choice name="Curve" note={strip ? undefined : note('or drag the line')} value={own ? -1 : curve} onChange={onCurve} options={CURVES.map((label, i) => ({ value: i, label, icon: i }))} />
      <Choice name="Spacing" note={spacing === 'linear' ? 'even in light' : 'even to the eye'} value={spacing} onChange={onSpacing}
        options={[
          { value: 'perceived', label: 'Perceived', title: 'Steps look even on each side of your colour (OKLCH lightness)' },
          { value: 'linear', label: 'Linear', title: 'Even steps of light on each side of your colour (linear sRGB)' },
        ]} />
    </>
  )
}
