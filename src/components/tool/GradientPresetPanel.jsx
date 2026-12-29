import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import ToolIcon from './ToolIcon'
import GradientFx from './GradientFx'
import { centreIn } from './GradientStrip'

const KINDS = [
  ['mesh', 'Mesh', (p) => p.type === 'Mesh'],
  ['ramp', 'Linear and radial', (p) => p.type !== 'Mesh'],
]
const cap = (word) => word[0].toUpperCase() + word.slice(1)

/** Presets inside the side panel: your palettes, the starters and the way into the library.
 * A pick applies at once and the list stays open. */
export default function GradientPresetPanel({ mine, starters, isOn, paintOf, oklch, onPick, moods, onClose, strip }) {
  const root = useRef(null)
  useEffect(() => {
    const on = root.current?.querySelector('[aria-pressed="true"]') || root.current?.querySelector('.grd-ps-tile')
    on?.focus({ preventScroll: true })
    if (strip) centreIn(on)
  }, [strip])
  const tile = (p, key) => {
    const on = isOn(p)
    const paint = paintOf(p)
    return (
      <button key={key} type="button" className={`grd-ps-tile${p.mine ? ' is-mine' : ''}${on ? ' is-on' : ''}`} aria-pressed={on}
        title={p.mine ? `Gradient from ${p.n}` : undefined} onClick={() => onPick(p)}>
        <span className="grd-ps-thumb" aria-hidden="true">
          <span style={{ background: paint }} />
          {p.fill && <GradientFx id={p.fill} strength={p.strength} stops={p.stops} paint={paint} oklch={oklch && p.space === 'oklch'} name="" />}
          {on && <span className="grd-fill-check"><ToolIcon name="check" size={12} /></span>}
        </span>
        <span className="grd-ps-name">{p.n}</span>
        <small>{p.mine ? 'From your palette' : p.use}</small>
      </button>
    )
  }
  const chips = (
    <ul className={strip ? 'grd-strip grd-moods' : undefined}>
      <li><Link className="grd-chipb" to="/discover/gradients" aria-label="Browse all gradients">All gradients</Link></li>
      {moods.map((mood) => (
        <li key={mood}><Link className="grd-chipb" to={`/discover/gradients?mood=${mood}`} aria-label={`${cap(mood)} gradients in the library`}>{cap(mood)}</Link></li>
      ))}
    </ul>
  )
  const group = (title, list, key) => (
    <div className="grd-gp">
      <h3 className="grd-gh">{title}</h3>
      <div className="grd-rr">{list.map((p, i) => tile(p, `${key}-${i}`))}</div>
    </div>
  )
  if (strip) return (
    <div className="grd-drill grd-ps grd-pstrip" role="group" aria-label="Presets" ref={root}>
      <div className="grd-strip">
        {mine.length > 0 ? <>{group('Your palettes', mine, 'mine')}{group('Starters', starters, 'p')}</> : starters.map((p, i) => tile(p, `p-${i}`))}
      </div>
      <h3 className="grd-gh">Browse by mood</h3>
      {chips}
    </div>
  )
  return (
    <div className="grd-drill grd-ps" role="group" aria-label="Presets" ref={root}>
      <div className="grd-dh">
        <h2>Presets</h2>
        <button type="button" className="grd-textbtn" onClick={onClose}>Done</button>
      </div>
      <div className="grd-drill-body">
        {mine.length > 0 && (
          <section aria-label="Your palettes">
            <h3 className="grd-gh">Your palettes</h3>
            <div className="grd-ps-grid grd-ps-mine">{mine.map((p, i) => tile(p, `mine-${i}`))}</div>
          </section>
        )}
        {KINDS.map(([kind, title, has]) => (
          <section key={kind} className={`grd-ps-${kind}`} aria-label={title}>
            <h3 className="grd-gh">{title}</h3>
            <div className="grd-ps-grid grd-ps-starters">{starters.filter(has).map((p) => tile(p, p.n))}</div>
          </section>
        ))}
        <div className="grd-ps-foot">
          <h3 className="grd-gh">Browse by mood</h3>
          {chips}
        </div>
      </div>
    </div>
  )
}
