import { useEffect, useRef } from 'react'
import GradientFx from './GradientFx'
import ToolIcon from './ToolIcon'
import { centreIn } from './GradientStrip'

const FAMILIES = [
  ['Surface', ['satin', 'folds', 'grain']],
  ['Optics', ['fresnel', 'aperture', 'fluted', 'ring', 'streak']],
  ['Print and colour', ['riso', 'halftone', 'waves', 'glow', 'fade']],
]

/** Fill style inside the side panel. A pick applies at once and the list stays open. */
export default function GradientFillPanel({ styles, value, onChange, stops, paint, oklch, strength, onStrength, onClose, strip }) {
  const root = useRef(null)
  useEffect(() => {
    const on = root.current?.querySelector('[aria-pressed="true"]')
    on?.focus({ preventScroll: true })
    if (strip) centreIn(on)
  }, [strip])
  // Arrows move between the tiles; Enter or Space picks one.
  const onKeyDown = (e) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    const tiles = [...root.current.querySelectorAll('.grd-fill-tile')]
    const at = tiles.indexOf(e.target)
    if (at < 0 || !(by || e.key === 'Home' || e.key === 'End')) return
    e.preventDefault()
    const next = tiles[by ? (at + by + tiles.length) % tiles.length : e.key === 'Home' ? 0 : tiles.length - 1]
    next.focus({ preventScroll: Boolean(strip) })
    if (strip) centreIn(next)
  }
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
  const slider = (
    <label className={`grd-str${plain ? ' is-off' : ''}`}>
      <span><span>Strength</span><output>{plain ? 'Off for Plain' : `${strength}%`}</output></span>
      <input type="range" min="0" max="100" step="1" value={strength} disabled={plain} style={{ '--v': `${strength}%` }}
        aria-label="Fill style strength" aria-valuetext={`${strength}%`} onChange={(e) => onStrength(Number(e.target.value))} />
    </label>
  )
  if (strip) return (
    <div className="grd-drill grd-fstrip" role="group" aria-label="Fill style" ref={root} onKeyDown={onKeyDown}>
      <div className="grd-strip">
        <div className="grd-gp">
          <p className="grd-gh" aria-hidden="true">&nbsp;</p>
          <div className="grd-rr">{tile('plain')}</div>
        </div>
        {FAMILIES.map(([family, ids]) => (
          <section key={family} className="grd-gp" aria-label={family}>
            <h3 className="grd-gh">{family}</h3>
            <div className="grd-rr">{ids.map(tile)}</div>
          </section>
        ))}
      </div>
      {slider}
    </div>
  )
  return (
    <div className="grd-drill" role="group" aria-label="Fill style" ref={root} onKeyDown={onKeyDown}>
      <div className="grd-dh">
        <h2>Fill style</h2>
        <button type="button" className="grd-textbtn" onClick={onClose}>Done</button>
      </div>
      <div className="grd-drill-body grd-fgw">
        <div className="grd-top1">
          {tile('plain')}
          {slider}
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
