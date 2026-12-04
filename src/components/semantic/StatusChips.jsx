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
    { id: 'text', name: 'Text', step: t1.step, p: text, pass: t1.result === 'pass' && t2.result === 'pass' },
    { id: 'icon', name: 'Icon', step: icon.step, p: icon, pass: icon.result === 'pass' },
    { id: 'ink', name: 'Button ink', step: null, p: label, pass: label.result === 'pass' },
  ]
}

export default function StatusChips({ pairs }) {
  return (
    <ul className="stc-chips-list">
      {chipsOf(pairs).map((c) => (
        <li key={c.id} className={c.pass ? 'stc-chip is-pass' : 'stc-chip is-fail'} data-chip={c.id}>
          <SemIcon name={c.pass ? 'check' : 'x'} size={14} stroke={2} />
          <span className="stc-chip-name">{c.name}{c.step ? <b> {c.step}</b> : null}</span>
          <span className="stc-chip-ratio">{rr(c.p.ratio)}</span>
          <span className="stc-chip-word">{c.pass ? 'Pass' : 'Fail'}</span>
        </li>
      ))}
    </ul>
  )
}
