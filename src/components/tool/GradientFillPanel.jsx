import { useEffect, useRef } from 'react'
import GradientFx from './GradientFx'
import ToolIcon from './ToolIcon'

const FAMILIES = [
  ['Surface', ['satin', 'folds', 'grain']],
  ['Optics', ['fresnel', 'aperture', 'fluted', 'ring', 'streak']],
  ['Print and colour', ['riso', 'halftone', 'waves', 'glow', 'fade']],
]

/** Fill style inside the side panel. A pick applies at once and the list stays open. */
export default function GradientFillPanel({ styles, value, onChange, stops, paint, oklch, strength, onStrength, onClose }) {
  const root = useRef(null)
  useEffect(() => { root.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true }) }, [])
  const plain = value === 'plain'
  const tile = (id) => {
    const style = styles.find((s) => s.id === id)
    if (!style) return null
    const on = id === value
    return (
      <button key={id} type="button" className={`grd-fill-tile${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => onChange(id)}>
        <span className="grd-fill-thumb" data-art={id} aria-hidden="true">
          <span className="grd-canvas" style={{ background: paint }} />
          {id !== 'plain' && <GradientFx strength={strength} id={id} stops={stops} paint={paint} oklch={oklch} />}
          {on && <span className="grd-fill-check"><ToolIcon name="check" size={12} /></span>}
        </span>
        <span className="grd-fill-name">{style.label}</span>
      </button>
    )
  }
  return (
    <div className="grd-drill" role="group" aria-label="Fill style" ref={root}>
      <div className="grd-dh">
        <h2>Fill style</h2>
        <button type="button" className="grd-textbtn" onClick={onClose}>Done</button>
      </div>
      <div className="grd-drill-body grd-fgw">
        <div className="grd-top1">
          {tile('plain')}
          <label className={`grd-str${plain ? ' is-off' : ''}`}>
            <span><span>Strength</span><output>{plain ? 'Off for Plain' : `${strength}%`}</output></span>
            <input type="range" min="0" max="100" step="1" value={strength} disabled={plain} style={{ '--v': `${strength}%` }}
              aria-label="Fill style strength" aria-valuetext={`${strength}%`} onChange={(e) => onStrength(Number(e.target.value))} />
          </label>
        </div>
        {FAMILIES.map(([family, ids], i) => (
          <section key={family} className={`grd-fg grd-fg${i}`} aria-label={family}>
            <h3>{family}</h3>
            <div className="grd-tiles">{ids.map(tile)}</div>
          </section>
        ))}
      </div>
    </div>
  )
}
