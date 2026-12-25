import { textColorForBg } from '../../utils/colors'
import { FrameMenu } from '../tool/ToolFrame'

// The other colours. On computers and tablets each lines up under the main scale;
// on phones every colour is a small strip above it.
export default function TintStrips({ sources, scales, selected, at, layout, onSelect, menuFor }) {
  if (sources.length < 2) return null
  const pick = (e, i) => {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!dir) return
    e.preventDefault()
    const next = (i + dir + sources.length) % sources.length
    onSelect(sources[next].id)
    e.currentTarget.parentElement.children[next]?.focus()
  }
  if (layout === 'phone') {
    return (
      <div className="tn-others" role="radiogroup" aria-label="Your colours">
        {sources.map((s, i) => (
          <button key={s.id} type="button" role="radio" aria-checked={s.id === selected} tabIndex={s.id === selected ? 0 : -1} aria-label={s.hex} onClick={() => onSelect(s.id)} onKeyDown={(e) => pick(e, i)}>
            {scales[i].steps.map((t) => <span key={t.label} style={{ '--c': t.hex }} />)}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className="tn-strips" data-two={layout === 'tab' && sources.length > 4 ? '' : undefined}>
      {sources.map((s, i) => {
        if (s.id === selected) return null
        const ramp = scales[i].steps
        const last = ramp[ramp.length - 1].hex
        const cols = ramp.map((t) => (layout === 'tab' ? (t.label === s.at ? '86px' : 'minmax(0, 1fr)') : `minmax(0, ${t.label === at ? 2.1 : 1}fr)`)).join(' ')
        return (
          <div key={s.id} className="tn-striprow" style={{ gridTemplateColumns: cols }}>
            <button type="button" className="tn-strip" style={{ '--k': textColorForBg(ramp[0].hex) }} onClick={() => onSelect(s.id)} aria-label={`Show ${s.hex}`} />
            {ramp.map((t) => (
              <span key={t.label} className={t.label === s.at ? 'is-at' : undefined} style={{ '--c': t.hex, '--k': textColorForBg(t.hex) }} aria-hidden="true">{t.label === s.at ? s.hex : ''}</span>
            ))}
            <span className="tn-stripmore" style={{ '--k': textColorForBg(last) }}>
              <FrameMenu label={`More for ${s.hex}`} items={menuFor(s, i)} />
            </span>
          </div>
        )
      })}
    </div>
  )
}
