import { hexToOklch } from '../../../utils/colors'
import { Legend, RoleGlyph } from './kit'

export const STATUS_ALT = 'A status page for four services over the last 90 days: bank feeds degraded, receipt matching operational, lodgement under maintenance and sign in recovered from an outage. One bar for each day, then a list of three incidents.'

// days ago -> [role, minutes]; every other day is clean
const SERVICES = [
  { n: 'Bank feeds', role: 'warning', s: 'Degraded', d: 'CBA feeds are up to 2 hours behind', ev: { 0: ['warning', 118], 1: ['warning', 40], 20: ['warning', 38], 47: ['warning', 22], 63: ['error', 15] } },
  { n: 'Receipt matching', role: 'success', s: 'Operational', d: '', ev: { 31: ['warning', 12] } },
  { n: 'ATO lodgement', role: 'info', s: 'Maintenance', d: 'Sat 7 Dec, 10 pm to midnight', ev: { 28: ['info', 120], 56: ['info', 120], 84: ['info', 120] } },
  { n: 'Sign in', role: 'error', s: 'Outage resolved', d: '11:42 am', ev: { 0: ['error', 41], 16: ['error', 9], 38: ['warning', 14], 77: ['error', 22] } },
]
const BARS = SERVICES.map((sv) => Array.from({ length: 90 }, (_, i) => (sv.ev[89 - i] ? sv.ev[89 - i][0] : 'success')))
const INCIDENTS = [
  ['info', 'Sat 7 Dec, 10:00 pm', 'ATO lodgement', 'Maintenance', 'Lodgement pauses until midnight.'],
  ['error', 'Mon 2 Dec, 11:42 am', 'Sign in', 'Outage resolved', '3 in 100 sign-ins failed for 41 minutes.'],
  ['warning', 'Mon 2 Dec, 9:15 am', 'Bank feeds', 'Degraded', 'CBA feeds are up to 2 hours behind.'],
]

/** The gap between the success and error icon colours, on a 0 to 1 lightness scale. */
const gapOf = (tk) => (tk.success && tk.error ? Math.abs(hexToOklch(tk.success.border)[0] - hexToOklch(tk.error.border)[0]) / 100 : null)

// Four services with 90 thin day bars each (the last 45 days below 520), an incident
// list, and one line saying in plain words whether lightness alone separates the
// success and error bars.
export default function StatusScene({ info, tk, filtered = false }) {
  const gap = gapOf(tk)
  const close = gap != null && gap < 0.08
  // Under a See as view the lightness gap is not what this scene's tokens give, so the one
  // measured line under the stage speaks for it and this one stays quiet.
  return (
    <div className="sc sc-status">
      <header className="sc-hd"><div><div className="sc-co">Tidewell</div><h3>System status</h3></div></header>
      <div className="sc-svs">
        {SERVICES.map((sv, i) => (
          <div className="sc-sv" key={sv.n}>
            <div className={`sc-sn r-${sv.role}`}>
              <div className="nm">{sv.n}</div>
              <div className="ss"><RoleGlyph role={sv.role} size={14} stroke={2} /><span><b>{sv.s}</b>{sv.d ? (sv.role === 'warning' ? ': ' : ' ') + sv.d : ''}</span></div>
            </div>
            <div className="sc-bars">{BARS[i].map((role, d) => <i key={d} className={`r-${role}`} />)}</div>
          </div>
        ))}
        <div className="sc-sv is-axis"><span /><span className="ax"><span className="d90">90 days ago</span><span className="d45">45 days ago</span><span>Today</span></span></div>
      </div>
      {gap != null && !filtered && (
        <p className="sc-chk">
          Success and error bars are {close ? 'close in' : 'clearly different in'} lightness, {gap.toFixed(2)} apart on a scale of 0 to 1.{' '}
          {close ? 'The icon and the word carry the difference.' : 'Lightness helps as well as hue.'}
        </p>
      )}
      <div className="sc-inc">
        <h4>Incidents and maintenance</h4>
        <ul>
          {INCIDENTS.map((x) => (
            <li key={x[1]} className={`r-${x[0]}`}>
              <RoleGlyph role={x[0]} size={16} />
              <time>{x[1]}</time>
              <span className="ib"><b>{x[2]}</b> <span className="rw">{x[3]}</span><span className="im">{x[4]}</span></span>
            </li>
          ))}
        </ul>
      </div>
      <Legend info={info} />
    </div>
  )
}
