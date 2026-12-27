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
      <div className="tn-gl"><span>{name}</span>{note && <small>{note}</small>}</div>
      <div className="tn-tabs" role="radiogroup" aria-label={name}>
        {options.map((o, i) => (
          <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} title={o.title} onClick={() => onChange(o.value)} onKeyDown={(e) => onKey(e, i)}>
            {o.icon !== undefined && <svg className="tn-cv" viewBox="0 0 20 16" aria-hidden="true" focusable="false"><path d={curveIconPath(o.icon)} /></svg>}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function TintControls({ lightness, saturation, steps, curve, spacing, tracks, thumb, onLightness, onSaturation, onSteps, onCurve, onSpacing }) {
  const signed = lightness === 0 ? '0' : `${lightness > 0 ? '+' : '\u2212'}${Math.abs(lightness)}`
  return (
    <>
      <Slider name="Lightness" min={-LIGHTNESS_RANGE} max={LIGHTNESS_RANGE} value={lightness} start={0} shown={signed} track={tracks.lightness} thumb={thumb} onChange={onLightness}
        text={lightness === 0 ? 'Unchanged' : `${Math.abs(lightness)} ${lightness > 0 ? 'lighter' : 'darker'}`} />
      <Slider name="Saturation" min={0} max={SATURATION_MAX} value={saturation} start={100} shown={`${saturation}%`} track={tracks.saturation} thumb={thumb} onChange={onSaturation}
        text={`${saturation} percent of the source colour`} />
      <Choice name="Steps" value={steps} onChange={onSteps} options={[9, 11, 13].map((n) => ({ value: n, label: String(n) }))} />
      <Choice name="Curve" value={curve} onChange={onCurve} options={CURVES.map((label, i) => ({ value: i, label, icon: i }))} />
      <Choice name="Spacing" note={spacing === 'linear' ? 'even in light' : 'even to the eye'} value={spacing} onChange={onSpacing}
        options={[
          { value: 'perceived', label: 'Perceived', title: 'Steps look even on each side of your colour (OKLCH lightness)' },
          { value: 'linear', label: 'Linear', title: 'Even steps of light on each side of your colour (linear sRGB)' },
        ]} />
    </>
  )
}
