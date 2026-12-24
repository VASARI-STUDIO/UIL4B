import SemIcon from './SemIcon'
import { rr } from './config'

const find = (pairs, id) => pairs.find((p) => p.id === id)

// The three measured chips on a role block, in the mode the stage is showing:
// `Text 800 6.9:1`, `Icon 700 4.4:1`, `Button ink 5.2:1`. Each reads from the same
// pairs the table lists, and says Pass or Fail in words beside its icon.
export function chipsOf(pairs) {
  const t1 = find(pairs, 'text-page'), t2 = find(pairs, 'text-wash')
  const text = t2.ratio < t1.ratio ? t2 : t1
  const icon = find(pairs, 'icon-page')
  const label = find(pairs, 'label-fill')
  return [
    { id: 'text', name: 'Text', short: 'Text', step: t1.step, p: text, pass: t1.result === 'pass' && t2.result === 'pass' },
    { id: 'icon', name: 'Icon', short: 'Icon', step: icon.step, p: icon, pass: icon.result === 'pass' },
    { id: 'ink', name: 'Button ink', short: 'Label', step: null, p: label, pass: label.result === 'pass' },
  ]
}

// One compact row: a short label, the ratio, and a tick or cross. A pass is carried
// by the tick and a screen-reader word; Text and Icon print the step they measured
// (`Text 800 6.3:1`); a fail also prints "Fail", so no result
// rests on colour.
export default function StatusChips({ pairs, fillStep }) {
  return (
    <ul className="stc-chips-list">
      {chipsOf(pairs).map((c) => (
        <li key={c.id} className={c.pass ? 'stc-chip is-pass' : 'stc-chip is-fail'} data-chip={c.id}>
          <i className="stc-chip-dot" style={{ background: c.step ? c.p.fg : c.p.bg }} aria-hidden="true" />
          <span className="stc-chip-name" aria-hidden="true">{c.step ? `${c.short} ${c.step}` : `${c.p.fg === '#FFFFFF' ? 'White' : 'Black'} label on ${fillStep}`} <small>{c.step ? c.p.fg : c.p.bg}</small></span>
          <small className="stc-chip-need" aria-hidden="true">needs {c.p.needs}:1</small>
          <span className="stc-chip-ratio" aria-hidden="true">{rr(c.p.ratio)}</span>
          <SemIcon name={c.pass ? 'check' : 'x'} size={14} stroke={2.25} />
          {!c.pass && <span className="stc-chip-word" aria-hidden="true">Fail</span>}
          <span className="stc-sr">{c.name}{c.step ? ` ${c.step}` : ''}, {rr(c.p.ratio)}, {c.pass ? 'pass' : 'fail'}</span>
        </li>
      ))}
    </ul>
  )
}
