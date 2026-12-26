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
  // Here the chosen colour is the main scale, so the strips are the other choices: arrows move between
  // them, Enter or Space chooses, and focus goes to the strip of the colour that was showing.
  const others = sources.filter((s) => s.id !== selected)
  const move = (e) => {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!dir) return
    e.preventDefault()
    const all = [...e.currentTarget.closest('.tn-strips').querySelectorAll('.tn-strip')]
    all[(all.indexOf(e.currentTarget) + dir + all.length) % all.length]?.focus()
  }
  const choose = (e, id) => {
    const box = e.currentTarget.closest('.tn-strips')
    const byKey = e.detail === 0
    onSelect(id)
    if (byKey) requestAnimationFrame(() => box.querySelector(`[data-source="${selected}"]`)?.focus())
  }
  return (
    <div className="tn-strips" role="radiogroup" aria-label="Your colours" data-two={layout === 'tab' && sources.length > 4 ? '' : undefined}>
      <span className="sr-only" role="radio" aria-checked="true">{sources.find((s) => s.id === selected)?.hex}</span>
      {sources.map((s, i) => {
        if (s.id === selected) return null
        const ramp = scales[i].steps
        const last = ramp[ramp.length - 1].hex
        const cols = ramp.map((t) => (layout === 'tab' ? (t.label === s.at ? 'minmax(86px, max-content)' : 'minmax(0, 1fr)') : `minmax(0, ${t.label === at ? 2.1 : 1}fr)`)).join(' ')
        return (
          <div key={s.id} className="tn-striprow" style={{ gridTemplateColumns: cols }}>
            <button type="button" role="radio" aria-checked="false" data-source={s.id} tabIndex={s.id === others[0].id ? 0 : -1} className="tn-strip" style={{ '--k': textColorForBg(ramp[0].hex) }} onClick={(e) => choose(e, s.id)} onKeyDown={move} aria-label={s.hex} />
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
